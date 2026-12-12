import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// mulaiBaru menghapus folder media sungguhan; jangan sentuh berkas asli saat tes.
vi.mock("node:fs/promises", async (asli) => ({ ...(await asli<typeof import("node:fs/promises")>()), rm: vi.fn(async () => undefined) }));

import { adaAkun, daftarAkun, masuk, penggunaDariToken, type DataDaftar } from "@/server/auth";
import { bukaDb, getSetting, setDb, setSetting, type Db } from "@/server/db";
import { adaShowroom, ambilShowroom } from "@/server/repo";
import { isiDataContoh, mulaiBaru } from "@/server/seed";
import { prosesMasukan } from "@/server/telegram-masuk";

let db: Db;
const data: DataDaftar = {
  nama: "Alam", email: "Alam@Contoh.id", sandi: "rahasia1",
  showroom: { nama: "Alam Motor", nomor_telepon: "0812-0000-0000", alamat: "Jalan Contoh No. 1", kota: "Makassar" },
};

beforeEach(() => { db = bukaDb(":memory:"); setDb(db); });
afterEach(() => { setDb(undefined); db.close(); });

describe("Daftar akun pemilik", () => {
  it("pendaftaran pertama membuat showroom dan akun, lalu pemilik bisa masuk", () => {
    expect(adaAkun(db)).toBe(false);
    expect(adaShowroom(db)).toBe(false);
    const hasil = daftarAkun(data, db);
    expect(hasil.ok).toBe(true);
    expect(penggunaDariToken(hasil.ok ? hasil.token : null, db)).toMatchObject({ nama: "Alam", email: "alam@contoh.id" });
    expect(ambilShowroom(db)).toMatchObject({ nama: "Alam Motor", slug: "alam-motor", kota: "Makassar", jam_buka_mulai: 8, jam_buka_selesai: 17 });
    expect(masuk("alam@contoh.id", "rahasia1", db)).toBeTruthy();
    expect(masuk("alam@contoh.id", "salah", db)).toBeNull();
  });

  it("satu website satu showroom: pendaftaran kedua ditolak dan data pertama tetap", () => {
    daftarAkun(data, db);
    const kedua = daftarAkun({ ...data, email: "lain@contoh.id", showroom: { ...data.showroom, nama: "Showroom Lain" } }, db);
    expect(kedua).toEqual({ ok: false, pesan: "Showroom sudah terdaftar. Silakan masuk dengan akun pemilik." });
    expect(db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 1 });
    expect(ambilShowroom(db).nama).toBe("Alam Motor");
  });

  it("mulai baru: akun dan data contoh terhapus, token bot Telegram dan akun Telegram pemilik tetap", async () => {
    await isiDataContoh(db, { tanpaVideo: true });
    setSetting("telegram_bot_token", "123:abc", db);
    setSetting("telegram_owner_chat_id", "555", db);
    await mulaiBaru(db);
    expect(adaAkun(db)).toBe(false);
    expect(adaShowroom(db)).toBe(false);
    expect(db.prepare("SELECT COUNT(*) AS n FROM cars").get()).toEqual({ n: 0 });
    expect(getSetting("telegram_bot_token", db)).toBe("123:abc");
    expect(getSetting("telegram_owner_chat_id", db)).toBe("555");
    expect(daftarAkun(data, db).ok).toBe(true);
  });

  it("sebelum showroom terdaftar, bot menjawab sopan tanpa membuat data pembeli", async () => {
    const terkirim: string[] = [];
    await prosesMasukan({ jenis: "pesan", chatId: "777", nama: "Budi", username: null, teks: "/start", messageId: 1 }, db, async (_, teks) => { terkirim.push(teks); });
    expect(terkirim).toEqual(["Mohon maaf, layanan showroom ini belum aktif. Silakan coba lagi nanti."]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM leads").get()).toEqual({ n: 0 });
  });
});
