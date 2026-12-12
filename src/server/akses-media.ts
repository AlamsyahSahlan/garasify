import { getDb, type Db } from "@/server/db";

export type PemintaMedia = {
  /** Showroom pengguna yang sedang masuk (null bila tidak masuk). */
  sid: number | null;
  /** Pengelola aplikasi (halaman admin) boleh melihat bukti bayar. */
  admin: boolean;
};

/** Showroom pemilik sebuah file media berdasarkan foldernya, atau null bila tidak dapat ditentukan dari path. */
export function showroomMedia(rel: string, db: Db = getDb()): number | null {
  const [, jenis, a, b] = rel.split("/");
  if (jenis === "bukti") return Number(a) || null;
  if (jenis === "unggahan" && (a === "pemilik" || a === "pembeli")) return Number(b) || null;
  if ((jenis === "unggahan" || jenis === "iklan") && /^\d+$/.test(a ?? "")) {
    const car = db.prepare("SELECT showroom_id FROM cars WHERE id = ?").get(Number(a)) as { showroom_id: number } | undefined;
    if (car) return car.showroom_id;
  }
  // File lama, kolase daftar mobil, atau mobil yang sudah dihapus: cari dari catatan media/pesan.
  const row = db.prepare(`SELECT showroom_id FROM car_media WHERE path = ?
    UNION ALL SELECT showroom_id FROM messages WHERE lampiran_path = ?
    LIMIT 1`).get(rel, rel) as { showroom_id: number } | undefined;
  return row?.showroom_id ?? null;
}

/**
 * Aturan akses /api/media:
 * - pengguna showroom boleh membuka semua media milik showroomnya sendiri, tidak milik showroom lain;
 * - bukti bayar hanya untuk showroom pemiliknya dan pengelola aplikasi;
 * - tanpa masuk, media showroom tidak dapat diakses.
 */
export function bolehAksesMedia(rel: string, p: PemintaMedia, db: Db = getDb()): boolean {
  const [awal, jenis] = rel.split("/");
  if (awal !== "media" || !jenis || jenis === "kerja") return false;
  const pemilik = showroomMedia(rel, db);
  if (p.sid !== null && pemilik !== null && p.sid === pemilik) return true;
  if (jenis === "bukti") return p.admin;
  return false;
}
