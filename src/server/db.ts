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
