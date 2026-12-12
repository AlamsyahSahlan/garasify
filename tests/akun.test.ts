import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// mulaiBaru menghapus folder media sungguhan; jangan sentuh berkas asli saat tes.
vi.mock("node:fs/promises", async (asli) => ({ ...(await asli<typeof import("node:fs/promises")>()), rm: vi.fn(async () => undefined) }));

import {
  adaAkun, aturUlangSandiKaryawan, daftarAkun, gantiSandi, hapusKaryawan, masuk, mintaKodeReset, penggunaDariToken, resetDenganKode, resetSandiLangsung,
  tambahKaryawan, ubahStatusKaryawan, type DataDaftar,
} from "@/server/auth";
import { bukaDb, getSetelan, getSetting, migrasi, setDb, setSetelan, setSetting, type Db } from "@/server/db";
import { adaShowroom, ambilShowroom } from "@/server/repo";
import { isiDataContoh, mulaiBaru } from "@/server/seed";
import { prosesMasukan } from "@/server/telegram-masuk";

let db: Db;
const data: DataDaftar = {
  nama: "Alam", email: "Alam@Contoh.id", sandi: "rahasia1",
  showroom: { nama: "Alam Motor", nomor_telepon: "0812-0000-0000", alamat: "Jalan Contoh No. 1", kota: "Makassar", zona_waktu: "Asia/Jayapura" },
};

function daftar(d: DataDaftar = data) {
  const hasil = daftarAkun(d, db);
  if (!hasil.ok) throw new Error(hasil.pesan);
  return hasil;
}

function paketPro(sid: number) {
  db.prepare("UPDATE showroom SET paket = 'pro', paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() + 10 * 86_400_000).toISOString(), sid);
}

beforeEach(() => { db = bukaDb(":memory:"); setDb(db); });
afterEach(() => { setDb(undefined); db.close(); });

describe("Daftar dan masuk (banyak showroom)", () => {
  it("pendaftaran membuat showroom Paket Gratis dengan zona waktu pilihan dan akun pemilik", () => {
    expect(adaAkun(db)).toBe(false);
    const hasil = daftar();
    expect(penggunaDariToken(hasil.token, db)).toMatchObject({ nama: "Alam", email: "alam@contoh.id", peran: "pemilik", showroom_id: hasil.showroomId });
    expect(ambilShowroom(hasil.showroomId, db)).toMatchObject({ nama: "Alam Motor", slug: "alam-motor", zona_waktu: "Asia/Jayapura", paket: "gratis", jam_buka: "08.00–17.00 WIT" });
    expect(masuk("alam@contoh.id", "rahasia1", db)).toBeTruthy();
    expect(masuk("alam@contoh.id", "salah", db)).toBeNull();
  });

  it("pendaftaran selalu terbuka: showroom kedua mendapat slug unik, email ganda ditolak", () => {
    const a = daftar();
    const b = daftar({ ...data, email: "lain@contoh.id" });
    expect(b.showroomId).not.toBe(a.showroomId);
    expect(ambilShowroom(b.showroomId, db).slug).toBe("alam-motor-2");
    expect(daftarAkun({ ...data, email: "ALAM@contoh.id" }, db)).toEqual({ ok: false, pesan: "Email ini sudah terdaftar. Silakan masuk, atau pakai email lain." });
    expect(db.prepare("SELECT COUNT(*) AS n FROM showroom").get()).toEqual({ n: 2 });
  });

  it("mulai baru: data terhapus, bot Telegram lama otomatis dipakai showroom pertama yang mendaftar", async () => {
    const sid = await isiDataContoh(db, { tanpaVideo: true });
    setSetelan(sid, "telegram_bot_token", "123:abc", db);
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    await mulaiBaru(db);
    expect(adaAkun(db)).toBe(false);
    expect(adaShowroom(db)).toBe(false);
    expect(db.prepare("SELECT COUNT(*) AS n FROM cars").get()).toEqual({ n: 0 });
    const baru = daftar();
    expect(getSetelan(baru.showroomId, "telegram_bot_token", db)).toBe("123:abc");
    expect(getSetelan(baru.showroomId, "telegram_owner_chat_id", db)).toBe("555");
    const kedua = daftar({ ...data, email: "b@contoh.id" });
    expect(getSetelan(kedua.showroomId, "telegram_bot_token", db)).toBeNull();
  });

  it("migrasi dari versi satu-showroom: data lama dan setelan Telegram global menjadi milik showroom pertama", () => {
    // Tiru basis data versi 1: belum ada showroom_id dan setelan Telegram masih global.
    db.prepare("INSERT INTO showroom(nama, slug, alamat, kota, nomor_telepon, jam_buka) VALUES ('Lama', 'lama', 'Jl', 'Kota', '1', '08.00')").run();
    db.prepare("INSERT INTO cars(merek, model, tahun, transmisi, bahan_bakar, warna, jarak_tempuh_km, harga, dibuat_pada) VALUES ('Toyota', 'Avanza', 2020, 'manual', 'Bensin', 'Putih', 1, 100000000, 'x')").run();
    db.prepare("INSERT INTO users(email, nama, password_hash) VALUES ('lama@contoh.id', 'Lama', 'x')").run();
    setSetting("telegram_bot_token", "9:zz", db);
    setSetting("versi_skema", "1", db);
    migrasi(db);
    const sid = (db.prepare("SELECT id FROM showroom").get() as { id: number }).id;
    expect(db.prepare("SELECT showroom_id FROM cars").get()).toEqual({ showroom_id: sid });
    expect(db.prepare("SELECT showroom_id, peran, status FROM users").get()).toEqual({ showroom_id: sid, peran: "pemilik", status: "aktif" });
    expect(ambilShowroom(sid, db)).toMatchObject({ zona_waktu: "Asia/Makassar", paket: "gratis" });
    expect(getSetelan(sid, "telegram_bot_token", db)).toBe("9:zz");
    expect(getSetting("telegram_bot_token", db)).toBeNull();
    expect(getSetting("versi_skema", db)).toBe("2");
  });

  it("sebelum showroom ada, bot menjawab sopan tanpa membuat data pembeli", async () => {
    const terkirim: string[] = [];
    await prosesMasukan(99, { jenis: "pesan", chatId: "777", nama: "Budi", username: null, teks: "/start", messageId: 1 }, db, async (_: string, teks: string) => { terkirim.push(teks); });
    expect(terkirim).toEqual(["Mohon maaf, layanan showroom ini belum aktif. Silakan coba lagi nanti."]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM leads").get()).toEqual({ n: 0 });
  });
});

describe("Akun karyawan dan hak akses", () => {
  it("Paket Gratis tidak boleh menambah karyawan; Pro boleh sampai batas", () => {
    const { showroomId: sid } = daftar();
    expect(tambahKaryawan(sid, { nama: "Rudi", email: "rudi@contoh.id", sandi: "rahasia1" }, db)).toMatchObject({ ok: false, pesan: expect.stringMatching(/Paket Gratis tidak termasuk akun karyawan/) });
    db.prepare("UPDATE showroom SET paket = 'starter', paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() + 86_400_000).toISOString(), sid);
    expect(tambahKaryawan(sid, { nama: "Rudi", email: "rudi@contoh.id", sandi: "rahasia1" }, db).ok).toBe(true);
    expect(tambahKaryawan(sid, { nama: "Sari", email: "sari@contoh.id", sandi: "rahasia1" }, db).ok).toBe(true);
    expect(tambahKaryawan(sid, { nama: "Tono", email: "tono@contoh.id", sandi: "rahasia1" }, db)).toMatchObject({ ok: false, pesan: expect.stringMatching(/2 dari 2/) });
    expect(penggunaDariToken(masuk("rudi@contoh.id", "rahasia1", db), db)).toMatchObject({ peran: "karyawan", showroom_id: sid });
  });

  it("karyawan dinonaktifkan langsung keluar dan tidak bisa masuk; pemilik dilindungi; showroom lain tidak bisa mengubah", () => {
    const { showroomId: sid } = daftar();
    const lain = daftar({ ...data, email: "lain@contoh.id" });
    paketPro(sid);
    tambahKaryawan(sid, { nama: "Rudi", email: "rudi@contoh.id", sandi: "rahasia1" }, db);
    const rudi = (db.prepare("SELECT id FROM users WHERE email = 'rudi@contoh.id'").get() as { id: number }).id;
    const pemilik = (db.prepare("SELECT id FROM users WHERE email = 'alam@contoh.id'").get() as { id: number }).id;
    const token = masuk("rudi@contoh.id", "rahasia1", db);
    expect(ubahStatusKaryawan(lain.showroomId, rudi, "nonaktif", db).ok).toBe(false);
    expect(ubahStatusKaryawan(sid, pemilik, "nonaktif", db)).toEqual({ ok: false, pesan: "Akun pemilik tidak bisa dinonaktifkan." });
    expect(hapusKaryawan(sid, pemilik, db)).toEqual({ ok: false, pesan: "Akun pemilik tidak bisa dihapus." });
    expect(ubahStatusKaryawan(sid, rudi, "nonaktif", db).ok).toBe(true);
    expect(penggunaDariToken(token, db)).toBeNull();
    expect(masuk("rudi@contoh.id", "rahasia1", db)).toBeNull();
    expect(ubahStatusKaryawan(sid, rudi, "aktif", db).ok).toBe(true);
    expect(masuk("rudi@contoh.id", "rahasia1", db)).toBeTruthy();
    expect(hapusKaryawan(sid, rudi, db).ok).toBe(true);
    expect(masuk("rudi@contoh.id", "rahasia1", db)).toBeNull();
  });

  it("pemilik membuat kata sandi baru untuk karyawan yang lupa; hanya karyawan showroom sendiri", () => {
    const { showroomId: sid } = daftar();
    const lain = daftar({ ...data, email: "lain@contoh.id" });
    paketPro(sid);
    tambahKaryawan(sid, { nama: "Rudi", email: "rudi@contoh.id", sandi: "rahasia1" }, db);
    const rudi = (db.prepare("SELECT id FROM users WHERE email = 'rudi@contoh.id'").get() as { id: number }).id;
    const pemilik = (db.prepare("SELECT id FROM users WHERE email = 'alam@contoh.id'").get() as { id: number }).id;
    const token = masuk("rudi@contoh.id", "rahasia1", db);
    expect(aturUlangSandiKaryawan(lain.showroomId, rudi, db).ok).toBe(false);
    expect(aturUlangSandiKaryawan(sid, pemilik, db).ok).toBe(false);
    const hasil = aturUlangSandiKaryawan(sid, rudi, db);
    expect(hasil.ok).toBe(true);
    expect(hasil.sandi).toMatch(/^Mobil-[a-z]{4}\d{4}$/);
    expect(hasil.pesan).toContain(hasil.sandi);
    expect(penggunaDariToken(token, db)).toBeNull();
    expect(masuk("rudi@contoh.id", "rahasia1", db)).toBeNull();
    expect(masuk("rudi@contoh.id", hasil.sandi!, db)).toBeTruthy();
  });
});

describe("Kata sandi", () => {
  it("ganti kata sandi wajib kata sandi lama yang benar", () => {
    daftar();
    const id = (db.prepare("SELECT id FROM users").get() as { id: number }).id;
    expect(gantiSandi(id, "salah", "baru123", db)).toEqual({ ok: false, pesan: "Kata sandi lama salah." });
    expect(gantiSandi(id, "rahasia1", "baru123", db).ok).toBe(true);
    expect(masuk("alam@contoh.id", "rahasia1", db)).toBeNull();
    expect(masuk("alam@contoh.id", "baru123", db)).toBeTruthy();
  });

  it("lupa sandi: kode 6 digit dikirim ke Telegram pemilik, kode salah dibatasi, kode benar mengganti sandi", () => {
    const { showroomId: sid } = daftar();
    expect(mintaKodeReset("alam@contoh.id", db).terkirim).toBe(false); // Telegram belum tertaut
    setSetelan(sid, "telegram_bot_token", "1:a", db);
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    const { terkirim, kode } = mintaKodeReset("alam@contoh.id", db);
    expect(terkirim).toBe(true);
    expect(kode).toMatch(/^\d{6}$/);
    const job = db.prepare("SELECT showroom_id, jenis, payload_json FROM jobs ORDER BY id DESC LIMIT 1").get() as { showroom_id: number; jenis: string; payload_json: string };
    expect(job).toMatchObject({ showroom_id: sid, jenis: "kirim_pemilik" });
    expect(JSON.parse(job.payload_json).teks).toContain(kode);
    const salah = kode === "000000" ? "111111" : "000000";
    expect(resetDenganKode("alam@contoh.id", salah, "sandiBaru1", db).ok).toBe(false);
    expect(resetDenganKode("alam@contoh.id", kode!, "sandiBaru1", db).ok).toBe(true);
    expect(masuk("alam@contoh.id", "sandiBaru1", db)).toBeTruthy();
    expect(resetDenganKode("alam@contoh.id", kode!, "lagi12345", db).ok).toBe(false); // kode sekali pakai
  });

  it("kode reset kedaluwarsa setelah 10 menit dan reset terminal tetap tersedia", () => {
    const { showroomId: sid } = daftar();
    setSetelan(sid, "telegram_bot_token", "1:a", db);
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    const awal = Date.now();
    const { kode } = mintaKodeReset("alam@contoh.id", db, awal);
    expect(resetDenganKode("alam@contoh.id", kode!, "sandiBaru1", db, awal + 11 * 60_000).ok).toBe(false);
    expect(resetSandiLangsung("alam@contoh.id", "darurat1", db).ok).toBe(true);
    expect(masuk("alam@contoh.id", "darurat1", db)).toBeTruthy();
  });
});
