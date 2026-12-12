import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { kapitalAwal } from "@/lib/format";
import { LABEL_KLIP, type LabelKlip } from "@/lib/types";
import { BATAS_DURASI_KLIP, BATAS_UKURAN_FILE, tebakLabel } from "@/agents/rara-logika";
import { getDb, transaksi, type Db } from "@/server/db";
import { MEDIA_DIR, pathDisk, pathRelatifMedia } from "@/server/media";
import { mobilShowroom } from "@/server/repo";
import { durasiMedia } from "@/server/video";

const tahunIni = new Date().getFullYear();

/** Data mobil yang diisi pemilik/karyawan (tambah dan ubah). */
/** Huruf pertama setiap kata dijadikan kapital ("silver" → "Silver", "toyota" → "Toyota"); singkatan seperti "BMW" tetap. */
export function rapikanKata(teks: string): string {
  return teks.trim().replace(/\s+/g, " ").replace(/(^|\s)(\p{Ll})/gu, (_, awal: string, huruf: string) => awal + huruf.toUpperCase());
}

export const dataMobilSchema = z.object({
  merek: z.string().trim().min(2).max(40).transform(rapikanKata),
  model: z.string().trim().min(1).max(40).transform(rapikanKata),
  varian: z.string().trim().max(60).optional().default(""),
  tahun: z.coerce.number().int().min(1980).max(tahunIni + 1),
  transmisi: z.enum(["otomatis", "manual"]),
  bahan_bakar: z.enum(["Bensin", "Diesel", "Hibrida", "Listrik"]),
  warna: z.string().trim().min(2).max(40).transform(rapikanKata),
  jarak_tempuh_km: z.coerce.number().int().min(0).max(2_000_000),
  harga: z.coerce.number().int().min(1_000_000).max(50_000_000_000),
  pajak_berlaku_sampai: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/).optional().or(z.literal("")),
  kondisi: z.string().trim().max(400).optional().default("").transform(kapitalAwal),
  kelengkapan: z.string().trim().max(300).optional().default("").transform(kapitalAwal),
});
export type DataMobil = z.infer<typeof dataMobilSchema>;

export const NAMA_KOLOM_MOBIL: Record<string, string> = {
  merek: "merek", model: "model", varian: "varian", tahun: "tahun", transmisi: "transmisi", bahan_bakar: "bahan bakar", warna: "warna",
  jarak_tempuh_km: "jarak tempuh", harga: "harga (minimal Rp 1.000.000)", pajak_berlaku_sampai: "pajak", kondisi: "kondisi", kelengkapan: "kelengkapan",
};

export function pesanGalatMobil(error: z.ZodError): string {
  const kolom = [...new Set(error.issues.map((i) => NAMA_KOLOM_MOBIL[String(i.path[0])] ?? String(i.path[0])))];
  return `Periksa isian: ${kolom.join(", ")}.`;
}

export function tanggalPajak(nilai: string | undefined): string | null {
  if (!nilai) return null;
  return nilai.length === 7 ? `${nilai}-01` : nilai;
}

type Hasil = { ok: true; pesan: string } | { ok: false; pesan: string };

export function ubahMobil(sid: number, carId: number, d: DataMobil, db: Db = getDb()): Hasil {
  if (!mobilShowroom(sid, carId, db)) return { ok: false, pesan: "Mobil tidak ditemukan." };
  db.prepare(`UPDATE cars SET merek = ?, model = ?, varian = ?, tahun = ?, transmisi = ?, bahan_bakar = ?, warna = ?, jarak_tempuh_km = ?, harga = ?,
    pajak_berlaku_sampai = ?, kondisi = ?, kelengkapan = ? WHERE id = ? AND showroom_id = ?`)
    .run(d.merek, d.model, d.varian || null, d.tahun, d.transmisi, d.bahan_bakar, d.warna, d.jarak_tempuh_km, d.harga, tanggalPajak(d.pajak_berlaku_sampai),
      d.kondisi || null, d.kelengkapan || null, carId, sid);
  return { ok: true, pesan: "Data mobil disimpan. Tekan \"Buat ulang video\" bila harga atau data di video perlu diperbarui." };
}

/** Hanya file di folder data/media yang boleh dihapus (video contoh di folder public tidak pernah dihapus). */
async function hapusFileMedia(path: string) {
  if (path.startsWith("/")) return;
  try {
    await rm(pathDisk(path), { force: true });
    if (path.endsWith(".mp4")) await rm(pathDisk(path.replace(/\.mp4$/, ".jpg")), { force: true });
  } catch { /* path tidak valid: abaikan */ }
}

/** Menghapus mobil beserta foto/video, iklan, dan file medianya. Data pembeli tetap ada, hanya tautan mobilnya dilepas. */
export async function hapusMobil(sid: number, carId: number, db: Db = getDb()): Promise<Hasil> {
  const car = mobilShowroom(sid, carId, db);
  if (!car) return { ok: false, pesan: "Mobil tidak ditemukan." };
  const berjalan = db.prepare("SELECT 1 FROM jobs WHERE jenis = 'rara' AND status = 'berjalan' AND json_extract(payload_json, '$.car_id') = ?").get(carId);
  if (berjalan) return { ok: false, pesan: "Rara sedang membuat video untuk mobil ini. Tunggu sampai selesai, lalu hapus." };
  transaksi(db, () => {
    db.prepare("DELETE FROM car_media WHERE car_id = ?").run(carId);
    db.prepare("DELETE FROM ad_assets WHERE car_id = ?").run(carId);
    db.prepare("DELETE FROM revisi_video WHERE car_id = ? AND showroom_id = ?").run(carId, sid);
    db.prepare("DELETE FROM car_waitlist WHERE car_id = ? AND showroom_id = ?").run(carId, sid);
    db.prepare("DELETE FROM credit_simulations WHERE car_id = ?").run(carId);
    db.prepare("UPDATE jobs SET status = 'gagal', error = 'Mobil dihapus' WHERE jenis = 'rara' AND status = 'antre' AND json_extract(payload_json, '$.car_id') = ?").run(carId);
    db.prepare("UPDATE leads SET car_id_diminati = NULL WHERE car_id_diminati = ? AND showroom_id = ?").run(carId, sid);
    db.prepare("UPDATE appointments SET car_id = NULL WHERE car_id = ? AND showroom_id = ?").run(carId, sid);
    db.prepare("DELETE FROM cars WHERE id = ? AND showroom_id = ?").run(carId, sid);
  });
  await rm(join(MEDIA_DIR, "unggahan", String(carId)), { recursive: true, force: true }).catch(() => undefined);
  await rm(join(MEDIA_DIR, "iklan", String(carId)), { recursive: true, force: true }).catch(() => undefined);
  return { ok: true, pesan: `${car.merek} ${car.model} ${car.tahun} dihapus beserta foto dan videonya.` };
}

export async function hapusMediaMobil(sid: number, mediaId: number, db: Db = getDb()): Promise<Hasil & { carId?: number }> {
  const media = db.prepare("SELECT m.* FROM car_media m JOIN cars c ON c.id = m.car_id WHERE m.id = ? AND c.showroom_id = ?").get(mediaId, sid) as
    { id: number; car_id: number; path: string } | undefined;
  if (!media) return { ok: false, pesan: "Foto atau video tidak ditemukan." };
  db.prepare("DELETE FROM car_media WHERE id = ?").run(mediaId);
  // File yang juga pernah dikirim ke pembeli tetap disimpan agar riwayat chat tidak rusak.
  const dipakai = db.prepare("SELECT 1 FROM messages WHERE lampiran_path = ? LIMIT 1").get(media.path);
  if (!dipakai) await hapusFileMedia(media.path);
  return { ok: true, pesan: "Foto/video dihapus.", carId: media.car_id };
}

export const JENIS_VIDEO: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov" };
export const JENIS_FOTO: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function periksaBerkas(berkas: File[], maks = 6): string | null {
  if (berkas.length > maks) return `Maksimal ${maks} berkas sekali unggah.`;
  if (berkas.filter((f) => JENIS_VIDEO[f.type]).length > 5) return "Maksimal 5 video.";
  for (const f of berkas) {
    if (f.size > BATAS_UKURAN_FILE) return `${f.name} melebihi 100 MB.`;
    if (!JENIS_VIDEO[f.type] && !JENIS_FOTO[f.type]) return `${f.name}: format harus MP4, MOV, JPG, PNG, atau WEBP.`;
  }
  return null;
}

/**
 * Menyimpan foto/video mobil ke data/media/unggahan/<id mobil> dan mencatatnya.
 * Berkas yang gagal dibaca dibatalkan seluruhnya (file yang sudah tersimpan pada unggahan ini dihapus lagi).
 */
export async function simpanMediaMobil(sid: number, carId: number, berkas: File[], label: string[], tebak: boolean, db: Db = getDb()): Promise<number> {
  const folder = join(MEDIA_DIR, "unggahan", String(carId));
  await mkdir(folder, { recursive: true });
  const { u } = db.prepare("SELECT COALESCE(MAX(urutan), -1) + 1 AS u FROM car_media WHERE car_id = ?").get(carId) as { u: number };
  const ditulis: string[] = [];
  const idBaru: number[] = [];
  try {
    for (let i = 0; i < berkas.length; i++) {
      const f = berkas[i];
      const video = !!JENIS_VIDEO[f.type];
      const ext = video ? JENIS_VIDEO[f.type] : JENIS_FOTO[f.type];
      const nama = `${u + i + 1}-${randomBytes(4).toString("hex")}.${ext}`;
      const lokasi = join(folder, nama);
      ditulis.push(lokasi);
      await writeFile(lokasi, Buffer.from(await f.arrayBuffer()));
      let durasi: number | null = null;
      if (video) {
        try {
          durasi = await durasiMedia(lokasi);
        } catch {
          throw new Error(`${f.name} tidak dapat dibaca sebagai video.`);
        }
        if (durasi > BATAS_DURASI_KLIP + 0.5) throw new Error(`${f.name} berdurasi ${Math.round(durasi)} detik. Maksimal 60 detik per klip.`);
      }
      const pilihan = label[i] as LabelKlip;
      const lbl = tebak || !LABEL_KLIP.includes(pilihan) ? tebakLabel(u + i) : pilihan;
      const hasil = db.prepare("INSERT INTO car_media(showroom_id, car_id, jenis, label, path, durasi_detik, urutan) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(sid, carId, video ? "video" : "foto", lbl, pathRelatifMedia("unggahan", String(carId), nama), durasi, u + i);
      idBaru.push(Number(hasil.lastInsertRowid));
    }
  } catch (error) {
    for (const id of idBaru) db.prepare("DELETE FROM car_media WHERE id = ?").run(id);
    for (const lokasi of ditulis) await rm(lokasi, { force: true }).catch(() => undefined);
    throw error;
  }
  return idBaru.length;
}
