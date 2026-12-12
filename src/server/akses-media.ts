import { createHash } from "node:crypto";
import { getDb, type Db } from "@/server/db";

export const COOKIE_PENGUNJUNG = "kemudi_pengunjung";

export function hashPengunjung(nilai: string): string {
  return createHash("sha256").update(nilai).digest("hex");
}

export type PemintaMedia = {
  /** Showroom pengguna yang sedang masuk (null bila tidak masuk). */
  sid: number | null;
  /** Pengelola aplikasi (halaman admin) boleh melihat bukti bayar. */
  admin: boolean;
  /** Hash cookie pengunjung katalog, untuk lampiran di chat miliknya sendiri. */
  kunciPengunjung: string | null;
};

function ada(db: Db, sql: string, ...p: (string | number)[]) {
  return !!db.prepare(sql).get(...p);
}

/** Showroom pemilik sebuah file media berdasarkan foldernya, atau null bila tidak dapat ditentukan dari path. */
export function showroomMedia(rel: string, db: Db = getDb()): number | null {
  const [, jenis, a, b] = rel.split("/");
  if (jenis === "bukti") return Number(a) || null;
  if (jenis === "unggahan" && a === "pemilik") return Number(b) || null;
  if ((jenis === "unggahan" || jenis === "iklan") && /^\d+$/.test(a ?? "")) {
    const car = db.prepare("SELECT showroom_id FROM cars WHERE id = ?").get(Number(a)) as { showroom_id: number } | undefined;
    if (car) return car.showroom_id;
  }
  // File lama atau mobil yang sudah dihapus: cari dari catatan media/pesan.
  const row = db.prepare(`SELECT showroom_id FROM car_media WHERE path = ?
    UNION ALL SELECT showroom_id FROM messages WHERE lampiran_path = ?
    LIMIT 1`).get(rel, rel) as { showroom_id: number } | undefined;
  return row?.showroom_id ?? null;
}

/** Media yang memang tampil di katalog publik: foto/klip mobil yang belum terjual dan video iklan yang sudah disetujui. */
function mediaPublik(rel: string, db: Db): boolean {
  const [, jenis] = rel.split("/");
  if (jenis === "daftar") return true; // gambar daftar mobil tersedia yang dikirim Dimas
  if (jenis === "unggahan") {
    return ada(db, `SELECT 1 FROM car_media m JOIN cars c ON c.id = m.car_id WHERE m.path = ? AND c.status != 'terjual'`, rel);
  }
  if (jenis === "iklan") {
    const video = rel.replace(/\.jpg$/, ".mp4");
    return ada(db, `SELECT 1 FROM ad_assets a JOIN cars c ON c.id = a.car_id
      WHERE a.path_atau_isi = ? AND a.status = 'disetujui' AND c.status != 'terjual'`, video);
  }
  return false;
}

/**
 * Aturan akses /api/media:
 * - pengguna showroom boleh membuka semua media milik showroomnya sendiri, tidak milik showroom lain;
 * - publik hanya media yang tampil di katalog, atau lampiran di chat katalog miliknya sendiri;
 * - bukti bayar hanya untuk showroom pemiliknya dan pengelola aplikasi.
 */
export function bolehAksesMedia(rel: string, p: PemintaMedia, db: Db = getDb()): boolean {
  const [awal, jenis] = rel.split("/");
  if (awal !== "media" || !jenis || jenis === "kerja") return false;
  const pemilik = showroomMedia(rel, db);
  if (p.sid !== null && pemilik !== null && p.sid === pemilik) return true;
  if (jenis === "bukti") return p.admin;
  if (mediaPublik(rel, db)) return true;
  if (p.kunciPengunjung) {
    return ada(db, `SELECT 1 FROM messages m JOIN leads l ON l.id = m.lead_id WHERE m.lampiran_path = ? AND l.kunci_pengunjung = ?`, rel, p.kunciPengunjung);
  }
  return false;
}
