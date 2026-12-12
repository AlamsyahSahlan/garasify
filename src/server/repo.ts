import type { AdAsset, Agen, AgentActivity, Car, CarMedia, Job, Lead, Message, Pengirim, Showroom, Tombol } from "@/lib/types";
import { getDb, sekarangIso, type Db } from "@/server/db";

function salin<T extends object>(row: T | undefined): T | undefined {
  // Baris node:sqlite berprototipe null; salin agar aman dikirim ke Client Component.
  return row ? { ...row } : undefined;
}

export function ambilShowroom(sid: number, db: Db = getDb()): Showroom {
  const row = db.prepare("SELECT * FROM showroom WHERE id = ?").get(sid) as Showroom | undefined;
  if (!row) throw new Error("Showroom tidak ditemukan. Silakan masuk kembali.");
  return { ...row };
}

export function showroomDariSlug(slug: string, db: Db = getDb()): Showroom | undefined {
  return salin(db.prepare("SELECT * FROM showroom WHERE slug = ?").get(slug) as Showroom | undefined);
}

export function daftarShowroom(db: Db = getDb()): Showroom[] {
  return (db.prepare("SELECT * FROM showroom ORDER BY id").all() as Showroom[]).map((s) => ({ ...s }));
}

/** Apakah sudah ada showroom yang mendaftar di website ini. */
export function adaShowroom(db: Db = getDb()): boolean {
  return !!db.prepare("SELECT 1 FROM showroom LIMIT 1").get();
}

/** Mobil berdasarkan id tanpa memeriksa showroom. Hanya untuk kode agen yang id-nya berasal dari data showroom itu sendiri. */
export function ambilMobil(id: number, db: Db = getDb()): Car | undefined {
  return db.prepare("SELECT * FROM cars WHERE id = ?").get(id) as Car | undefined;
}

/** Mobil milik showroom tertentu. Dipakai semua halaman dan aksi pengguna agar data showroom lain tidak bisa dibuka. */
export function mobilShowroom(sid: number, id: number, db: Db = getDb()): Car | undefined {
  return salin(db.prepare("SELECT * FROM cars WHERE id = ? AND showroom_id = ?").get(id, sid) as Car | undefined);
}

export function daftarMobil(sid: number, db: Db = getDb()): Car[] {
  return db.prepare("SELECT * FROM cars WHERE showroom_id = ? ORDER BY dibuat_pada DESC, id DESC").all(sid) as Car[];
}

export function mediaMobil(carId: number, db: Db = getDb()): CarMedia[] {
  return db.prepare("SELECT * FROM car_media WHERE car_id = ? ORDER BY urutan, id").all(carId) as CarMedia[];
}

export function asetIklan(carId: number, db: Db = getDb()): AdAsset[] {
  return db.prepare("SELECT * FROM ad_assets WHERE car_id = ? ORDER BY id DESC").all(carId) as AdAsset[];
}

/** Aset terbaru per jenis yang tidak ditolak. */
export function asetTerbaru(carId: number, jenis: AdAsset["jenis"], db: Db = getDb(), hanyaDisetujui = false): AdAsset | undefined {
  const sql = hanyaDisetujui
    ? "SELECT * FROM ad_assets WHERE car_id = ? AND jenis = ? AND status = 'disetujui' ORDER BY id DESC LIMIT 1"
    : "SELECT * FROM ad_assets WHERE car_id = ? AND jenis = ? AND status != 'ditolak' ORDER BY id DESC LIMIT 1";
  return db.prepare(sql).get(carId, jenis) as AdAsset | undefined;
}

export function fotoUtama(carId: number, db: Db = getDb()): string | null {
  const foto = db.prepare("SELECT path FROM car_media WHERE car_id = ? AND jenis = 'foto' ORDER BY urutan, id LIMIT 1").get(carId) as { path: string } | undefined;
  return foto?.path ?? null;
}

/** Lead berdasarkan id tanpa memeriksa showroom (untuk agen). */
export function ambilLead(id: number, db: Db = getDb()): Lead | undefined {
  return db.prepare("SELECT * FROM leads WHERE id = ?").get(id) as Lead | undefined;
}

export function leadShowroom(sid: number, id: number, db: Db = getDb()): Lead | undefined {
  return salin(db.prepare("SELECT * FROM leads WHERE id = ? AND showroom_id = ?").get(id, sid) as Lead | undefined);
}

export function pesanLead(leadId: number, db: Db = getDb(), setelahId = 0): Message[] {
  return db.prepare("SELECT * FROM messages WHERE lead_id = ? AND id > ? ORDER BY id").all(leadId, setelahId) as Message[];
}

export function perbaruiLead(id: number, data: Partial<Omit<Lead, "id" | "showroom_id">>, db: Db = getDb()) {
  const kunci = Object.keys(data);
  if (!kunci.length) return;
  const nilai = kunci.map((k) => (data as Record<string, unknown>)[k] as string | number | null);
  db.prepare(`UPDATE leads SET ${kunci.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(...nilai, id);
}

export type PesanKeluar = { isi: string; pengirim: Pengirim; tombol?: Tombol[]; lampiran?: string | null };

/** Menyimpan pesan keluar. Pesan Telegram diantre untuk dikirim worker; tanpa chat Telegram tersimpan sebagai demo. */
export function simpanPesanKeluar(lead: Lead, pesan: PesanKeluar, db: Db = getDb()): number {
  const status = lead.telegram_chat_id ? "antre" : "demo";
  const waktu = sekarangIso();
  const hasil = db.prepare(`INSERT INTO messages(showroom_id, lead_id, arah, isi, lampiran_path, pengirim, status_kirim, tombol_json, waktu)
    VALUES (?, ?, 'keluar', ?, ?, ?, ?, ?, ?)`).run(lead.showroom_id, lead.id, pesan.isi, pesan.lampiran ?? null, pesan.pengirim, status,
    pesan.tombol?.length ? JSON.stringify(pesan.tombol) : null, waktu);
  db.prepare("UPDATE leads SET terakhir_dihubungi = ? WHERE id = ?").run(waktu, lead.id);
  return Number(hasil.lastInsertRowid);
}

export function simpanPesanMasuk(leadId: number, isi: string, db: Db = getDb(), telegramMessageId?: string, lampiranPath?: string | null): number {
  const waktu = sekarangIso();
  const hasil = db.prepare(`INSERT INTO messages(showroom_id, lead_id, arah, isi, lampiran_path, pengirim, status_kirim, telegram_message_id, waktu)
    VALUES ((SELECT showroom_id FROM leads WHERE id = ?), ?, 'masuk', ?, ?, 'pembeli', 'terkirim', ?, ?)`)
    .run(leadId, leadId, isi.slice(0, 2000), lampiranPath ?? null, telegramMessageId ?? null, waktu);
  db.prepare("UPDATE leads SET terakhir_pesan_masuk = ? WHERE id = ?").run(waktu, leadId);
  return Number(hasil.lastInsertRowid);
}

export function catatAktivitas(
  sid: number,
  data: { agen: Agen; aksi: string; ringkasan: string; status?: AgentActivity["status"]; mode?: AgentActivity["mode"]; ref_id?: number | null },
  db: Db = getDb(),
): number {
  const hasil = db.prepare("INSERT INTO agent_activity(showroom_id, agen, aksi, ringkasan, status, mode, waktu, ref_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(sid, data.agen, data.aksi, data.ringkasan.slice(0, 400), data.status ?? "selesai", data.mode ?? null, sekarangIso(), data.ref_id ?? null);
  return Number(hasil.lastInsertRowid);
}

export function perbaruiAktivitas(id: number, data: Partial<Pick<AgentActivity, "ringkasan" | "status" | "mode">>, db: Db = getDb()) {
  const kunci = Object.keys(data) as (keyof typeof data)[];
  if (!kunci.length) return;
  db.prepare(`UPDATE agent_activity SET ${kunci.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`)
    .run(...kunci.map((k) => (data[k] as string | null) ?? null), id);
}

export function antrekanJob(sid: number, jenis: string, payload: Record<string, unknown> = {}, db: Db = getDb()): number {
  const hasil = db.prepare("INSERT INTO jobs(showroom_id, jenis, payload_json, dibuat_pada) VALUES (?, ?, ?, ?)").run(sid, jenis, JSON.stringify(payload), sekarangIso());
  return Number(hasil.lastInsertRowid);
}

export function ambilJob(id: number, db: Db = getDb()): Job | undefined {
  return db.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as Job | undefined;
}

export function progresJob(id: number, progres: number, keterangan: string, db: Db = getDb()) {
  db.prepare("UPDATE jobs SET progres = ?, keterangan = ? WHERE id = ?").run(Math.max(0, Math.min(100, Math.round(progres))), keterangan, id);
}

/** Menyetujui paket iklan terbaru (video dan teks) yang masih draf untuk satu mobil. */
/** Iklan draf lama sebuah mobil ditandai ditolak saat paket iklan baru dibuat. */
export function gantiDrafLama(carId: number, db: Db = getDb()) {
  db.prepare("UPDATE ad_assets SET status = 'ditolak' WHERE car_id = ? AND status = 'draf'").run(carId);
}

export function setujuiIklanTerbaru(carId: number, db: Db = getDb()): boolean {
  const car = ambilMobil(carId, db);
  const draf = db.prepare("SELECT dibuat_pada FROM ad_assets WHERE car_id = ? AND jenis = 'video_tegak' AND status = 'draf' ORDER BY id DESC LIMIT 1")
    .get(carId) as { dibuat_pada: string } | undefined;
  if (!car || !draf) return false;
  db.prepare("UPDATE ad_assets SET status = 'disetujui' WHERE car_id = ? AND dibuat_pada = ? AND status = 'draf'").run(carId, draf.dibuat_pada);
  db.prepare("UPDATE agent_activity SET status = 'selesai' WHERE agen = 'rara' AND status = 'menunggu_persetujuan' AND ref_id = ? AND showroom_id = ?").run(carId, car.showroom_id);
  catatAktivitas(car.showroom_id, { agen: "rara", aksi: "disetujui", ringkasan: `Pemilik menyetujui iklan untuk mobil #${carId} lewat Telegram`, ref_id: carId }, db);
  return true;
}

/**
 * Mengenali semua mobil yang modelnya disebut dalam teks (mis. "beda Avanza dan Xpander").
 * Bila satu model punya beberapa unit, saring dengan tahun ("Avanza 2020"), warna ("Brio putih"),
 * dan transmisi ("matic"/"manual"). Saringan yang tidak menyisakan unit diabaikan; bila masih tersisa
 * beberapa unit, unit yang belum terjual didahulukan agar pembeli bisa memilih unit yang dimaksud.
 */
export function cariSemuaMobilDariTeks(teks: string, mobil: Car[]): Car[] {
  const normal = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const tNormal = normal(teks);
  const kecil = teks.toLowerCase();
  const kata = new Set(kecil.split(/[^a-z0-9-]+/).map(normal).filter(Boolean));
  const tahunDisebut = new Set([...teks.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map((m) => Number(m[1])));
  const transmisiDisebut = /\b(matic|matik|otomatis|automatic|cvt)\b/i.test(teks) || /\bAT\b/.test(teks) ? "otomatis"
    : /\bmanual\b/i.test(teks) || /\bMT\b/.test(teks) ? "manual" : null;
  const warnaCocok = (m: Car) => m.warna.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3)
    .some((w) => new RegExp(`\\b${w}\\b`).test(kecil));
  const cocok = mobil.filter((m) => {
    const model = normal(m.model);
    if (model.length >= 3 && tNormal.includes(model)) return true;
    // Cocokkan sebagian nama model, misalnya "Xpander" untuk "Xpander Cross" atau "Innova" untuk "Kijang Innova".
    return m.model.toLowerCase().split(/[\s]+/).map(normal).some((k) => k.length >= 4 && kata.has(k));
  });
  if (!cocok.length) return [];
  const grup = new Map<string, Car[]>();
  for (const m of cocok) {
    const k = normal(m.model);
    grup.set(k, [...(grup.get(k) ?? []), m]);
  }
  const saring = (daftar: Car[], syarat: (m: Car) => boolean) => {
    const pas = daftar.filter(syarat);
    return pas.length ? pas : daftar;
  };
  return [...grup.values()].flatMap((daftar) => {
    let hasil = daftar;
    if (hasil.length > 1 && tahunDisebut.size) hasil = saring(hasil, (m) => tahunDisebut.has(m.tahun));
    if (hasil.length > 1) hasil = saring(hasil, warnaCocok);
    if (hasil.length > 1 && transmisiDisebut) hasil = saring(hasil, (m) => m.transmisi === transmisiDisebut);
    if (hasil.length > 1) hasil = saring(hasil, (m) => m.status !== "terjual");
    return hasil;
  });
}

export function cariMobilDariTeks(teks: string, mobil: Car[]): Car | undefined {
  return cariSemuaMobilDariTeks(teks, mobil)[0];
}

/**
 * Jadwal kunjungan aktif milik calon pembeli LAIN untuk satu mobil: satu waktu (paling dekat) per pembeli, terurut dari yang terdekat.
 * Hanya mengembalikan waktu (ISO), tanpa nama, username, atau telepon pembeli lain.
 */
export function jadwalPeminatLain(sid: number, carId: number, kecualiLeadId: number | null, sekarang: Date = new Date(), db: Db = getDb()): string[] {
  const rows = db.prepare(`SELECT MIN(waktu_kunjungan) AS waktu FROM appointments
    WHERE showroom_id = ? AND car_id = ? AND status = 'terjadwal' AND waktu_kunjungan > ? AND lead_id != ?
    GROUP BY lead_id ORDER BY waktu`).all(sid, carId, sekarang.toISOString(), kecualiLeadId ?? -1) as { waktu: string }[];
  return rows.map((r) => r.waktu);
}

/** Mobil pengganti: maksimal `maks` mobil lain yang tersedia di showroom yang sama, transmisi sama didahulukan lalu harga terdekat. */
export function mobilPengganti(sid: number, car: Pick<Car, "id" | "transmisi" | "harga">, db: Db = getDb(), maks = 3): Car[] {
  const rows = db.prepare("SELECT * FROM cars WHERE showroom_id = ? AND status = 'tersedia' AND id != ?").all(sid, car.id) as Car[];
  return rows
    .sort((a, b) => Number(b.transmisi === car.transmisi) - Number(a.transmisi === car.transmisi) || Math.abs(a.harga - car.harga) - Math.abs(b.harga - car.harga) || b.id - a.id)
    .slice(0, maks);
}
