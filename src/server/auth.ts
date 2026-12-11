import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getDb, type Db } from "@/server/db";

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
