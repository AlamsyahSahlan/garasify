import { copyFile, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ffmpeg, infoVideo } from "@/server/video";

export type BahanRender = { file: string; jenis: "foto" | "video"; mulai: number; panjang: number; teks?: string | null; kecerahan?: number | null };

export type KartuPenutup = { nama: string; harga: string; telepon: string; bot?: string | null; alamat: string };

export type OpsiRender = {
  segmen: BahanRender[];
  orientasi: "tegak" | "mendatar";
  keluaran: string;
  poster?: string;
  kartu: KartuPenutup;
  namaShowroom: string;
  warna: string;
  musik?: string | null;
  font: string;
  kerja: string;
  onProgres?: (langkah: number, total: number, keterangan: string) => void;
};

const FADE = 0.2;

/** Koreksi warna ringan; klip gelap sedikit dicerahkan. */
export function koreksiWarna(kecerahan?: number | null): string {
  const gamma = kecerahan == null ? 1.08 : kecerahan < 55 ? 1.4 : kecerahan < 80 ? 1.25 : kecerahan < 110 ? 1.12 : 1.04;
  return `eq=contrast=1.05:brightness=0.02:saturation=1.08:gamma=${gamma},format=yuv420p`;
}

function ukuran(orientasi: OpsiRender["orientasi"]) {
  return orientasi === "tegak"
    ? { W: 1080, H: 1920, besar: 66, kecil: 34, pad: 48, kotak: 26, maxrate: "4M", bufsize: "8M", yTeks: "h*0.70" }
    : { W: 1920, H: 1080, besar: 58, kecil: 30, pad: 44, kotak: 22, maxrate: "5M", bufsize: "10M", yTeks: "h*0.74" };
}

function warnaFfmpeg(hex: string) {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? `0x${hex.slice(1)}` : "0x1F5F4A";
}

const ENKODE = (maxrate: string, bufsize: string) => ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-maxrate", maxrate, "-bufsize", bufsize, "-pix_fmt", "yuv420p", "-r", "30"];

/** Merender video iklan: potongan berurutan, teks sepertiga bawah, nama showroom pojok kanan atas, kartu penutup, musik pelan. */
export async function renderIklan(o: OpsiRender): Promise<{ durasi: number; ukuranByte: number }> {
  const u = ukuran(o.orientasi);
  await rm(o.kerja, { recursive: true, force: true });
  await mkdir(o.kerja, { recursive: true });
  await copyFile(o.font, join(o.kerja, "font.ttf"));
  await writeFile(join(o.kerja, "nama.txt"), o.namaShowroom, "utf8");
  const total = o.segmen.length + 3;
  const daftar: string[] = [];
  const skala = `scale=${u.W}:${u.H}:force_original_aspect_ratio=increase,crop=${u.W}:${u.H},setsar=1,fps=30`;
  const label = `drawtext=fontfile=font.ttf:textfile=nama.txt:expansion=none:fontcolor=white@0.92:fontsize=${u.kecil}:` +
    `x=w-tw-${u.pad}:y=${u.pad}:shadowcolor=black@0.55:shadowx=2:shadowy=2`;

  for (let i = 0; i < o.segmen.length; i++) {
    const s = o.segmen[i];
    o.onProgres?.(i + 1, total, `Memotong klip ${i + 1} dari ${o.segmen.length}`);
    const p = Math.max(1, s.panjang);
    const filter = [skala, koreksiWarna(s.kecerahan), `fade=t=in:st=0:d=${FADE}`, `fade=t=out:st=${(p - FADE).toFixed(2)}:d=${FADE}`, label];
    if (s.teks) {
      await writeFile(join(o.kerja, `t${i}.txt`), s.teks, "utf8");
      const akhir = Math.min(p - 0.3, 2.9).toFixed(2);
      filter.push(`drawtext=fontfile=font.ttf:textfile=t${i}.txt:expansion=none:fontcolor=white:fontsize=${u.besar}:` +
        `box=1:boxcolor=black@0.6:boxborderw=${u.kotak}:x=(w-tw)/2:y=${u.yTeks}:enable='between(t,0.3,${akhir})'`);
    }
    const masukan = s.jenis === "foto"
      ? ["-loop", "1", "-framerate", "30", "-t", p.toFixed(2), "-i", s.file]
      : ["-ss", s.mulai.toFixed(2), "-t", p.toFixed(2), "-i", s.file];
    const keluar = `seg${i}.mp4`;
    await ffmpeg([...masukan, "-vf", filter.join(","), "-t", p.toFixed(2), ...ENKODE(u.maxrate, u.bufsize), keluar], o.kerja);
    daftar.push(`file '${keluar}'`);
  }

  o.onProgres?.(o.segmen.length + 1, total, "Membuat kartu penutup");
  const baris = [o.kartu.nama, o.kartu.harga, o.kartu.telepon, o.kartu.bot ? `Telegram ${o.kartu.bot}` : null, o.kartu.alamat].filter(Boolean) as string[];
  const ukuranBaris = baris.map((_, i) => (i === 0 ? Math.round(u.besar * 1.25) : i === 1 ? u.besar : Math.round(u.kecil * 1.2)));
  const jarak = Math.round(u.besar * 0.55);
  const tinggiTotal = ukuranBaris.reduce((a, b) => a + b, 0) + jarak * (baris.length - 1);
  let y = Math.round((u.H - tinggiTotal) / 2);
  const kartuFilter: string[] = [];
  for (let i = 0; i < baris.length; i++) {
    await writeFile(join(o.kerja, `k${i}.txt`), baris[i], "utf8");
    kartuFilter.push(`drawtext=fontfile=font.ttf:textfile=k${i}.txt:expansion=none:fontcolor=white:fontsize=${ukuranBaris[i]}:x=(w-tw)/2:y=${y}`);
    y += ukuranBaris[i] + jarak;
  }
  kartuFilter.push(`fade=t=in:st=0:d=${FADE}`, "format=yuv420p");
  await ffmpeg(["-f", "lavfi", "-i", `color=c=${warnaFfmpeg(o.warna)}:s=${u.W}x${u.H}:r=30:d=3`, "-vf", kartuFilter.join(","), "-t", "3",
    ...ENKODE(u.maxrate, u.bufsize), "kartu.mp4"], o.kerja);
  daftar.push("file 'kartu.mp4'");
  await writeFile(join(o.kerja, "daftar.txt"), daftar.join("\n"), "utf8");

  o.onProgres?.(o.segmen.length + 2, total, "Menggabungkan potongan");
  await ffmpeg(["-f", "concat", "-safe", "0", "-i", "daftar.txt", "-c", "copy", "gabung.mp4"], o.kerja);
  const durasi = Math.round(o.segmen.reduce((a, s) => a + Math.max(1, s.panjang), 0) * 100) / 100 + 3;

  o.onProgres?.(o.segmen.length + 3, total, "Menambahkan musik");
  if (o.musik && existsSync(o.musik)) {
    const akhirFade = Math.max(0, durasi - 1).toFixed(2);
    await ffmpeg(["-i", "gabung.mp4", "-stream_loop", "-1", "-i", o.musik, "-filter_complex",
      `[1:a]volume=0.28,afade=t=in:st=0:d=1,afade=t=out:st=${akhirFade}:d=1[a]`, "-map", "0:v", "-map", "[a]",
      "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-t", durasi.toFixed(2), "-movflags", "+faststart", o.keluaran], o.kerja);
  } else {
    await ffmpeg(["-i", "gabung.mp4", "-c", "copy", "-movflags", "+faststart", o.keluaran], o.kerja);
  }
  if (o.poster) await ffmpeg(["-ss", "1.2", "-i", o.keluaran, "-frames:v", "1", "-q:v", "4", o.poster], o.kerja);
  const info = await infoVideo(o.keluaran);
  const ukuranByte = (await stat(o.keluaran)).size;
  await rm(o.kerja, { recursive: true, force: true }).catch(() => undefined);
  return { durasi: info.durasi || durasi, ukuranByte };
}
