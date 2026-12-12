import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { formatRupiah, namaMobilPendek } from "@/lib/format";
import type { Car } from "@/lib/types";
import { getDb, type Db } from "@/server/db";
import { MEDIA_DIR, pathDisk, pathRelatifMedia, PUBLIC_DIR } from "@/server/media";
import { asetTerbaru, fotoUtama } from "@/server/repo";
import { ffmpeg } from "@/server/video";

/** Gambar mobil: foto pertama, atau cuplikan dari video iklan yang sudah disetujui. */
export function gambarMobil(carId: number, db: Db = getDb()): string | null {
  const foto = fotoUtama(carId, db);
  if (foto) return foto;
  for (const jenis of ["video_mendatar", "video_tegak"] as const) {
    const video = asetTerbaru(carId, jenis, db, true);
    if (!video) continue;
    const poster = video.path_atau_isi.replace(/\.mp4$/, ".jpg");
    try {
      if (existsSync(pathDisk(poster))) return poster;
    } catch { /* path tidak valid */ }
  }
  return null;
}

/** Teks di gambar sama persis dengan teks tombol pilihan mobil, supaya pembeli tidak bingung. */
export function labelMobil(car: Car): string {
  return `${namaMobilPendek(car)} · ${formatRupiah(car.harga)}`;
}

/** Sumber gambar untuk kolase: foto, atau satu frame dari klip asli (tanpa teks iklan), atau cuplikan video iklan. */
function sumberGambar(carId: number, db: Db): { path: string; video: boolean } | null {
  const foto = fotoUtama(carId, db);
  if (foto) return { path: foto, video: false };
  const klip = db.prepare(`SELECT path FROM car_media WHERE car_id = ? AND jenis = 'video'
    ORDER BY CASE label WHEN 'depan' THEN 0 ELSE 1 END, urutan, id LIMIT 1`).get(carId) as { path: string } | undefined;
  if (klip) return { path: klip.path, video: true };
  const poster = gambarMobil(carId, db);
  return poster ? { path: poster, video: false } : null;
}

/**
 * Satu gambar berisi foto setiap mobil dengan nama dan harganya.
 * Hasil disimpan per kombinasi mobil agar tidak dibuat ulang. Mengembalikan null bila gagal.
 */
export async function kolaseMobil(mobil: Car[], db: Db = getDb()): Promise<string | null> {
  if (!mobil.length) return null;
  const isi = mobil.map((m) => ({ label: labelMobil(m), sumber: sumberGambar(m.id, db) }));
  const kunci = createHash("sha1").update(JSON.stringify(isi)).digest("hex").slice(0, 16);
  const relatif = pathRelatifMedia("daftar", `${kunci}.jpg`);
  const keluaran = join(MEDIA_DIR, "daftar", `${kunci}.jpg`);
  if (existsSync(keluaran)) return relatif;

  const kolom = isi.length <= 3 ? 1 : 2;
  const [W, H, huruf] = kolom === 1 ? [1080, 608, 46] : [720, 405, 32];
  const kerja = join(MEDIA_DIR, "kerja", `daftar-${kunci}`);
  try {
    await mkdir(kerja, { recursive: true });
    await mkdir(join(MEDIA_DIR, "daftar"), { recursive: true });
    await copyFile(join(PUBLIC_DIR, "fonts", "PlusJakartaSans-Bold.ttf"), join(kerja, "font.ttf"));
    const masukan: string[] = [];
    const filter: string[] = [];
    for (let i = 0; i < isi.length; i++) {
      await writeFile(join(kerja, `t${i}.txt`), isi[i].label, "utf8");
      const sumber = isi[i].sumber;
      const file = sumber ? pathDisk(sumber.path) : null;
      if (sumber && file && existsSync(file)) masukan.push(...(sumber.video ? ["-ss", "1.5"] : []), "-i", file);
      else masukan.push("-f", "lavfi", "-i", `color=c=0x1F5F4A:s=${W}x${H}`);
      // Perkecil huruf untuk nama panjang agar tidak terpotong.
      const ukuran = Math.min(huruf, Math.floor((W - 72) / (isi[i].label.length * 0.58)));
      filter.push(`[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,` +
        `drawtext=fontfile=font.ttf:textfile=t${i}.txt:expansion=none:fontcolor=white:fontsize=${ukuran}:box=1:boxcolor=black@0.65:boxborderw=16:x=24:y=h-th-32,` +
        `pad=${W + 12}:${H + 12}:6:6:color=0xFAFAF7[v${i}]`);
    }
    let akhir = "[v0]";
    if (isi.length > 1) {
      const tata = isi.map((_, i) => `${(i % kolom) * (W + 12)}_${Math.floor(i / kolom) * (H + 12)}`).join("|");
      filter.push(`${isi.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${isi.length}:layout=${tata}:fill=0xFAFAF7[kolase]`);
      akhir = "[kolase]";
    }
    await ffmpeg([...masukan, "-filter_complex", filter.join(";"), "-map", akhir, "-frames:v", "1", "-q:v", "3", keluaran], kerja);
    return relatif;
  } catch {
    return null;
  } finally {
    await rm(kerja, { recursive: true, force: true }).catch(() => undefined);
  }
}
