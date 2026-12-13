import { copyFile, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Gerak } from "@/agents/rara-logika";
import { ffmpeg, infoVideo } from "@/server/video";

/**
 * Perakit video iklan. Aturan keamanan: semua teks ditulis ke berkas dan dibaca `textfile=` dengan `expansion=none`,
 * semua warna lolos pola #RRGGBB, semua angka dibatasi, dan pilihan gaya hanya dari daftar tetap.
 */

export type BahanRender = { file: string; jenis: "foto" | "video"; mulai: number; panjang: number; teks?: string | null; kecerahan?: number | null; gerak?: Gerak | null };

export type GayaRender = {
  transisi: "fade" | "xfade_halus" | "geser_kiri" | "geser_kanan";
  gayaWarna: "normal" | "cerah" | "hangat" | "elegan";
  teks: { posisi: "atas" | "tengah" | "bawah"; ukuran: "sedang" | "besar"; warna: string; warna_kotak: string; transparansi_kotak: number };
  /** Judul pembuka di 3 detik pertama klip pertama. */
  pembuka: { atas: string; utama: string } | null;
  penutup: { latar: "warna" | "foto_buram"; warna_latar: string; warna_teks: string; durasi: number; gambar?: string | null };
  /** 0 = tanpa musik. */
  volumeMusik: number;
};

export type PeranBaris = "judul" | "utama" | "harga" | "info" | "showroom" | "kecil";
export type BarisKartu = { teks: string; peran: PeranBaris };

export type SampulRender = { gambar: string | null; judul: string; harga: string; sub: string };

export type OpsiRender = {
  segmen: BahanRender[];
  orientasi: "tegak" | "mendatar";
  keluaran: string;
  poster?: string;
  kartu: BarisKartu[];
  namaShowroom: string;
  gaya?: Partial<GayaRender>;
  musik?: string | null;
  font: string;
  kerja: string;
  sampul?: SampulRender;
  onProgres?: (langkah: number, total: number, keterangan: string) => void;
};

const FADE = 0.2;
/** Lama tumpang tindih transisi memudar silang/geser. */
export const DURASI_TRANSISI = 0.6;

export const GAYA_BAWAAN: GayaRender = {
  transisi: "fade",
  gayaWarna: "normal",
  teks: { posisi: "bawah", ukuran: "besar", warna: "#FFFFFF", warna_kotak: "#000000", transparansi_kotak: 0.4 },
  pembuka: null,
  penutup: { latar: "warna", warna_latar: "#111312", warna_teks: "#FFFFFF", durasi: 4 },
  volumeMusik: 0.18,
};

const KOREKSI: Record<GayaRender["gayaWarna"], { c: number; b: number; s: number; tambahan: string }> = {
  normal: { c: 1.05, b: 0.02, s: 1.08, tambahan: "" },
  cerah: { c: 1.07, b: 0.05, s: 1.2, tambahan: "" },
  hangat: { c: 1.05, b: 0.03, s: 1.1, tambahan: ",colorbalance=rs=0.06:gs=0.02:bs=-0.06:rm=0.04:bm=-0.04" },
  elegan: { c: 1.12, b: -0.01, s: 0.86, tambahan: ",vignette=PI/5" },
};

/** Koreksi warna sesuai gaya; klip gelap sedikit dicerahkan. */
export function koreksiWarna(kecerahan?: number | null, gaya: GayaRender["gayaWarna"] = "normal"): string {
  const gamma = kecerahan == null ? 1.08 : kecerahan < 55 ? 1.4 : kecerahan < 80 ? 1.25 : kecerahan < 110 ? 1.12 : 1.04;
  const k = KOREKSI[gaya] ?? KOREKSI.normal;
  return `eq=contrast=${k.c}:brightness=${k.b}:saturation=${k.s}:gamma=${gamma}${k.tambahan},format=yuv420p`;
}

function ukuran(orientasi: OpsiRender["orientasi"]) {
  return orientasi === "tegak"
    ? { W: 1080, H: 1920, besar: 66, kecil: 34, pad: 48, kotak: 26, maxrate: "4M", bufsize: "8M", yBawah: "h*0.70", yAtas: "h*0.11" }
    : { W: 1920, H: 1080, besar: 58, kecil: 30, pad: 44, kotak: 22, maxrate: "5M", bufsize: "10M", yBawah: "h*0.74", yAtas: "h*0.10" };
}

/** Warna aman untuk FFmpeg (0xRRGGBB); nilai tidak valid diganti cadangan. */
export function warnaFfmpeg(hex: string | null | undefined, cadangan = "#111312") {
  const aman = hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : cadangan;
  return `0x${aman.slice(1).toUpperCase()}`;
}

/** Ukuran huruf yang muat dalam lebar layar (perkiraan lebar huruf tebal 0,58 em). */
export function ukuranMuat(teks: string, dasar: number, lebar: number): number {
  const panjang = Math.max(1, [...teks].length);
  return Math.max(18, Math.min(dasar, Math.floor(lebar / (panjang * 0.58))));
}

const angka = (n: number, min: number, maks: number) => Math.min(maks, Math.max(min, Number.isFinite(n) ? n : min));

/** Durasi berkas hasil enkode (bisa sedikit lebih pendek dari rencana bila klip asli lebih pendek). */
async function durasiNyata(file: string, rencana: number): Promise<number> {
  try {
    const d = (await infoVideo(file)).durasi;
    return d > 0.5 ? Math.min(d, rencana + 0.5) : rencana;
  } catch {
    return rencana;
  }
}

const ENKODE = (maxrate: string, bufsize: string) => ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-maxrate", maxrate, "-bufsize", bufsize, "-pix_fmt", "yuv420p", "-r", "30"];

/**
 * Masukan dan filter awal untuk satu potongan. Foto diberi gerakan kamera pelan
 * (mendekat, menjauh, atau bergeser) agar video dari foto tidak terlihat diam.
 */
export function masukanPotongan(s: BahanRender, W: number, H: number): { masukan: string[]; filter: string } {
  const p = Math.max(1, s.panjang);
  const tetap = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=30`;
  if (s.jenis === "video") return { masukan: ["-ss", s.mulai.toFixed(2), "-t", p.toFixed(2), "-i", s.file], filter: tetap };
  const ulang = ["-loop", "1", "-framerate", "30", "-t", p.toFixed(2), "-i", s.file];
  const frame = Math.round(p * 30);
  const maju = `min(t/${p.toFixed(2)},1)`;
  const zoom = s.gerak === "zoom_masuk" ? `1+0.12*on/${frame}` : `1.12-0.12*on/${frame}`;
  const geserX = s.gerak === "geser_kanan" ? `(iw-ow)*${maju}` : `(iw-ow)*(1-${maju})`;
  const zoomAktif = s.gerak === "zoom_masuk" || s.gerak === "zoom_keluar";
  const geserAktif = s.gerak === "geser_kanan" || s.gerak === "geser_kiri";

  if (H > W) {
    // Video tegak dari foto mendatar: foto utuh di tengah (3:2), latar foto yang sama diburamkan.
    const FH = Math.round((W * 2) / 3 / 2) * 2;
    const depan = zoomAktif
      ? `scale=${W * 2}:${FH * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${FH * 2},zoompan=z='${zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${FH}:fps=30`
      : geserAktif
        ? `scale=${Math.round(W * 1.15)}:${Math.round(FH * 1.15)}:force_original_aspect_ratio=increase,crop=w=${W}:h=${FH}:x='${geserX}':y='(ih-oh)/2'`
        : `scale=${W}:${FH}:force_original_aspect_ratio=increase,crop=${W}:${FH}`;
    return {
      masukan: ulang,
      filter: `split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=40:2,eq=brightness=-0.12[bg];` +
        `[b]${depan}[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=30`,
    };
  }
  if (zoomAktif) {
    return {
      masukan: ["-i", s.file],
      filter: `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},` +
        `zoompan=z='${zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frame}:s=${W}x${H}:fps=30,setsar=1`,
    };
  }
  if (geserAktif) {
    return {
      masukan: ulang,
      filter: `scale=${Math.round(W * 1.15)}:${Math.round(H * 1.15)}:force_original_aspect_ratio=increase,crop=w=${W}:h=${H}:x='${geserX}':y='(ih-oh)/2',setsar=1,fps=30`,
    };
  }
  return { masukan: ulang, filter: tetap };
}

/** Transisi FFmpeg xfade dari pilihan tetap (bukan dari teks pengguna). */
export function namaXfade(transisi: GayaRender["transisi"]): string | null {
  return transisi === "xfade_halus" ? "fade" : transisi === "geser_kiri" ? "slideleft" : transisi === "geser_kanan" ? "slideright" : null;
}

/**
 * Filter penggabungan dengan transisi tumpang tindih; mengembalikan filter dan durasi akhir.
 * `durasi` adalah durasi nyata tiap berkas (diukur setelah dienkode) agar transisi tidak melewati akhir klip.
 */
export function filterXfade(durasi: number[], transisi: string, d = DURASI_TRANSISI): { filter: string; label: string; durasi: number } {
  const bagian = durasi.map((_, i) => `[${i}:v]settb=AVTB,fps=30,format=yuv420p[v${i}]`);
  let akhir = "v0";
  let panjang = durasi[0];
  for (let k = 1; k < durasi.length; k++) {
    const keluar = `x${k}`;
    const offset = Math.max(0.1, panjang - d - 0.05);
    bagian.push(`[${akhir}][v${k}]xfade=transition=${transisi}:duration=${d}:offset=${offset.toFixed(3)}[${keluar}]`);
    panjang = offset + durasi[k];
    akhir = keluar;
  }
  return { filter: bagian.join(";"), label: akhir, durasi: Math.round(panjang * 100) / 100 };
}

type Ukuran = ReturnType<typeof ukuran>;

/** Gaya kotak latar tulisan: `transparansi_kotak` 0 = pekat, 1 = tanpa kotak. */
function gayaKotak(t: GayaRender["teks"], u: Ukuran) {
  const pekat = Math.round((1 - angka(t.transparansi_kotak, 0, 1)) * 100) / 100;
  return pekat < 0.03
    ? "shadowcolor=black@0.6:shadowx=3:shadowy=3"
    : `box=1:boxcolor=${warnaFfmpeg(t.warna_kotak, "#000000")}@${pekat}:boxborderw=${u.kotak}`;
}

function yTeks(t: GayaRender["teks"], u: Ukuran) {
  return t.posisi === "atas" ? u.yAtas : t.posisi === "tengah" ? "(h-th)/2" : u.yBawah;
}

/** Merender video iklan: potongan berurutan, teks per klip, judul pembuka, transisi, kartu penutup, musik, dan sampul. */
export async function renderIklan(o: OpsiRender): Promise<{ durasi: number; ukuranByte: number }> {
  try {
    return await rakitIklan(o);
  } finally {
    // Folder kerja selalu dibersihkan, juga bila FFmpeg gagal di tengah jalan.
    await rm(o.kerja, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function rakitIklan(o: OpsiRender): Promise<{ durasi: number; ukuranByte: number }> {
  const u = ukuran(o.orientasi);
  const gaya: GayaRender = {
    ...GAYA_BAWAAN, ...o.gaya,
    teks: { ...GAYA_BAWAAN.teks, ...o.gaya?.teks },
    penutup: { ...GAYA_BAWAAN.penutup, ...o.gaya?.penutup },
  };
  const xfade = o.segmen.length >= 2 ? namaXfade(gaya.transisi) : null;
  const durasiKartu = angka(gaya.penutup.durasi, 3, 6);
  await rm(o.kerja, { recursive: true, force: true });
  await mkdir(o.kerja, { recursive: true });
  await copyFile(o.font, join(o.kerja, "font.ttf"));
  await writeFile(join(o.kerja, "nama.txt"), o.namaShowroom, "utf8");
  const total = o.segmen.length + 4;
  const berkas: string[] = [];
  const durasiBerkas: number[] = [];
  const label = `drawtext=fontfile=font.ttf:textfile=nama.txt:expansion=none:fontcolor=white@0.92:fontsize=${u.kecil}:` +
    `x=w-tw-${u.pad}:y=${u.pad}:shadowcolor=black@0.55:shadowx=2:shadowy=2`;
  const lebarTeks = u.W - 2 * (u.pad + u.kotak);
  const warnaTeks = warnaFfmpeg(gaya.teks.warna, "#FFFFFF");
  const kotak = gayaKotak(gaya.teks, u);
  const besarTeks = gaya.teks.ukuran === "besar" ? u.besar : Math.round(u.besar * 0.78);

  for (let i = 0; i < o.segmen.length; i++) {
    const s = o.segmen[i];
    o.onProgres?.(i + 1, total, `Memotong klip ${i + 1} dari ${o.segmen.length}`);
    const p = Math.max(1, s.panjang);
    const awal = masukanPotongan(s, u.W, u.H);
    const filter = [awal.filter, koreksiWarna(s.kecerahan, gaya.gayaWarna)];
    if (!xfade) filter.push(`fade=t=in:st=0:d=${FADE}`, `fade=t=out:st=${(p - FADE).toFixed(2)}:d=${FADE}`);
    else if (i === 0) filter.push("fade=t=in:st=0:d=0.3");
    filter.push(label);
    let mulaiTeks = 0.3;
    if (i === 0 && gaya.pembuka) {
      // Judul pembuka 3 detik pertama: kalimat pembuka (dari data asli) + nama mobil dan harga (dihitung kode).
      await writeFile(join(o.kerja, "p1.txt"), gaya.pembuka.atas, "utf8");
      await writeFile(join(o.kerja, "p2.txt"), gaya.pembuka.utama, "utf8");
      const f1 = ukuranMuat(gaya.pembuka.atas, Math.round(u.kecil * 1.3), lebarTeks);
      const f2 = ukuranMuat(gaya.pembuka.utama, Math.round(u.besar * 1.05), lebarTeks);
      const y1 = o.orientasi === "tegak" ? Math.round(u.H * 0.16) : Math.round(u.H * 0.14);
      const y2 = y1 + f1 + Math.round(u.kotak * 2.4);
      const selesai = Math.min(3, p - 0.2).toFixed(2);
      filter.push(
        `drawtext=fontfile=font.ttf:textfile=p1.txt:expansion=none:fontcolor=${warnaTeks}:fontsize=${f1}:${kotak}:x=(w-tw)/2:y=${y1}:enable='between(t,0.2,${selesai})'`,
        `drawtext=fontfile=font.ttf:textfile=p2.txt:expansion=none:fontcolor=${warnaTeks}:fontsize=${f2}:${kotak}:x=(w-tw)/2:y=${y2}:enable='between(t,0.2,${selesai})'`,
      );
      mulaiTeks = 3.3;
    }
    if (s.teks && p - 0.3 - mulaiTeks >= 1.2) {
      await writeFile(join(o.kerja, `t${i}.txt`), s.teks, "utf8");
      filter.push(`drawtext=fontfile=font.ttf:textfile=t${i}.txt:expansion=none:fontcolor=${warnaTeks}:fontsize=${ukuranMuat(s.teks, besarTeks, lebarTeks)}:` +
        `${kotak}:x=(w-tw)/2:y=${yTeks(gaya.teks, u)}:enable='between(t,${mulaiTeks.toFixed(2)},${(p - 0.3).toFixed(2)})'`);
    }
    const keluar = `seg${i}.mp4`;
    await ffmpeg([...awal.masukan, "-vf", filter.join(","), "-t", p.toFixed(2), ...ENKODE(u.maxrate, u.bufsize), keluar], o.kerja);
    berkas.push(keluar);
    durasiBerkas.push(await durasiNyata(join(o.kerja, keluar), p));
  }

  o.onProgres?.(o.segmen.length + 1, total, "Membuat kartu penutup");
  await buatKartu(o, u, gaya, durasiKartu, !xfade);
  berkas.push("kartu.mp4");
  durasiBerkas.push(await durasiNyata(join(o.kerja, "kartu.mp4"), durasiKartu));

  o.onProgres?.(o.segmen.length + 2, total, xfade ? "Menyambung klip dengan transisi" : "Menggabungkan potongan");
  let durasi: number;
  if (xfade) {
    const gabung = filterXfade(durasiBerkas, xfade);
    await ffmpeg([...berkas.flatMap((f) => ["-i", f]), "-filter_complex", gabung.filter, "-map", `[${gabung.label}]`, ...ENKODE(u.maxrate, u.bufsize), "gabung.mp4"], o.kerja);
    durasi = gabung.durasi;
  } else {
    await writeFile(join(o.kerja, "daftar.txt"), berkas.map((f) => `file '${f}'`).join("\n"), "utf8");
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", "daftar.txt", "-c", "copy", "gabung.mp4"], o.kerja);
    durasi = Math.round(durasiBerkas.reduce((a, d) => a + d, 0) * 100) / 100;
  }

  o.onProgres?.(o.segmen.length + 3, total, gaya.volumeMusik > 0 ? "Menambahkan musik" : "Menyimpan video");
  const volume = angka(gaya.volumeMusik, 0, 0.6);
  if (volume > 0 && o.musik && existsSync(o.musik)) {
    const akhirFade = Math.max(0, durasi - 1).toFixed(2);
    await ffmpeg(["-i", "gabung.mp4", "-stream_loop", "-1", "-i", o.musik, "-filter_complex",
      `[1:a]volume=${volume},afade=t=in:st=0:d=1,afade=t=out:st=${akhirFade}:d=1[a]`, "-map", "0:v", "-map", "[a]",
      "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-t", durasi.toFixed(2), "-movflags", "+faststart", o.keluaran], o.kerja);
  } else {
    await ffmpeg(["-i", "gabung.mp4", "-c", "copy", "-movflags", "+faststart", o.keluaran], o.kerja);
  }

  o.onProgres?.(o.segmen.length + 4, total, "Membuat gambar sampul");
  if (o.poster) {
    try {
      await buatSampul(o, u);
    } catch {
      // Sampul berjudul gagal: tetap sediakan cuplikan biasa.
      await ffmpeg(["-ss", "1.2", "-i", o.keluaran, "-frames:v", "1", "-q:v", "4", o.poster], o.kerja);
    }
  }
  const info = await infoVideo(o.keluaran);
  const ukuranByte = (await stat(o.keluaran)).size;
  return { durasi: info.durasi || durasi, ukuranByte };
}

/** Ukuran huruf tiap peran baris di kartu penutup. */
function ukuranPeran(peran: PeranBaris, u: Ukuran): number {
  switch (peran) {
    case "utama": return Math.round(u.besar * 1.15);
    case "harga": return u.besar;
    case "judul": return Math.round(u.kecil * 1.35);
    case "showroom": return Math.round(u.kecil * 1.3);
    case "info": return Math.round(u.kecil * 1.2);
    default: return Math.round(u.kecil * 1.1);
  }
}

async function buatKartu(o: OpsiRender, u: Ukuran, gaya: GayaRender, durasi: number, fadeMasuk: boolean) {
  const baris = o.kartu.filter((b) => b.teks.trim());
  const lebar = u.W - 2 * u.pad;
  const ukuranBaris = baris.map((b) => ukuranMuat(b.teks, ukuranPeran(b.peran, u), lebar));
  const jarak = Math.round(u.besar * 0.5);
  const tinggiTotal = ukuranBaris.reduce((a, b) => a + b, 0) + jarak * Math.max(0, baris.length - 1);
  let y = Math.round((u.H - tinggiTotal) / 2);
  const warna = warnaFfmpeg(gaya.penutup.warna_teks, "#FFFFFF");
  const bayangan = gaya.penutup.latar === "foto_buram" ? ":shadowcolor=black@0.55:shadowx=2:shadowy=2" : "";
  const filter: string[] = [];
  for (let i = 0; i < baris.length; i++) {
    await writeFile(join(o.kerja, `k${i}.txt`), baris[i].teks, "utf8");
    filter.push(`drawtext=fontfile=font.ttf:textfile=k${i}.txt:expansion=none:fontcolor=${warna}:fontsize=${ukuranBaris[i]}:x=(w-tw)/2:y=${y}${bayangan}`);
    y += ukuranBaris[i] + jarak;
  }
  if (fadeMasuk) filter.push(`fade=t=in:st=0:d=${FADE}`);
  filter.push("format=yuv420p");
  const d = durasi.toFixed(2);
  let masukan: string[];
  let latar = "";
  if (gaya.penutup.latar === "foto_buram") {
    // Foto mobil terbaik diburamkan halus dan digelapkan tipis agar tulisan terbaca; tanpa foto, pakai cuplikan klip pertama.
    let gambar = gaya.penutup.gambar && existsSync(gaya.penutup.gambar) ? gaya.penutup.gambar : null;
    if (!gambar && existsSync(join(o.kerja, "seg0.mp4"))) {
      await ffmpeg(["-ss", "1", "-i", "seg0.mp4", "-frames:v", "1", "-q:v", "3", "latar.jpg"], o.kerja);
      gambar = join(o.kerja, "latar.jpg");
    }
    if (gambar) {
      masukan = ["-loop", "1", "-framerate", "30", "-t", d, "-i", gambar];
      latar = `scale=${u.W}:${u.H}:force_original_aspect_ratio=increase,crop=${u.W}:${u.H},boxblur=26:3,eq=brightness=-0.2:saturation=0.85,` +
        `drawbox=x=0:y=0:w=iw:h=ih:color=black@0.25:t=fill,setsar=1,fps=30,`;
    } else {
      masukan = ["-f", "lavfi", "-i", `color=c=${warnaFfmpeg(gaya.penutup.warna_latar)}:s=${u.W}x${u.H}:r=30:d=${d}`];
    }
  } else {
    masukan = ["-f", "lavfi", "-i", `color=c=${warnaFfmpeg(gaya.penutup.warna_latar)}:s=${u.W}x${u.H}:r=30:d=${d}`];
  }
  await ffmpeg([...masukan, "-vf", `${latar}${filter.join(",")}`, "-t", d, ...ENKODE(u.maxrate, u.bufsize), "kartu.mp4"], o.kerja);
}

/** Gambar sampul (Reels/TikTok/Facebook): foto terbaik mobil + judul besar nama mobil dan harga. */
async function buatSampul(o: OpsiRender, u: Ukuran) {
  if (!o.poster) return;
  const s = o.sampul;
  let gambar = s?.gambar && existsSync(s.gambar) ? s.gambar : null;
  if (!gambar) {
    await ffmpeg(["-ss", "1.2", "-i", o.keluaran, "-frames:v", "1", "-q:v", "2", "bingkai.jpg"], o.kerja);
    gambar = join(o.kerja, "bingkai.jpg");
  }
  if (!s) {
    await copyFile(gambar, o.poster);
    return;
  }
  await writeFile(join(o.kerja, "s1.txt"), s.judul, "utf8");
  await writeFile(join(o.kerja, "s2.txt"), s.harga, "utf8");
  await writeFile(join(o.kerja, "s3.txt"), s.sub, "utf8");
  const lebar = u.W - 2 * u.pad;
  const f1 = ukuranMuat(s.judul, Math.round(u.besar * 1.25), lebar);
  const f2 = ukuranMuat(s.harga, Math.round(u.besar * 1.1), lebar);
  const f3 = ukuranMuat(s.sub, Math.round(u.kecil * 1.2), lebar);
  const tegak = u.H > u.W;
  const atasKotak = Math.round(u.H * (tegak ? 0.64 : 0.58));
  const y1 = atasKotak + Math.round(u.pad * 1.1);
  const y2 = y1 + f1 + Math.round(u.pad * 0.6);
  const y3 = y2 + f2 + Math.round(u.pad * 0.6);
  const dasar = tegak
    ? `split[a][b];[a]scale=${u.W}:${u.H}:force_original_aspect_ratio=increase,crop=${u.W}:${u.H},boxblur=30:3,eq=brightness=-0.25[bg];` +
      `[b]scale=${u.W}:${Math.round(u.H * 0.6)}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(${atasKotak}-h)/2+${Math.round(u.pad / 2)},`
    : `scale=${u.W}:${u.H}:force_original_aspect_ratio=increase,crop=${u.W}:${u.H},`;
  const teks = [
    `drawbox=x=0:y=${atasKotak}:w=iw:h=ih-${atasKotak}:color=black@0.62:t=fill`,
    `drawbox=x=${u.pad}:y=${atasKotak}:w=${Math.round(u.W * 0.18)}:h=6:color=0xE5A93C:t=fill`,
    `drawtext=fontfile=font.ttf:textfile=s1.txt:expansion=none:fontcolor=white:fontsize=${f1}:x=${u.pad}:y=${y1}`,
    `drawtext=fontfile=font.ttf:textfile=s2.txt:expansion=none:fontcolor=0xE5A93C:fontsize=${f2}:x=${u.pad}:y=${y2}`,
    `drawtext=fontfile=font.ttf:textfile=s3.txt:expansion=none:fontcolor=white@0.85:fontsize=${f3}:x=${u.pad}:y=${y3}`,
    "format=yuvj420p",
  ];
  await ffmpeg(["-i", gambar, "-vf", `${dasar}${teks.join(",")}`, "-frames:v", "1", "-q:v", "3", o.poster], o.kerja);
}
