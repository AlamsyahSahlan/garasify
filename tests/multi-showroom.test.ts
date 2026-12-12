import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// hapusMobil menghapus folder media; jangan sentuh berkas asli saat tes.
vi.mock("node:fs/promises", async (asli) => ({ ...(await asli<typeof import("node:fs/promises")>()), rm: vi.fn(async () => undefined) }));

import { keteranganMobil } from "@/lib/format";
import { awalPeriodeVideo, paketBerlaku } from "@/lib/paket";
import { bagianLokal, dariLokal, formatTanggalJam, salamWaktu, tanggalLokal, tebakZonaDariKota } from "@/lib/waktu";
import { jamTenang, perluPengingatH1 } from "@/agents/sinta";
import { hitungLaporan } from "@/agents/lia";
import { daftarAkun } from "@/server/auth";
import { bolehAksesMedia } from "@/server/akses-media";
import { bukaDb, migrasi, setDb, type Db } from "@/server/db";
import { tambahJadwalManual, ubahJadwal } from "@/server/jadwal";
import { antrekanVideo, cekKuotaMobil, cekKuotaVideo, infoPaket } from "@/server/kuota";
import { asetMenunggu, cariCepat, daftarLead, daftarMobilLengkap, jumlahChatBelumDibaca, tandaiChatDibaca } from "@/server/kueri";
import { ajukanPembayaran, setujuiPembayaran, tolakPembayaran } from "@/server/langganan";
import { dataMobilSchema, hapusMediaMobil, hapusMobil, ubahMobil } from "@/server/mobil";
import { ambilShowroom, leadShowroom, mobilShowroom, pesanLead, simpanPesanMasuk } from "@/server/repo";
import { isiDataContoh } from "@/server/seed";
import type { Appointment, Car } from "@/lib/types";

let db: Db;
const HARI = 86_400_000;

function showroomBaru(email: string, zona = "Asia/Jakarta") {
  const hasil = daftarAkun({ nama: "Pemilik", email, sandi: "rahasia1", showroom: { nama: "Maju Motor", nomor_telepon: "0812", alamat: "Jalan Merdeka 1", kota: "Bandung", zona_waktu: zona } }, db);
  if (!hasil.ok) throw new Error(hasil.pesan);
  return hasil.showroomId;
}

function tambahMobil(sid: number, model = "Avanza", status: Car["status"] = "tersedia") {
  return Number(db.prepare(`INSERT INTO cars(showroom_id, merek, model, tahun, transmisi, bahan_bakar, warna, jarak_tempuh_km, harga, status, dibuat_pada)
    VALUES (?, 'Toyota', ?, 2020, 'manual', 'Bensin', 'Putih', 10000, 150000000, ?, ?)`).run(sid, model, status, new Date().toISOString()).lastInsertRowid);
}

beforeEach(() => { db = bukaDb(":memory:"); setDb(db); });
afterEach(() => { setDb(undefined); db.close(); });

describe("Isolasi data antar showroom", () => {
  it("showroom B tidak melihat, mengubah, atau mencari mobil dan pembeli showroom A", async () => {
    const a = await isiDataContoh(db, { tanpaVideo: true });
    const b = showroomBaru("b@contoh.id");
    const avanzaA = db.prepare("SELECT id FROM cars WHERE showroom_id = ? AND model = 'Avanza'").get(a) as { id: number };
    const leadA = db.prepare("SELECT id FROM leads WHERE showroom_id = ? LIMIT 1").get(a) as { id: number };

    expect(daftarMobilLengkap(b)).toEqual([]);
    expect(daftarLead(b)).toEqual([]);
    expect(cariCepat(b, "Avanza")).toEqual({ mobil: [], pembeli: [] });
    expect(cariCepat(a, "Avanza").mobil.length).toBe(1);
    expect(mobilShowroom(b, avanzaA.id, db)).toBeUndefined();
    expect(leadShowroom(b, leadA.id, db)).toBeUndefined();
    expect(ubahMobil(b, avanzaA.id, { merek: "X", model: "Y", varian: "", tahun: 2020, transmisi: "manual", bahan_bakar: "Bensin", warna: "Hitam", jarak_tempuh_km: 1, harga: 2_000_000, kondisi: "", kelengkapan: "" }, db).ok).toBe(false);
    expect((await hapusMobil(b, avanzaA.id, db)).ok).toBe(false);
    expect(mobilShowroom(a, avanzaA.id, db)?.model).toBe("Avanza");
  });

  it("media: pemilik boleh semua medianya (termasuk kiriman pembeli), showroom lain dan publik ditolak", async () => {
    const a = await isiDataContoh(db, { tanpaVideo: true });
    const b = showroomBaru("b@contoh.id");
    const fortuner = db.prepare("SELECT id FROM cars WHERE showroom_id = ? AND model = 'Fortuner'").get(a) as { id: number };
    const avanza = db.prepare("SELECT id FROM cars WHERE showroom_id = ? AND model = 'Avanza'").get(a) as { id: number };
    const waktu = new Date().toISOString();
    db.prepare("INSERT INTO car_media(showroom_id, car_id, jenis, label, path) VALUES (?, ?, 'foto', 'depan', ?)").run(a, avanza.id, `media/unggahan/${avanza.id}/1.jpg`);
    db.prepare("INSERT INTO car_media(showroom_id, car_id, jenis, label, path) VALUES (?, ?, 'foto', 'depan', ?)").run(a, fortuner.id, `media/unggahan/${fortuner.id}/1.jpg`);
    db.prepare("INSERT INTO ad_assets(showroom_id, car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, ?, 'video_tegak', ?, 'draf', ?)").run(a, avanza.id, `media/iklan/${avanza.id}/9-tegak.mp4`, waktu);
    const publik = { sid: null, admin: false };
    const dariB = { sid: b, admin: false };
    const dariA = { sid: a, admin: false };

    expect(bolehAksesMedia(`media/unggahan/${avanza.id}/1.jpg`, dariA, db)).toBe(true);
    expect(bolehAksesMedia(`media/unggahan/${avanza.id}/1.jpg`, dariB, db)).toBe(false);
    expect(bolehAksesMedia(`media/unggahan/${avanza.id}/1.jpg`, publik, db)).toBe(false);
    expect(bolehAksesMedia(`media/unggahan/${fortuner.id}/1.jpg`, dariB, db)).toBe(false);
    expect(bolehAksesMedia(`media/unggahan/${fortuner.id}/1.jpg`, dariA, db)).toBe(true);
    expect(bolehAksesMedia(`media/iklan/${avanza.id}/9-tegak.mp4`, dariB, db)).toBe(false);
    expect(bolehAksesMedia(`media/iklan/${avanza.id}/9-tegak.jpg`, dariA, db)).toBe(true);
    expect(bolehAksesMedia(`media/bukti/${a}/x.jpg`, dariB, db)).toBe(false);
    expect(bolehAksesMedia(`media/bukti/${a}/x.jpg`, { sid: null, admin: true }, db)).toBe(true);
    expect(bolehAksesMedia(`media/unggahan/pemilik/${a}/tg.jpg`, dariA, db)).toBe(true);
    expect(bolehAksesMedia(`media/unggahan/pemilik/${a}/tg.jpg`, publik, db)).toBe(false);
    expect(bolehAksesMedia(`media/unggahan/pembeli/${a}/tg.jpg`, dariA, db)).toBe(true);
    expect(bolehAksesMedia(`media/unggahan/pembeli/${a}/tg.jpg`, dariB, db)).toBe(false);
    expect(bolehAksesMedia("media/kerja/x.jpg", dariA, db)).toBe(false);
  });
});

describe("Paket langganan: batas kuota dan kedaluwarsa", () => {
  it("Gratis: maksimal 3 mobil aktif; mobil terjual tidak dihitung", () => {
    const sid = showroomBaru("a@contoh.id");
    tambahMobil(sid, "A"); tambahMobil(sid, "B");
    tambahMobil(sid, "C", "terjual");
    expect(cekKuotaMobil(sid, db).ok).toBe(true);
    tambahMobil(sid, "D");
    expect(cekKuotaMobil(sid, db)).toMatchObject({ ok: false, pesan: expect.stringMatching(/maksimal 3 mobil aktif/) });
  });

  it("Gratis: total 5 video; video contoh dan pekerjaan gagal tidak dihitung", () => {
    const sid = showroomBaru("a@contoh.id");
    const car = tambahMobil(sid);
    expect(antrekanVideo(sid, car, { contoh: true }, db).ok).toBe(true);
    db.exec("UPDATE jobs SET status = 'selesai' WHERE status = 'antre'");
    for (let i = 0; i < 5; i++) {
      const hasil = antrekanVideo(sid, car, {}, db);
      expect(hasil.ok).toBe(true);
      db.prepare("UPDATE jobs SET status = ? WHERE id = ?").run(i === 0 ? "gagal" : "selesai", hasil.ok ? hasil.jobId : 0);
    }
    expect(infoPaket(sid, db).video).toBe(4);
    expect(antrekanVideo(sid, car, {}, db).ok).toBe(true);
    db.exec("UPDATE jobs SET status = 'selesai' WHERE status = 'antre'");
    const ditolak = antrekanVideo(sid, car, {}, db);
    expect(ditolak).toMatchObject({ ok: false, pesan: expect.stringMatching(/Paket Gratis sudah habis \(5 dari 5 video\)/) });
    expect(db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE status = 'antre'").get()).toEqual({ n: 0 });
  });

  it("Starter: 30 video per bulan kalender, terisi lagi bulan berikutnya", () => {
    const sid = showroomBaru("a@contoh.id", "Asia/Makassar");
    db.prepare("UPDATE showroom SET paket = 'starter', paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() + 20 * HARI).toISOString(), sid);
    const awalBulan = awalPeriodeVideo("starter", Date.now(), "Asia/Makassar")!;
    const bulanLalu = new Date(Date.parse(awalBulan) - HARI).toISOString();
    const isi = db.prepare("INSERT INTO pemakaian_video(showroom_id, car_id, job_id, waktu) VALUES (?, NULL, NULL, ?)");
    for (let i = 0; i < 30; i++) isi.run(sid, bulanLalu);
    expect(cekKuotaVideo(sid, db).ok).toBe(true);
    for (let i = 0; i < 30; i++) isi.run(sid, new Date().toISOString());
    expect(cekKuotaVideo(sid, db)).toMatchObject({ ok: false, pesan: expect.stringMatching(/bulan ini sudah habis \(30 dari 30/) });
  });

  it("paket habis masa aktifnya kembali ke batas Gratis tanpa menghapus data", () => {
    const sid = showroomBaru("a@contoh.id");
    db.prepare("UPDATE showroom SET paket = 'pro', paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() + HARI).toISOString(), sid);
    for (const m of ["A", "B", "C", "D", "E"]) tambahMobil(sid, m);
    expect(cekKuotaMobil(sid, db).ok).toBe(true);
    db.prepare("UPDATE showroom SET paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() - 1000).toISOString(), sid);
    const info = infoPaket(sid, db);
    expect(info).toMatchObject({ kode: "gratis", kedaluwarsa: true, mobilAktif: 5 });
    expect(cekKuotaMobil(sid, db).ok).toBe(false);
    expect(db.prepare("SELECT COUNT(*) AS n FROM cars WHERE showroom_id = ?").get(sid)).toEqual({ n: 5 });
    expect(paketBerlaku({ paket: "pro", paket_berakhir: null })).toBe("gratis");
  });

  it("bukti bayar disetujui pengelola: paket aktif 30 hari, perpanjangan menambah dari tanggal berakhir; penolakan wajib alasan", () => {
    const sid = showroomBaru("a@contoh.id");
    const user = (db.prepare("SELECT id FROM users").get() as { id: number }).id;
    const kirim = ajukanPembayaran(sid, user, "starter", `media/bukti/${sid}/a.jpg`, null, db);
    expect(kirim.ok).toBe(true);
    expect(ajukanPembayaran(sid, user, "pro", `media/bukti/${sid}/b.jpg`, null, db).ok).toBe(false); // masih ada yang menunggu
    const sekarang = Date.now();
    expect(setujuiPembayaran(kirim.ok ? kirim.id! : 0, db, sekarang).ok).toBe(true);
    const s1 = ambilShowroom(sid, db);
    expect(s1.paket).toBe("starter");
    expect(Math.round((Date.parse(s1.paket_berakhir!) - sekarang) / HARI)).toBe(30);
    expect(infoPaket(sid, db, sekarang).aturan.maksMobil).toBe(20);

    const kedua = ajukanPembayaran(sid, user, "starter", `media/bukti/${sid}/c.jpg`, null, db);
    setujuiPembayaran(kedua.ok ? kedua.id! : 0, db, sekarang);
    expect(Math.round((Date.parse(ambilShowroom(sid, db).paket_berakhir!) - sekarang) / HARI)).toBe(60);

    const ketiga = ajukanPembayaran(sid, user, "pro", `media/bukti/${sid}/d.jpg`, null, db);
    const id3 = ketiga.ok ? ketiga.id! : 0;
    expect(tolakPembayaran(id3, "", db).ok).toBe(false);
    expect(tolakPembayaran(id3, "Nominal tidak sesuai", db).ok).toBe(true);
    expect(db.prepare("SELECT status, alasan FROM pembayaran WHERE id = ?").get(id3)).toEqual({ status: "ditolak", alasan: "Nominal tidak sesuai" });
    expect(setujuiPembayaran(id3, db).ok).toBe(false);
  });
});

describe("Ubah dan hapus mobil", () => {
  it("ubah data mobil, hapus satu media, lalu hapus mobil beserta iklan; pembeli tetap ada", async () => {
    const sid = await isiDataContoh(db, { tanpaVideo: true });
    const brio = db.prepare("SELECT id FROM cars WHERE showroom_id = ? AND model = 'Brio'").get(sid) as { id: number };
    const data = { merek: "Honda", model: "Brio RS", varian: "CVT", tahun: 2021, transmisi: "otomatis" as const, bahan_bakar: "Bensin" as const, warna: "Merah",
      jarak_tempuh_km: 20000, harga: 175_000_000, pajak_berlaku_sampai: "2027-05", kondisi: "Mulus", kelengkapan: "BPKB" };
    expect(ubahMobil(sid, brio.id, data, db).ok).toBe(true);
    expect(mobilShowroom(sid, brio.id, db)).toMatchObject({ model: "Brio RS", harga: 175_000_000, pajak_berlaku_sampai: "2027-05-01", warna: "Merah" });

    const media = db.prepare("SELECT id FROM car_media WHERE car_id = ?").get(brio.id) as { id: number };
    expect((await hapusMediaMobil(sid, media.id, db)).ok).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM car_media WHERE car_id = ?").get(brio.id)).toEqual({ n: 0 });

    db.prepare("INSERT INTO ad_assets(showroom_id, car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, ?, 'teks_olx', 'x', 'draf', 'x')").run(sid, brio.id);
    const leadBrio = db.prepare("SELECT id FROM leads WHERE car_id_diminati = ?").get(brio.id) as { id: number };
    expect((await hapusMobil(sid, brio.id, db)).ok).toBe(true);
    expect(mobilShowroom(sid, brio.id, db)).toBeUndefined();
    expect(db.prepare("SELECT COUNT(*) AS n FROM ad_assets WHERE car_id = ?").get(brio.id)).toEqual({ n: 0 });
    expect(leadShowroom(sid, leadBrio.id, db)?.car_id_diminati).toBeNull();
  });
});

describe("Jadwal manual dan jadwal ulang", () => {
  it("tambah jadwal untuk pembeli baru, tolak waktu lampau, ubah jadwal mereset pengingat H-1 dan memberi tahu pembeli Telegram", async () => {
    const sid = await isiDataContoh(db, { tanpaVideo: true });
    const zona = ambilShowroom(sid, db).zona_waktu;
    const besok = tanggalLokal(Date.now() + HARI, zona);
    const lusa = tanggalLokal(Date.now() + 2 * HARI, zona);
    expect(tambahJadwalManual(sid, { nama: "Rahmat", telepon: "0812-1111-2222", tanggal: "2020-01-01", jam: "10:00" }, db).ok).toBe(false);
    expect(tambahJadwalManual(sid, { nama: "R", telepon: "0812", tanggal: besok, jam: "10:00" }, db).ok).toBe(false);
    const baru = tambahJadwalManual(sid, { nama: "Rahmat", telepon: "0812-1111-2222", tanggal: besok, jam: "10:30" }, db);
    expect(baru.ok).toBe(true);
    const janjiBaru = db.prepare("SELECT a.*, l.sumber, l.status AS ls FROM appointments a JOIN leads l ON l.id = a.lead_id WHERE l.nama = 'Rahmat'").get() as Appointment & { sumber: string; ls: string };
    expect(janjiBaru).toMatchObject({ showroom_id: sid, status: "terjadwal", sumber: "manual", ls: "dijadwalkan" });
    expect(bagianLokal(janjiBaru.waktu_kunjungan, zona)).toMatchObject({ jam: 10, menit: 30 });

    const siti = db.prepare("SELECT * FROM leads WHERE showroom_id = ? AND nama = 'Siti Rahmawati'").get(sid) as { id: number };
    db.prepare("UPDATE leads SET telegram_chat_id = '888' WHERE id = ?").run(siti.id);
    const hasil = tambahJadwalManual(sid, { lead_id: siti.id, tanggal: besok, jam: "14:00" }, db);
    const idJanji = hasil.ok ? hasil.id! : 0;
    db.prepare("UPDATE appointments SET pengingat_terkirim = 1 WHERE id = ?").run(idJanji);
    const sebelum = pesanLead(siti.id, db).length;
    const ubah = ubahJadwal(sid, idJanji, lusa, "09:00", db);
    expect(ubah).toMatchObject({ ok: true, pesan: expect.stringMatching(/Pembeli sudah diberi tahu/) });
    const janji = db.prepare("SELECT * FROM appointments WHERE id = ?").get(idJanji) as Appointment;
    expect(janji.pengingat_terkirim).toBe(0);
    expect(tanggalLokal(janji.waktu_kunjungan, zona)).toBe(lusa);
    const pesan = pesanLead(siti.id, db);
    expect(pesan.length).toBe(sebelum + 1);
    expect(pesan.at(-1)).toMatchObject({ pengirim: "sinta", arah: "keluar", status_kirim: "antre" });
    expect(pesan.at(-1)!.isi).toContain("Jadwal baru:");

    const lain = showroomBaru("b@contoh.id");
    expect(ubahJadwal(lain, idJanji, lusa, "11:00", db).ok).toBe(false);
    db.prepare("UPDATE appointments SET status = 'batal' WHERE id = ?").run(idJanji);
    expect(ubahJadwal(sid, idJanji, lusa, "11:00", db)).toMatchObject({ ok: false, pesan: expect.stringMatching(/masih terjadwal/) });
  });
});

describe("Zona waktu showroom (WIB, WITA, WIT)", () => {
  const titik = new Date("2026-12-12T13:30:00Z"); // 20.30 WIB, 21.30 WITA, 22.30 WIT

  it("jam dan tanggal lokal mengikuti zona", () => {
    expect(bagianLokal(titik, "Asia/Jakarta").jam).toBe(20);
    expect(bagianLokal(titik, "Asia/Makassar").jam).toBe(21);
    expect(bagianLokal(titik, "Asia/Jayapura").jam).toBe(22);
    expect(formatTanggalJam(titik, "Asia/Jakarta")).toBe("Sabtu, 12 Desember 2026, pukul 20.30 WIB");
    expect(formatTanggalJam(titik, "Asia/Jayapura")).toBe("Sabtu, 12 Desember 2026, pukul 22.30 WIT");
    expect(dariLokal(2026, 12, 13, 1, 0, "Asia/Jayapura").toISOString()).toBe("2026-12-12T16:00:00.000Z");
    expect(tanggalLokal("2026-12-12T16:30:00Z", "Asia/Jakarta")).toBe("2026-12-12");
    expect(tanggalLokal("2026-12-12T16:30:00Z", "Asia/Jayapura")).toBe("2026-12-13");
    expect(salamWaktu(new Date("2026-12-12T03:00:00Z"), "Asia/Jakarta")).toBe("Selamat pagi");
    expect(salamWaktu(new Date("2026-12-12T03:00:00Z"), "Asia/Jayapura")).toBe("Selamat siang");
  });

  it("jam tenang Sinta 21.00–07.00 dan pengingat H-1 dihitung per zona", () => {
    expect(jamTenang(titik, "Asia/Jakarta")).toBe(false);
    expect(jamTenang(titik, "Asia/Makassar")).toBe(true);
    expect(jamTenang(titik, "Asia/Jayapura")).toBe(true);
    const janji = { id: 1, showroom_id: 1, lead_id: 1, car_id: null, status: "terjadwal" as const, pengingat_terkirim: 0, dibuat_pada: "x",
      waktu_kunjungan: "2026-12-13T16:30:00Z" }; // 13 Des 23.30 WIB = 14 Des 01.30 WIT
    expect(perluPengingatH1([janji], titik, "Asia/Jakarta")).toHaveLength(1);
    expect(perluPengingatH1([janji], titik, "Asia/Jayapura")).toHaveLength(0);
  });

  it("zona waktu ditebak dari nama kota saat mendaftar; kota tak dikenal tidak ditebak", () => {
    expect(tebakZonaDariKota("Surabaya")).toBe("Asia/Jakarta");
    expect(tebakZonaDariKota("Kota Bandar Lampung")).toBe("Asia/Jakarta");
    expect(tebakZonaDariKota("Pontianak")).toBe("Asia/Jakarta");
    expect(tebakZonaDariKota("Makassar")).toBe("Asia/Makassar");
    expect(tebakZonaDariKota("Pare-Pare")).toBe("Asia/Makassar");
    expect(tebakZonaDariKota("Denpasar, Bali")).toBe("Asia/Makassar");
    expect(tebakZonaDariKota("Balikpapan")).toBe("Asia/Makassar");
    expect(tebakZonaDariKota("Jayapura")).toBe("Asia/Jayapura");
    expect(tebakZonaDariKota("Ambon")).toBe("Asia/Jayapura");
    expect(tebakZonaDariKota("Sumbar")).toBeNull(); // bukan "Sumba" (NTT)
    expect(tebakZonaDariKota("Kalimantan")).toBeNull(); // bisa WIB atau WITA
    expect(tebakZonaDariKota("Ab")).toBeNull();
  });

  it("laporan Lia memakai batas hari zona showroom", () => {
    const masukan = {
      tanggal: "2026-12-12", pesan: [{ lead_id: 1, arah: "masuk", waktu: "2026-12-12T16:30:00Z" }],
      leads: [{ id: 1, dibuat_pada: "2026-12-12T16:30:00Z", car_id_diminati: null, perlu_pemilik: 0, status: "baru" }], janji: [], simulasi: [], mobil: [],
    };
    expect(hitungLaporan({ ...masukan, zona: "Asia/Jakarta" }).chat_masuk).toBe(1);
    expect(hitungLaporan({ ...masukan, zona: "Asia/Jayapura" }).chat_masuk).toBe(0);
  });
});

describe("Chat baru belum dibaca", () => {
  it("dihitung per showroom, hilang setelah dibuka, dan muncul lagi saat pembeli mengirim pesan baru", async () => {
    const sid = showroomBaru("a@contoh.id");
    const lain = showroomBaru("b@contoh.id");
    const buatLead = (s: number, nama: string) =>
      Number(db.prepare("INSERT INTO leads(showroom_id, nama, sumber, status, dibuat_pada) VALUES (?, ?, 'telegram', 'baru', ?)").run(s, nama, new Date().toISOString()).lastInsertRowid);
    const budi = buatLead(sid, "Budi");
    const sari = buatLead(sid, "Sari");
    buatLead(sid, "Tanpa chat");
    simpanPesanMasuk(budi, "Halo", db);
    simpanPesanMasuk(sari, "Masih ada?", db);
    simpanPesanMasuk(buatLead(lain, "Orang lain"), "Halo", db);
    expect(jumlahChatBelumDibaca(sid, db)).toBe(2);
    expect(daftarLead(sid, { status: "belum_dibaca" }, db).map((l) => l.nama).sort()).toEqual(["Budi", "Sari"]);

    tandaiChatDibaca(lain, budi, db); // showroom lain tidak bisa menandai
    expect(jumlahChatBelumDibaca(sid, db)).toBe(2);
    tandaiChatDibaca(sid, budi, db);
    expect(jumlahChatBelumDibaca(sid, db)).toBe(1);

    await new Promise((r) => setTimeout(r, 5));
    simpanPesanMasuk(budi, "Halo lagi", db);
    expect(jumlahChatBelumDibaca(sid, db)).toBe(2);
    expect(jumlahChatBelumDibaca(lain, db)).toBe(1);
  });
});

describe("Data mobil rapi", () => {
  it("huruf awal merek, model, dan warna dirapikan; keterangan tanpa tipe tidak diawali titik", () => {
    const data = dataMobilSchema.parse({ merek: "toyota", model: "avanza", tahun: 2021, transmisi: "otomatis", bahan_bakar: "Bensin", warna: "silver  metalik", jarak_tempuh_km: 45000, harga: 195000000 });
    expect([data.merek, data.model, data.warna]).toEqual(["Toyota", "Avanza", "Silver Metalik"]);
    expect(dataMobilSchema.parse({ ...data, merek: "BMW" }).merek).toBe("BMW");
    expect(keteranganMobil({ varian: null, transmisi: "otomatis", jarak_tempuh_km: 45000, warna: "silver" })).toBe("Matic · 45.000 km · Silver");
    expect(keteranganMobil({ varian: "1.5 G", transmisi: "manual", jarak_tempuh_km: 0, warna: "Hitam" })).toBe("1.5 G · Manual · 0 km · Hitam");
  });

  it("iklan draf lama yang sudah diganti paket baru tidak lagi menunggu persetujuan", () => {
    const sid = showroomBaru("draf@contoh.id");
    const carId = tambahMobil(sid);
    const iklan = (status: string, waktu: string) => db.prepare("INSERT INTO ad_assets(showroom_id, car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, ?, 'video_tegak', 'x.mp4', ?, ?)").run(sid, carId, status, waktu);
    iklan("draf", "2026-12-12T17:22:00.000Z");
    iklan("draf", "2026-12-12T17:24:00.000Z");
    iklan("disetujui", "2026-12-12T17:27:00.000Z");
    expect(asetMenunggu(sid, db)).toHaveLength(1);
    migrasi(db);
    expect(asetMenunggu(sid, db)).toHaveLength(0);
    expect((db.prepare("SELECT status FROM ad_assets ORDER BY id").all() as { status: string }[]).map((r) => r.status)).toEqual(["ditolak", "ditolak", "disetujui"]);
  });
});