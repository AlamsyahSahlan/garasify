import { z } from "zod";
import { formatRupiah, LABEL_TRANSMISI, namaMobilPendek, rupiahSingkat } from "@/lib/format";
import { hitungCicilan } from "@/lib/kredit";
import { LABEL_KLIP_TAMPIL, type LabelKlip } from "@/lib/types";
import { urutkanKlip } from "@/agents/rara-logika";

/**
 * Pengaturan video iklan Rara. Satu-satunya cara Rara, penjual, atau Copilot mengubah video:
 * semua nilai divalidasi ketat di sini, dan tidak ada argumen FFmpeg yang berasal dari teks pengguna.
 */

export const POLA_WARNA = /^#[0-9a-fA-F]{6}$/;
export const PRESET_VIDEO = ["standar", "tiktok_cepat", "mewah_emas", "fokus_kredit"] as const;
export const TRANSISI_VIDEO = ["fade", "xfade_halus", "geser_kiri", "geser_kanan"] as const;
export const GAYA_WARNA_VIDEO = ["normal", "cerah", "hangat", "elegan"] as const;
export const JENIS_TEKS_KLIP = ["otomatis", "kustom", "label_sudut", "cicilan", "kosong"] as const;

export const DURASI_TOTAL = { min: 15, maks: 60, bawaan: 32 } as const;
export const DURASI_KLIP = { min: 2, maks: 10 } as const;
export const DURASI_PENUTUP = { min: 3, maks: 6, bawaan: 4 } as const;
export const MAKS_KLIP = 12;

const warna = z.string().regex(POLA_WARNA, "Warna harus berformat #RRGGBB.");

export const klipVideoSchema = z.object({
  media_id: z.number().int().positive(),
  durasi: z.number().min(DURASI_KLIP.min).max(DURASI_KLIP.maks).nullable(),
  sembunyi: z.boolean(),
  jenis_teks: z.enum(JENIS_TEKS_KLIP),
  teks: z.string().trim().max(48).nullable(),
}).strict();

export const pengaturanVideoSchema = z.object({
  preset: z.enum(PRESET_VIDEO),
  durasi_target: z.number().int().min(DURASI_TOTAL.min).max(DURASI_TOTAL.maks),
  durasi_penutup: z.number().int().min(DURASI_PENUTUP.min).max(DURASI_PENUTUP.maks),
  transisi: z.enum(TRANSISI_VIDEO),
  gaya_warna: z.enum(GAYA_WARNA_VIDEO),
  musik: z.object({ aktif: z.boolean(), volume: z.enum(["pelan", "sedang", "mati"]) }).strict(),
  teks: z.object({
    posisi: z.enum(["atas", "tengah", "bawah"]),
    ukuran: z.enum(["sedang", "besar"]),
    warna,
    warna_kotak: warna,
    /** 0 = kotak latar pekat, 1 = tanpa kotak (tulisan berbayang). */
    transparansi_kotak: z.number().min(0).max(1),
  }).strict(),
  pembuka: z.object({ aktif: z.boolean(), teks: z.string().trim().max(48) }).strict(),
  klip: z.array(klipVideoSchema).max(MAKS_KLIP),
  penutup: z.object({
    latar: z.enum(["warna", "foto_buram"]),
    warna_latar: warna,
    warna_teks: warna,
    judul: z.string().trim().max(70),
    tampil_telepon: z.boolean(),
    tampil_bot: z.boolean(),
    tampil_alamat: z.boolean(),
  }).strict(),
  kredit: z.object({ uang_muka_persen: z.number().int().min(10).max(70), tenor_tahun: z.number().int().min(1).max(5) }).strict(),
}).strict();

export type PengaturanVideo = z.infer<typeof pengaturanVideoSchema>;
export type KlipVideo = z.infer<typeof klipVideoSchema>;
export type PresetVideo = (typeof PRESET_VIDEO)[number];

/** Gaya yang disimpan sebagai bawaan showroom (tanpa isi klip dan teks pembuka khusus mobil). */
export const gayaVideoSchema = pengaturanVideoSchema.pick({
  preset: true, durasi_target: true, durasi_penutup: true, transisi: true, gaya_warna: true, musik: true, teks: true, kredit: true, penutup: true,
}).strict();
export type GayaVideo = z.infer<typeof gayaVideoSchema>;

export const NAMA_PRESET: Record<PresetVideo, string> = {
  standar: "Standar", tiktok_cepat: "TikTok cepat", mewah_emas: "Mewah emas", fokus_kredit: "Fokus kredit",
};
export const NAMA_TRANSISI: Record<(typeof TRANSISI_VIDEO)[number], string> = {
  fade: "Memudar biasa", xfade_halus: "Memudar silang", geser_kiri: "Geser ke kiri", geser_kanan: "Geser ke kanan",
};
export const NAMA_GAYA_WARNA: Record<(typeof GAYA_WARNA_VIDEO)[number], string> = {
  normal: "Normal", cerah: "Cerah", hangat: "Hangat", elegan: "Elegan",
};
export const LABEL_SUDUT: Record<LabelKlip, string | null> = {
  depan: "Tampak Depan", samping: "Tampak Samping", belakang: "Tampak Belakang", interior: "Interior", dasbor: "Dasbor", mesin: "Mesin", lainnya: null,
};

/** Nama warna sehari-hari yang dikenali perintah revisi (nama terpanjang dicocokkan lebih dulu). */
export const WARNA_NAMA: Record<string, string> = {
  "hitam elegan": "#111312", hitam: "#111312", putih: "#FFFFFF", emas: "#E5A93C", gold: "#E5A93C", kuning: "#F2C94C",
  "hijau tua": "#1F5F4A", hijau: "#2E7D4F", "biru tua": "#1B2A4A", navy: "#1B2A4A", biru: "#1E5AA8", marun: "#6B1E2B", maroon: "#6B1E2B",
  merah: "#B3261E", "abu-abu": "#3A3D42", "abu abu": "#3A3D42", abu: "#3A3D42", silver: "#C0C4C8", perak: "#C0C4C8",
  cokelat: "#5A3E2B", coklat: "#5A3E2B", ungu: "#4B2E6B", oranye: "#E07A1F", jingga: "#E07A1F", krem: "#F3E9D2",
};

/** Perintah yang HANYA meminta menyimpan gaya (tanpa perubahan lain): diproses langsung tanpa merakit ulang video. */
export const HANYA_SIMPAN_GAYA = /^\s*(tolong\s+)?(simpan|jadikan)\s+(gaya|tampilan|pengaturan)(\s+video)?(\s+ini)?(\s+(sebagai\s+)?(gaya\s+)?bawaan(\s+showroom)?)?(\s+(untuk|buat)\s+video(\s+mobil)?\s+(berikutnya|selanjutnya|lain))?\s*[.!]?\s*$/i;

export function warnaAman(hex: string | null | undefined, cadangan = "#111312"): string {
  return hex && POLA_WARNA.test(hex) ? hex.toUpperCase() : cadangan;
}

export function pengaturanBawaan(warnaShowroom?: string | null): PengaturanVideo {
  return {
    preset: "standar",
    durasi_target: DURASI_TOTAL.bawaan,
    durasi_penutup: DURASI_PENUTUP.bawaan,
    transisi: "fade",
    gaya_warna: "normal",
    musik: { aktif: true, volume: "pelan" },
    teks: { posisi: "bawah", ukuran: "besar", warna: "#FFFFFF", warna_kotak: "#000000", transparansi_kotak: 0.45 },
    pembuka: { aktif: true, teks: "" },
    klip: [],
    penutup: {
      latar: "warna", warna_latar: warnaAman(warnaShowroom), warna_teks: "#FFFFFF", judul: "",
      tampil_telepon: true, tampil_bot: true, tampil_alamat: true,
    },
    kredit: { uang_muka_persen: 20, tenor_tahun: 5 },
  };
}

/** Paket gaya cepat: mengubah durasi, transisi, warna, teks, musik, dan penutup sekaligus. Klip dan teks khusus tetap. */
export function terapkanPreset(p: PengaturanVideo, preset: PresetVideo, warnaShowroom?: string | null): PengaturanVideo {
  const dasar = pengaturanBawaan(warnaShowroom);
  const tetap = { pembuka: p.pembuka, klip: p.klip, kredit: p.kredit };
  const judulOtomatis = (judul: string) => (!judul || JUDUL_PRESET.has(judul) ? null : judul);
  if (preset === "standar") {
    return { ...dasar, ...tetap, penutup: { ...dasar.penutup, judul: judulOtomatis(p.penutup.judul) ?? "" } };
  }
  if (preset === "tiktok_cepat") {
    return {
      ...dasar, ...tetap, preset, durasi_target: 20, durasi_penutup: 3, transisi: "geser_kiri", gaya_warna: "cerah",
      musik: { aktif: true, volume: "sedang" },
      teks: { posisi: "tengah", ukuran: "besar", warna: "#FFFFFF", warna_kotak: "#000000", transparansi_kotak: 0.55 },
      penutup: { ...dasar.penutup, judul: judulOtomatis(p.penutup.judul) ?? "" },
    };
  }
  if (preset === "mewah_emas") {
    return {
      ...dasar, ...tetap, preset, durasi_target: 35, durasi_penutup: 5, transisi: "xfade_halus", gaya_warna: "elegan",
      musik: { aktif: true, volume: "pelan" },
      teks: { posisi: "bawah", ukuran: "sedang", warna: "#E5A93C", warna_kotak: "#111312", transparansi_kotak: 0.35 },
      penutup: { ...dasar.penutup, latar: "warna", warna_latar: "#111312", warna_teks: "#E5A93C", judul: judulOtomatis(p.penutup.judul) ?? JUDUL_MEWAH },
    };
  }
  const dp = p.kredit.uang_muka_persen;
  return {
    ...dasar, ...tetap, preset, durasi_target: 32, durasi_penutup: 5, transisi: "xfade_halus", gaya_warna: "hangat",
    musik: { aktif: true, volume: "pelan" },
    teks: { posisi: "bawah", ukuran: "besar", warna: "#FFFFFF", warna_kotak: "#000000", transparansi_kotak: 0.4 },
    penutup: { ...dasar.penutup, judul: judulOtomatis(p.penutup.judul) ?? judulKredit(dp) },
  };
}

const JUDUL_MEWAH = "Unit pilihan · Siap dilihat di showroom";
export function judulKredit(dp: number) {
  return `Bisa kredit · Uang muka ${dp}%`;
}
const JUDUL_PRESET = new Set([JUDUL_MEWAH, ...[10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70].map(judulKredit)]);

/** Gaya visual yang bisa disimpan sebagai bawaan showroom. */
export function ambilGaya(p: PengaturanVideo): GayaVideo {
  const { preset, durasi_target, durasi_penutup, transisi, gaya_warna, musik, teks, kredit, penutup } = p;
  return { preset, durasi_target, durasi_penutup, transisi, gaya_warna, musik, teks, kredit, penutup };
}

/** Pengaturan awal video mobil baru: bawaan aplikasi, ditimpa gaya favorit showroom bila ada. */
export function pengaturanAwal(warnaShowroom?: string | null, gaya?: GayaVideo | null): PengaturanVideo {
  const dasar = pengaturanBawaan(warnaShowroom);
  return gaya ? { ...dasar, ...gaya, pembuka: dasar.pembuka, klip: [] } : dasar;
}

export type MediaKlip = { id: number; label: LabelKlip; urutan: number; jenis?: "foto" | "video" };

/**
 * Daftar klip lengkap sesuai urutan aktif: klip yang sudah diatur lebih dulu (urutan pengaturan),
 * lalu media baru dengan urutan bawaan Rara. Media yang sudah dihapus dibuang.
 */
export function klipEfektif(klip: KlipVideo[], media: MediaKlip[]): (KlipVideo & { label: LabelKlip; jenis: "foto" | "video" })[] {
  const ada = new Map(media.map((m) => [m.id, m]));
  const hasil: (KlipVideo & { label: LabelKlip; jenis: "foto" | "video" })[] = [];
  const sudah = new Set<number>();
  for (const k of klip) {
    const m = ada.get(k.media_id);
    if (!m || sudah.has(k.media_id)) continue;
    sudah.add(k.media_id);
    hasil.push({ ...k, label: m.label, jenis: m.jenis ?? "video" });
  }
  for (const m of urutkanKlip(media)) {
    if (sudah.has(m.id)) continue;
    hasil.push({ media_id: m.id, durasi: null, sembunyi: false, jenis_teks: "otomatis", teks: null, label: m.label, jenis: m.jenis ?? "video" });
  }
  return hasil;
}

export function hapusLabel<T extends KlipVideo>(k: T): KlipVideo {
  return { media_id: k.media_id, durasi: k.durasi, sembunyi: k.sembunyi, jenis_teks: k.jenis_teks, teks: k.teks };
}

/** Angka cicilan selalu dihitung kode (bunga flat showroom), bukan ditulis Copilot. */
export function hitungCicilanVideo(harga: number, bunga: number, kredit: PengaturanVideo["kredit"]) {
  const uangMuka = Math.round((harga * kredit.uang_muka_persen) / 100 / 1000) * 1000;
  const { cicilan } = hitungCicilan(harga, uangMuka, bunga, kredit.tenor_tahun * 12);
  return { uangMuka, cicilan, tenorBulan: kredit.tenor_tahun * 12 };
}

export function teksCicilanKlip(harga: number, bunga: number, kredit: PengaturanVideo["kredit"]): string {
  return `Cicilan ${formatRupiah(hitungCicilanVideo(harga, bunga, kredit).cicilan)}/bulan`;
}

export function teksCicilanPenutup(harga: number, bunga: number, kredit: PengaturanVideo["kredit"]): string {
  const { cicilan, tenorBulan } = hitungCicilanVideo(harga, bunga, kredit);
  return `Uang muka ${kredit.uang_muka_persen}% · Cicilan ${formatRupiah(cicilan)} x ${tenorBulan}`;
}

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;
/** Kata yang menjanjikan potongan harga tidak boleh tampil di video. */
const JANJI_POTONGAN = /\b(diskon|potongan|potong harga|discount|cashback|korting|turun harga|harga nego|bisa nego|nego(siasi)?|harga miring|banting harga|obral)\b/i;

/** Teks bersih untuk FFmpeg: tanpa emoji, tanpa karakter kontrol, satu baris. */
export function bersihkanTeksVideo(teks: string): string {
  return teks.replace(EMOJI, "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
}

/** Nominal rupiah dalam teks: "Rp 195.000.000", "Rp 195 juta", "195jt", "1,2 miliar". */
export function nominalDalamTeks(teks: string): number[] {
  const hasil: number[] = [];
  const pola = /(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|miliar|milyar|m|ribu|rb)?\b/gi;
  for (const m of teks.matchAll(pola)) {
    const adaRp = /^rp/i.test(m[0]);
    const satuan = m[2]?.toLowerCase();
    if (!adaRp && !satuan) continue;
    const angka = m[1];
    let n: number;
    if (satuan === "juta" || satuan === "jt") n = Number(angka.replace(/\./g, "").replace(",", ".")) * 1_000_000;
    else if (satuan === "miliar" || satuan === "milyar" || satuan === "m") n = Number(angka.replace(/\./g, "").replace(",", ".")) * 1_000_000_000;
    else if (satuan === "ribu" || satuan === "rb") n = Number(angka.replace(/\./g, "").replace(",", ".")) * 1_000;
    else n = Number(angka.replace(/\./g, "").replace(/,\d+$/, ""));
    if (Number.isFinite(n)) hasil.push(Math.round(n));
  }
  return hasil;
}

/** Teks video aman: tidak menjanjikan potongan harga dan tidak menyebut nominal selain harga asli mobil. */
export function teksVideoAman(teks: string, harga: number): boolean {
  if (JANJI_POTONGAN.test(teks)) return false;
  const singkat = nominalDalamTeks(rupiahSingkat(harga))[0];
  return nominalDalamTeks(teks).every((n) => n === harga || n === singkat);
}

export type KonteksBersih = { harga: number; mediaIds: number[]; sebelum: PengaturanVideo };

/**
 * Pemeriksaan terakhir sebelum pengaturan dipakai: klip hanya milik mobil ini, teks dibersihkan,
 * dan teks yang menyebut harga lain atau potongan harga dikembalikan ke nilai sebelumnya.
 */
export function bersihkanPengaturan(p: PengaturanVideo, k: KonteksBersih): { pengaturan: PengaturanVideo; peringatan: string[] } {
  const peringatan: string[] = [];
  const ids = new Set(k.mediaIds);
  const aman = (teks: string, lama: string, bagian: string) => {
    const bersih = bersihkanTeksVideo(teks);
    if (teksVideoAman(bersih, k.harga)) return bersih;
    peringatan.push(`Tulisan ${bagian} tidak dipakai karena menyebut harga lain atau potongan harga. Harga di video selalu memakai harga asli mobil.`);
    return lama;
  };
  const sudah = new Set<number>();
  const klip: KlipVideo[] = [];
  for (const c of p.klip) {
    if (!ids.has(c.media_id) || sudah.has(c.media_id)) continue;
    sudah.add(c.media_id);
    const lama = k.sebelum.klip.find((x) => x.media_id === c.media_id)?.teks ?? null;
    const teks = c.teks == null ? null : aman(c.teks, lama ?? "", "klip") || null;
    klip.push({ ...c, teks, jenis_teks: c.jenis_teks === "kustom" && !teks ? "otomatis" : c.jenis_teks });
  }
  const hasil: PengaturanVideo = {
    ...p,
    teks: { ...p.teks, warna: p.teks.warna.toUpperCase(), warna_kotak: p.teks.warna_kotak.toUpperCase() },
    pembuka: { ...p.pembuka, teks: aman(p.pembuka.teks, k.sebelum.pembuka.teks, "pembuka") },
    klip,
    penutup: {
      ...p.penutup, warna_latar: p.penutup.warna_latar.toUpperCase(), warna_teks: p.penutup.warna_teks.toUpperCase(),
      judul: aman(p.penutup.judul, k.sebelum.penutup.judul, "penutup"),
    },
  };
  return { pengaturan: pengaturanVideoSchema.parse(hasil), peringatan: [...new Set(peringatan)] };
}

/** Kalimat pembuka otomatis dari data asli mobil (tanpa mengarang): potongan kondisi, atau transmisi dan jarak tempuh. */
export function pembukaOtomatis(car: { kondisi: string | null; transmisi: string; jarak_tempuh_km: number }): string {
  const kondisi = car.kondisi?.split(/[,.;]/)[0]?.trim();
  if (kondisi && kondisi.split(/\s+/).length <= 6) return kondisi[0].toUpperCase() + kondisi.slice(1);
  return `${LABEL_TRANSMISI[car.transmisi] ?? car.transmisi} · ${car.jarak_tempuh_km.toLocaleString("id-ID")} km`;
}

/** Baris judul pembuka 3 detik pertama: kalimat pembuka + nama mobil dan harga (dihitung kode). */
export function barisPembuka(p: PengaturanVideo, car: { merek: string; model: string; tahun: number; harga: number; kondisi: string | null; transmisi: string; jarak_tempuh_km: number }) {
  if (!p.pembuka.aktif) return null;
  return { atas: p.pembuka.teks || pembukaOtomatis(car), utama: `${namaMobilPendek(car)} · ${rupiahSingkat(car.harga)}` };
}

export function namaKlipDari(media: MediaKlip[]) {
  return (id: number) => {
    const m = media.find((x) => x.id === id);
    return m ? `klip ${(LABEL_KLIP_TAMPIL[m.label] ?? m.label).toLowerCase()}` : `klip #${id}`;
  };
}

/** "#111312" → "hitam (#111312)" agar ringkasan mudah dipahami penjual. */
export function namaWarnaHex(hex: string): string {
  const nama = Object.entries(WARNA_NAMA).filter(([, h]) => h === hex.toUpperCase()).map(([n]) => n).sort((a, b) => a.length - b.length)[0];
  return nama ? `${nama} (${hex.toUpperCase()})` : hex.toUpperCase();
}

/** Ringkasan perubahan yang mudah dipahami penjual. */
export function ringkasPerubahan(a: PengaturanVideo, b: PengaturanVideo, namaKlip: (mediaId: number) => string = (id) => `klip #${id}`): string[] {
  const hasil: string[] = [];
  if (a.preset !== b.preset) hasil.push(`Gaya video: ${NAMA_PRESET[b.preset]}`);
  if (a.durasi_target !== b.durasi_target) hasil.push(`Durasi video sekitar ${b.durasi_target} detik`);
  if (a.durasi_penutup !== b.durasi_penutup) hasil.push(`Layar penutup ${b.durasi_penutup} detik`);
  if (a.transisi !== b.transisi) hasil.push(`Transisi: ${NAMA_TRANSISI[b.transisi].toLowerCase()}`);
  if (a.gaya_warna !== b.gaya_warna) hasil.push(`Gaya warna: ${NAMA_GAYA_WARNA[b.gaya_warna].toLowerCase()}`);
  if (a.musik.aktif !== b.musik.aktif || a.musik.volume !== b.musik.volume) {
    hasil.push(!b.musik.aktif || b.musik.volume === "mati" ? "Musik dimatikan" : `Musik ${b.musik.volume}`);
  }
  if (a.teks.posisi !== b.teks.posisi) hasil.push(`Tulisan di ${b.teks.posisi}`);
  if (a.teks.ukuran !== b.teks.ukuran) hasil.push(`Ukuran tulisan ${b.teks.ukuran}`);
  if (a.teks.warna !== b.teks.warna) hasil.push(`Warna tulisan klip ${namaWarnaHex(b.teks.warna)}`);
  if (a.teks.warna_kotak !== b.teks.warna_kotak || a.teks.transparansi_kotak !== b.teks.transparansi_kotak) hasil.push("Kotak latar tulisan diubah");
  if (a.pembuka.aktif !== b.pembuka.aktif) hasil.push(b.pembuka.aktif ? "Teks pembuka ditampilkan" : "Teks pembuka disembunyikan");
  if (a.pembuka.teks !== b.pembuka.teks && b.pembuka.teks) hasil.push(`Teks pembuka: "${b.pembuka.teks}"`);
  if (a.penutup.latar !== b.penutup.latar) hasil.push(b.penutup.latar === "foto_buram" ? "Latar akhir foto mobil diburamkan" : "Latar akhir warna polos");
  if (a.penutup.warna_latar !== b.penutup.warna_latar) hasil.push(`Warna latar akhir ${namaWarnaHex(b.penutup.warna_latar)}`);
  if (a.penutup.warna_teks !== b.penutup.warna_teks) hasil.push(`Warna tulisan penutup ${namaWarnaHex(b.penutup.warna_teks)}`);
  if (a.penutup.judul !== b.penutup.judul) hasil.push(b.penutup.judul ? `Kalimat penutup: "${b.penutup.judul}"` : "Kalimat penutup dihapus");
  for (const [k, nama] of [["tampil_telepon", "telepon"], ["tampil_bot", "bot Telegram"], ["tampil_alamat", "alamat"]] as const) {
    if (a.penutup[k] !== b.penutup[k]) hasil.push(`${b.penutup[k] ? "Tampilkan" : "Sembunyikan"} ${nama} di penutup`);
  }
  if (a.kredit.uang_muka_persen !== b.kredit.uang_muka_persen || a.kredit.tenor_tahun !== b.kredit.tenor_tahun) {
    hasil.push(`Simulasi kredit uang muka ${b.kredit.uang_muka_persen}%, ${b.kredit.tenor_tahun} tahun`);
  }
  const lama = new Map(a.klip.map((k, i) => [k.media_id, { ...k, i }]));
  const urutanBerubah = a.klip.length && b.klip.length && a.klip.map((k) => k.media_id).join() !== b.klip.map((k) => k.media_id).join();
  if (urutanBerubah) hasil.push("Urutan klip diubah");
  for (const k of b.klip) {
    const l = lama.get(k.media_id);
    const nama = namaKlip(k.media_id);
    if ((l?.sembunyi ?? false) !== k.sembunyi) hasil.push(`${k.sembunyi ? "Sembunyikan" : "Tampilkan"} ${nama}`);
    if ((l?.durasi ?? null) !== k.durasi && k.durasi != null) hasil.push(`${nama} ${k.durasi} detik`);
    if ((l?.teks ?? null) !== k.teks && k.jenis_teks === "kustom" && k.teks) hasil.push(`Tulisan ${nama}: "${k.teks}"`);
    else if ((l?.jenis_teks ?? "otomatis") !== k.jenis_teks && k.jenis_teks !== "kustom") {
      hasil.push(`Tulisan ${nama}: ${k.jenis_teks === "cicilan" ? "info cicilan" : k.jenis_teks === "label_sudut" ? "label sudut" : k.jenis_teks === "kosong" ? "tanpa tulisan" : "otomatis"}`);
    }
  }
  return hasil;
}

/** Bandingkan isi pengaturan (bukan urutan kunci). */
export function samaPengaturan(a: PengaturanVideo, b: PengaturanVideo): boolean {
  return JSON.stringify(pengaturanVideoSchema.parse(a)) === JSON.stringify(pengaturanVideoSchema.parse(b));
}

/** Data versi video yang disimpan di `ad_assets.pengaturan_json`. */
export const dataVersiSchema = z.object({ pengaturan: pengaturanVideoSchema, teks_layar: z.array(z.string().max(60)).max(6) });
export type DataVersi = z.infer<typeof dataVersiSchema>;

/**
 * Tulisan tiap potongan video sesuai pengaturan klip: kustom, label sudut, cicilan (dihitung kode), kosong,
 * atau otomatis (teks layar Rara, lalu label sudut; gaya fokus kredit menampilkan cicilan di potongan terakhir).
 */
export function teksSegmenVideo(segmen: { mediaId: number; label: LabelKlip }[], p: PengaturanVideo, teksLayar: string[], harga: number, bunga: number): (string | null)[] {
  const atur = new Map(p.klip.map((k) => [k.media_id, k]));
  const sudah = new Set<number>();
  return segmen.map((s, i) => {
    const pertama = !sudah.has(s.mediaId);
    sudah.add(s.mediaId);
    const k = pertama ? atur.get(s.mediaId) : undefined;
    const jenis = k?.jenis_teks ?? "otomatis";
    if (jenis === "kosong") return null;
    if (jenis === "kustom") return k?.teks || null;
    if (jenis === "label_sudut") return LABEL_SUDUT[s.label];
    if (jenis === "cicilan") return teksCicilanKlip(harga, bunga, p.kredit);
    if (p.preset === "fokus_kredit" && i === segmen.length - 1 && segmen.length > 1) return teksCicilanKlip(harga, bunga, p.kredit);
    return teksLayar[i] ?? LABEL_SUDUT[s.label] ?? null;
  });
}

export function bacaDataVersi(json: string | null | undefined): DataVersi | null {
  if (!json) return null;
  try {
    const hasil = dataVersiSchema.safeParse(JSON.parse(json));
    return hasil.success ? hasil.data : null;
  } catch {
    return null;
  }
}

export function bacaGaya(json: string | null | undefined): GayaVideo | null {
  if (!json) return null;
  try {
    const hasil = gayaVideoSchema.safeParse(JSON.parse(json));
    return hasil.success ? hasil.data : null;
  } catch {
    return null;
  }
}
