import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getDb, transaksi, type Db } from "@/server/db";

export const NAMA_COOKIE = "kemudi_sesi";
export const UMUR_SESI_DETIK = 7 * 24 * 60 * 60;

export function hashSandi(sandi: string): string {
  const garam = randomBytes(16);
  const hasil = scryptSync(sandi, garam, 32);
  return `scrypt$${garam.toString("hex")}$${hasil.toString("hex")}`;
}

export function cocokSandi(sandi: string, simpanan: string): boolean {
  const [jenis, garam, hash] = simpanan.split("$");
  if (jenis !== "scrypt" || !garam || !hash) return false;
  const hasil = scryptSync(sandi, Buffer.from(garam, "hex"), 32);
  const target = Buffer.from(hash, "hex");
  return target.length === hasil.length && timingSafeEqual(hasil, target);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export type Pengguna = { id: number; email: string; nama: string };

export function adaAkun(db: Db = getDb()): boolean {
  return !!db.prepare("SELECT 1 FROM users LIMIT 1").get();
}

export function slugDari(nama: string): string {
  return nama.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "showroom";
}

export type DataDaftar = {
  nama: string; email: string; sandi: string;
  showroom: { nama: string; nomor_telepon: string; alamat: string; kota: string };
};

/**
 * Satu website OtoPilot untuk satu showroom: pendaftaran pertama membuat akun pemilik dan profil showroom.
 * Setelah ada akun, pendaftaran ditutup dan pemilik cukup masuk.
 */
export function daftarAkun(d: DataDaftar, db: Db = getDb()): { ok: true; token: string } | { ok: false; pesan: string } {
  const email = d.email.trim().toLowerCase();
  const s = d.showroom;
  const hasil = transaksi(db, () => {
    if (adaAkun(db)) return false;
    const ada = db.prepare("SELECT id FROM showroom ORDER BY id LIMIT 1").get() as { id: number } | undefined;
    if (ada) {
      db.prepare("UPDATE showroom SET nama = ?, slug = ?, nomor_telepon = ?, alamat = ?, kota = ? WHERE id = ?")
        .run(s.nama, slugDari(s.nama), s.nomor_telepon, s.alamat, s.kota, ada.id);
    } else {
      db.prepare("INSERT INTO showroom(nama, slug, nomor_telepon, alamat, kota, jam_buka) VALUES (?, ?, ?, ?, ?, '08.00–17.00 WITA')")
        .run(s.nama, slugDari(s.nama), s.nomor_telepon, s.alamat, s.kota);
    }
    db.prepare("INSERT INTO users(email, nama, password_hash) VALUES (?, ?, ?)").run(email, d.nama.trim(), hashSandi(d.sandi));
    return true;
  });
  if (!hasil) return { ok: false, pesan: "Showroom sudah terdaftar. Silakan masuk dengan akun pemilik." };
  return { ok: true, token: masuk(email, d.sandi, db)! };
}

export function masuk(email: string, sandi: string, db: Db = getDb()): string | null {
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase()) as (Pengguna & { password_hash: string }) | undefined;
  if (!user || !cocokSandi(sandi, user.password_hash)) return null;
  const token = randomBytes(32).toString("base64url");
  const kedaluwarsa = new Date(Date.now() + UMUR_SESI_DETIK * 1000).toISOString();
  db.prepare("DELETE FROM sessions WHERE kedaluwarsa < ?").run(new Date().toISOString());
  db.prepare("INSERT INTO sessions(token_hash, user_id, kedaluwarsa) VALUES (?, ?, ?)").run(hashToken(token), user.id, kedaluwarsa);
  return token;
}

export function penggunaDariToken(token: string | undefined | null, db: Db = getDb()): Pengguna | null {
  if (!token || token.length > 100) return null;
  const row = db.prepare(`SELECT u.id, u.email, u.nama FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.kedaluwarsa > ?`).get(hashToken(token), new Date().toISOString()) as Pengguna | undefined;
  return row ?? null;
}

export function keluar(token: string | undefined, db: Db = getDb()) {
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}
