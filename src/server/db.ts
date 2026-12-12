import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

// turbopackIgnore: database dan media ditulis saat berjalan; jangan dilacak bundler (mencegah muat ulang terus-menerus di next dev).
export const DATA_DIR = join(/* turbopackIgnore: true */ process.cwd(), "data");

export function dbPath() {
  return process.env.KEMUDI_DB_PATH || join(DATA_DIR, "kemudi.sqlite");
}

const SKEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, nama TEXT NOT NULL, password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, kedaluwarsa TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS showroom (
  id INTEGER PRIMARY KEY, nama TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, alamat TEXT NOT NULL, kota TEXT NOT NULL,
  nomor_telepon TEXT NOT NULL, jam_buka TEXT NOT NULL, jam_buka_mulai INTEGER NOT NULL DEFAULT 8,
  jam_buka_selesai INTEGER NOT NULL DEFAULT 17, warna_utama TEXT NOT NULL DEFAULT '#1F5F4A', logo_path TEXT,
  bunga_flat_per_tahun REAL NOT NULL DEFAULT 5.5, batas_pengingat INTEGER NOT NULL DEFAULT 3,
  lat REAL, lng REAL
);
CREATE TABLE IF NOT EXISTS cars (
  id INTEGER PRIMARY KEY, merek TEXT NOT NULL, model TEXT NOT NULL, varian TEXT, tahun INTEGER NOT NULL,
  transmisi TEXT NOT NULL, bahan_bakar TEXT NOT NULL, warna TEXT NOT NULL, jarak_tempuh_km INTEGER NOT NULL,
  harga INTEGER NOT NULL, pajak_berlaku_sampai TEXT, kondisi TEXT, kelengkapan TEXT,
  status TEXT NOT NULL DEFAULT 'tersedia', terjual_pada TEXT, dibuat_pada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS car_media (
  id INTEGER PRIMARY KEY, car_id INTEGER NOT NULL, jenis TEXT NOT NULL, label TEXT NOT NULL DEFAULT 'lainnya',
  path TEXT NOT NULL, durasi_detik REAL, urutan INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ad_assets (
  id INTEGER PRIMARY KEY, car_id INTEGER NOT NULL, jenis TEXT NOT NULL, path_atau_isi TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draf', dibuat_pada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY, nama TEXT NOT NULL, telegram_chat_id TEXT, telegram_username TEXT, nomor_telepon TEXT,
  car_id_diminati INTEGER, sumber TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'baru', agen_aktif TEXT NOT NULL DEFAULT 'dimas',
  perlu_pemilik INTEGER NOT NULL DEFAULT 0, jumlah_pengingat INTEGER NOT NULL DEFAULT 0, terakhir_pesan_masuk TEXT,
  terakhir_dihubungi TEXT, catatan TEXT, kunci_pengunjung TEXT, dibuat_pada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, lead_id INTEGER NOT NULL, arah TEXT NOT NULL, isi TEXT NOT NULL, lampiran_path TEXT,
  pengirim TEXT NOT NULL, status_kirim TEXT NOT NULL DEFAULT 'terkirim', telegram_message_id TEXT, tombol_json TEXT,
  waktu TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY, lead_id INTEGER NOT NULL, car_id INTEGER, waktu_kunjungan TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'terjadwal', pengingat_terkirim INTEGER NOT NULL DEFAULT 0, dibuat_pada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS credit_simulations (
  id INTEGER PRIMARY KEY, lead_id INTEGER, car_id INTEGER NOT NULL, uang_muka INTEGER NOT NULL, tenor_bulan INTEGER NOT NULL,
  bunga REAL NOT NULL, cicilan_per_bulan INTEGER NOT NULL, dibuat_pada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS daily_reports (
  id INTEGER PRIMARY KEY, tanggal TEXT NOT NULL, data_json TEXT NOT NULL, saran_teks TEXT NOT NULL,
  terkirim_telegram INTEGER NOT NULL DEFAULT 0, mode TEXT, dibuat_pada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_activity (
  id INTEGER PRIMARY KEY, agen TEXT NOT NULL, aksi TEXT NOT NULL, ringkasan TEXT NOT NULL, status TEXT NOT NULL,
  mode TEXT, waktu TEXT NOT NULL, ref_id INTEGER
);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY, jenis TEXT NOT NULL, payload_json TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'antre',
  percobaan INTEGER NOT NULL DEFAULT 0, error TEXT, progres INTEGER NOT NULL DEFAULT 0, keterangan TEXT,
  dibuat_pada TEXT NOT NULL, selesai_pada TEXT
);
CREATE INDEX IF NOT EXISTS idx_messages_lead ON messages(lead_id, id);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status_kirim);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status, id);
CREATE INDEX IF NOT EXISTS idx_activity_waktu ON agent_activity(waktu);
CREATE INDEX IF NOT EXISTS idx_leads_chat ON leads(telegram_chat_id);
`;

/** Versi 2: banyak showroom, peran akun, paket langganan, zona waktu. */
const SKEMA_V2 = `
CREATE TABLE IF NOT EXISTS showroom_settings (
  showroom_id INTEGER NOT NULL, key TEXT NOT NULL, value TEXT, PRIMARY KEY (showroom_id, key)
);
CREATE TABLE IF NOT EXISTS pemakaian_video (
  id INTEGER PRIMARY KEY, showroom_id INTEGER NOT NULL, car_id INTEGER, job_id INTEGER, waktu TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pembayaran (
  id INTEGER PRIMARY KEY, showroom_id INTEGER NOT NULL, user_id INTEGER, paket TEXT NOT NULL, jumlah INTEGER NOT NULL,
  metode TEXT NOT NULL, bukti_path TEXT NOT NULL, catatan TEXT, status TEXT NOT NULL DEFAULT 'menunggu_konfirmasi', alasan TEXT,
  dibuat_pada TEXT NOT NULL, diputuskan_pada TEXT
);
CREATE TABLE IF NOT EXISTS reset_sandi (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, kode_hash TEXT NOT NULL, kedaluwarsa TEXT NOT NULL,
  percobaan INTEGER NOT NULL DEFAULT 0, dipakai INTEGER NOT NULL DEFAULT 0, dibuat_pada TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_showroom ON users(showroom_id);
CREATE INDEX IF NOT EXISTS idx_cars_showroom ON cars(showroom_id, status);
CREATE INDEX IF NOT EXISTS idx_leads_showroom ON leads(showroom_id, telegram_chat_id);
CREATE INDEX IF NOT EXISTS idx_messages_showroom ON messages(showroom_id, waktu);
CREATE INDEX IF NOT EXISTS idx_appointments_showroom ON appointments(showroom_id, waktu_kunjungan);
CREATE INDEX IF NOT EXISTS idx_activity_showroom ON agent_activity(showroom_id, waktu);
CREATE INDEX IF NOT EXISTS idx_jobs_showroom ON jobs(showroom_id, status);
CREATE INDEX IF NOT EXISTS idx_reports_showroom ON daily_reports(showroom_id, tanggal);
CREATE INDEX IF NOT EXISTS idx_pemakaian_showroom ON pemakaian_video(showroom_id, waktu);
CREATE INDEX IF NOT EXISTS idx_pembayaran_status ON pembayaran(status, id);
`;

/** Versi 3: riwayat perintah Revisi Video (Copilot/cadangan/ubah cepat) per mobil. */
const SKEMA_V3 = `
CREATE TABLE IF NOT EXISTS revisi_video (
  id INTEGER PRIMARY KEY, showroom_id INTEGER NOT NULL, car_id INTEGER NOT NULL, perintah TEXT NOT NULL, ringkasan TEXT,
  pengaturan_json TEXT, mode TEXT, status TEXT NOT NULL DEFAULT 'antre', gratis INTEGER NOT NULL DEFAULT 0,
  job_id INTEGER, versi INTEGER, dibuat_pada TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_revisi_mobil ON revisi_video(showroom_id, car_id, id);
CREATE INDEX IF NOT EXISTS idx_aset_mobil ON ad_assets(car_id, versi);
CREATE TABLE IF NOT EXISTS car_waitlist (
  id INTEGER PRIMARY KEY, showroom_id INTEGER NOT NULL, car_id INTEGER NOT NULL, lead_id INTEGER NOT NULL,
  dibuat_pada TEXT NOT NULL, diberitahu_pada TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_waitlist_mobil_lead ON car_waitlist(car_id, lead_id);
CREATE INDEX IF NOT EXISTS idx_appointments_mobil ON appointments(showroom_id, car_id, status, waktu_kunjungan);
`;

/** Tabel yang datanya dipisah per showroom. */
export const TABEL_SHOWROOM = ["users", "cars", "car_media", "ad_assets", "leads", "messages", "appointments", "credit_simulations",
  "daily_reports", "agent_activity", "jobs"] as const;

/** Setelan yang dulu global, kini milik masing-masing showroom (bot Telegram, akun pemilik, catatan Dimas). */
export const SETELAN_SHOWROOM = ["telegram_bot_token", "telegram_bot_username", "telegram_bot_nama", "telegram_status", "telegram_owner_chat_id",
  "telegram_owner_nama", "telegram_owner_link_code", "telegram_owner_balas_lead", "telegram_owner_kirim_media", "telegram_teruskan_chat", "dimas_catatan"];

function adaKolom(db: Db, tabel: string, kolom: string) {
  return (db.prepare(`PRAGMA table_info(${tabel})`).all() as { name: string }[]).some((k) => k.name === kolom);
}

function tambahKolom(db: Db, tabel: string, kolom: string, definisi: string) {
  if (!adaKolom(db, tabel, kolom)) db.exec(`ALTER TABLE ${tabel} ADD COLUMN ${kolom} ${definisi}`);
}

/** Memindahkan setelan global lama (versi 1) ke satu showroom. Tidak menimpa setelan showroom yang sudah ada. */
export function pindahkanSetelanLama(sid: number, db: Db) {
  const tanda = SETELAN_SHOWROOM.map(() => "?").join(",");
  const syarat = `key IN (${tanda}) OR key LIKE 'tg_file:%'`;
  db.prepare(`INSERT OR IGNORE INTO showroom_settings(showroom_id, key, value) SELECT ?, key, value FROM settings WHERE ${syarat}`).run(sid, ...SETELAN_SHOWROOM);
  db.prepare(`DELETE FROM settings WHERE ${syarat}`).run(...SETELAN_SHOWROOM);
}

export function bukaDb(path = dbPath()): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout = 8000;");
  if (path !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = OFF;");
  migrasi(db);
  return db;
}

export function migrasi(db: Db) {
  db.exec(SKEMA);
  db.prepare("INSERT OR IGNORE INTO settings(key, value) VALUES ('versi_skema', '1')").run();
  tambahKolom(db, "showroom", "zona_waktu", "TEXT NOT NULL DEFAULT 'Asia/Makassar'");
  tambahKolom(db, "showroom", "paket", "TEXT NOT NULL DEFAULT 'gratis'");
  tambahKolom(db, "showroom", "paket_mulai", "TEXT");
  tambahKolom(db, "showroom", "paket_berakhir", "TEXT");
  tambahKolom(db, "showroom", "dibuat_pada", "TEXT");
  for (const tabel of TABEL_SHOWROOM) tambahKolom(db, tabel, "showroom_id", "INTEGER");
  tambahKolom(db, "users", "peran", "TEXT NOT NULL DEFAULT 'pemilik'");
  tambahKolom(db, "users", "status", "TEXT NOT NULL DEFAULT 'aktif'");
  tambahKolom(db, "users", "dibuat_pada", "TEXT");
  // Waktu terakhir pemilik/karyawan membuka chat pembeli di web, untuk tanda chat belum dibaca.
  tambahKolom(db, "leads", "dibaca_pada", "TEXT");
  db.exec(SKEMA_V2);
  // Versi video iklan: setiap paket (video + teks) dari satu pekerjaan Rara adalah satu versi, beserta pengaturan videonya.
  tambahKolom(db, "ad_assets", "versi", "INTEGER");
  tambahKolom(db, "ad_assets", "pengaturan_json", "TEXT");
  db.exec(SKEMA_V3);
  // Pembeli yang memesan/membeli mobil (bila dipilih pemilik), agar jadwal dan pesannya tidak diperlakukan sebagai "pembeli lain".
  tambahKolom(db, "cars", "dipesan_oleh", "INTEGER");
  db.exec(`UPDATE ad_assets SET versi = (SELECT COUNT(DISTINCT b.dibuat_pada) FROM ad_assets b
    WHERE b.car_id = ad_assets.car_id AND b.dibuat_pada <= ad_assets.dibuat_pada) WHERE versi IS NULL`);
  // Pembersihan: iklan draf yang sudah tergantikan paket lebih baru tidak lagi dihitung "menunggu persetujuan".
  db.exec(`UPDATE ad_assets SET status = 'ditolak' WHERE status = 'draf'
    AND dibuat_pada < (SELECT MAX(b.dibuat_pada) FROM ad_assets b WHERE b.car_id = ad_assets.car_id)`);
  if (Number(getSetting("versi_skema", db) ?? "1") < 2) {
    // Data lama (satu showroom) menjadi milik showroom pertama agar tetap terbaca.
    transaksi(db, () => {
      const pertama = db.prepare("SELECT id FROM showroom ORDER BY id LIMIT 1").get() as { id: number } | undefined;
      if (pertama) {
        for (const tabel of TABEL_SHOWROOM) db.prepare(`UPDATE ${tabel} SET showroom_id = ? WHERE showroom_id IS NULL`).run(pertama.id);
        pindahkanSetelanLama(pertama.id, db);
      }
      setSetting("versi_skema", "2", db);
    });
  }
}

const g = globalThis as unknown as { __kemudiDb?: Db };

export function getDb(): Db {
  if (!g.__kemudiDb) g.__kemudiDb = bukaDb();
  return g.__kemudiDb;
}

/** Untuk tes: ganti koneksi global. */
export function setDb(db: Db | undefined) {
  g.__kemudiDb = db;
}

export function sekarangIso() {
  return new Date().toISOString();
}

export function getSetting(key: string, db = getDb()): string | null {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string | null } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string | null, db = getDb()) {
  if (value === null) db.prepare("DELETE FROM settings WHERE key = ?").run(key);
  else db.prepare("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}

/** Setelan milik satu showroom (token bot, akun Telegram pemilik, dan lainnya). */
export function getSetelan(sid: number, key: string, db = getDb()): string | null {
  const row = db.prepare("SELECT value FROM showroom_settings WHERE showroom_id = ? AND key = ?").get(sid, key) as { value: string | null } | undefined;
  return row?.value ?? null;
}

export function setSetelan(sid: number, key: string, value: string | null, db = getDb()) {
  if (value === null) db.prepare("DELETE FROM showroom_settings WHERE showroom_id = ? AND key = ?").run(sid, key);
  else db.prepare(`INSERT INTO showroom_settings(showroom_id, key, value) VALUES (?, ?, ?)
    ON CONFLICT(showroom_id, key) DO UPDATE SET value = excluded.value`).run(sid, key, value);
}

export function transaksi<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const hasil = fn();
    db.exec("COMMIT");
    return hasil;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
