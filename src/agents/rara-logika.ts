import type { LabelKlip } from "@/lib/types";

export const URUTAN_LABEL: LabelKlip[] = ["depan", "samping", "belakang", "interior", "dasbor", "mesin", "lainnya"];
/** Urutan label untuk "Tebak otomatis" (tanpa belakang, sesuai urutan unggah yang disarankan). */
const URUTAN_TEBAK: LabelKlip[] = ["depan", "samping", "interior", "dasbor", "mesin", "lainnya"];

export const BATAS_DURASI_KLIP = 60;
export const BATAS_UKURAN_FILE = 100 * 1024 * 1024;
export const DURASI_KARTU = 3;
export const TARGET_ISI = 21; // detik potongan; + kartu penutup 3 detik = 24 detik
export const MIN_POTONGAN = 3;
export const MAX_POTONGAN = 5;

/** "Tebak otomatis": label mengikuti urutan unggah. */
export function tebakLabel(indeks: number): LabelKlip {
  return URUTAN_TEBAK[Math.min(indeks, URUTAN_TEBAK.length - 1)];
}

export function urutkanKlip<T extends { label: LabelKlip; urutan: number }>(klip: T[]): T[] {
  return [...klip].sort((a, b) => URUTAN_LABEL.indexOf(a.label) - URUTAN_LABEL.indexOf(b.label) || a.urutan - b.urutan);
}

export type Sampel = { t: number; kecerahan: number; adegan: number };

/**
 * Memilih potongan paling terang dan stabil: hindari detik awal/akhir,
 * skor = rata-rata kecerahan dikurangi penalti pergantian adegan/goyangan.
 */
export function pilihPotongan(sampel: Sampel[], durasi: number, panjang: number, hindari: { mulai: number; selesai: number }[] = []) {
  const p = Math.min(panjang, Math.max(0.5, durasi - 0.2));
  const margin = Math.min(1, Math.max(0, (durasi - p) / 2), Math.max(0.5, durasi * 0.1));
  const awal = margin;
  const akhir = durasi - margin - p;
  if (akhir <= awal) {
    const mulai = Math.max(0, (durasi - p) / 2);
    return { mulai: bulat(mulai), panjang: bulat(p), skor: 0 };
  }
  let terbaik = { mulai: awal, panjang: p, skor: -Infinity };
  for (let mulai = awal; mulai <= akhir + 1e-9; mulai += 0.5) {
    const selesai = mulai + p;
    if (hindari.some((h) => mulai < h.selesai && selesai > h.mulai)) continue;
    const jendela = sampel.filter((s) => s.t >= mulai && s.t < selesai);
    if (!jendela.length) continue;
    const terang = jendela.reduce((a, s) => a + Math.min(s.kecerahan, 110), 0) / jendela.length;
    const rata = jendela.reduce((a, s) => a + s.kecerahan, 0) / jendela.length;
    // Kilatan/lampu sorot membuat kecerahan melonjak: stabilitas lebih penting daripada sekadar paling terang.
    const simpangan = Math.sqrt(jendela.reduce((a, s) => a + (s.kecerahan - rata) ** 2, 0) / jendela.length);
    const adeganMaks = Math.max(...jendela.map((s) => s.adegan));
    const goyang = jendela.reduce((a, s) => a + s.adegan, 0) / jendela.length;
    const skor = terang - simpangan * 2.5 - (adeganMaks > 0.3 ? 120 : 0) - goyang * 150;
    if (skor > terbaik.skor) terbaik = { mulai, panjang: p, skor };
  }
  if (terbaik.skor === -Infinity) terbaik = { mulai: awal, panjang: p, skor: 0 };
  return { mulai: bulat(terbaik.mulai), panjang: bulat(terbaik.panjang), skor: terbaik.skor };
}

function bulat(n: number) {
  return Math.round(n * 100) / 100;
}

export type BahanKlip = { id: number; jenis: "foto" | "video"; label: LabelKlip; urutan: number; durasi: number; sampel?: Sampel[] };
/** Gerakan kamera pelan untuk foto, supaya video dari foto tidak terlihat diam. */
export type Gerak = "zoom_masuk" | "geser_kanan" | "zoom_keluar" | "geser_kiri";
export const URUTAN_GERAK: Gerak[] = ["zoom_masuk", "geser_kanan", "zoom_keluar", "geser_kiri"];
export type Segmen = { mediaId: number; jenis: "foto" | "video"; label: LabelKlip; mulai: number; panjang: number; gerak?: Gerak };

/** Isi video minimal (tanpa kartu penutup) agar total video sekitar 20 detik. */
const ISI_MINIMAL = 17;

/** Merencanakan potongan berurutan depan→samping→interior→dasbor→mesin dengan total isi sekitar 21 detik. */
export function rencanakanSegmen(bahan: BahanKlip[]): Segmen[] {
  const urut = urutkanKlip(bahan).slice(0, 6);
  if (!urut.length) return [];
  const panjang = Math.min(MAX_POTONGAN, Math.max(MIN_POTONGAN, TARGET_ISI / urut.length));
  let gerakKe = 0;
  const gerakBerikut = () => URUTAN_GERAK[gerakKe++ % URUTAN_GERAK.length];
  const segmen: Segmen[] = urut.map((b) => {
    if (b.jenis === "foto") return { mediaId: b.id, jenis: "foto", label: b.label, mulai: 0, panjang, gerak: gerakBerikut() };
    const pilih = pilihPotongan(b.sampel ?? [], b.durasi, panjang);
    return { mediaId: b.id, jenis: "video", label: b.label, mulai: pilih.mulai, panjang: pilih.panjang };
  });
  // Bahan sedikit: ambil potongan kedua dari klip video terpanjang tanpa tumpang tindih.
  let total = segmen.reduce((a, s) => a + s.panjang, 0);
  const kandidat = urut.filter((b) => b.jenis === "video").sort((a, b) => b.durasi - a.durasi);
  for (const b of kandidat) {
    if (total >= ISI_MINIMAL) break;
    const ada = segmen.filter((s) => s.mediaId === b.id).map((s) => ({ mulai: s.mulai, selesai: s.mulai + s.panjang }));
    if (b.durasi - 2 < ada.reduce((a, s) => a + (s.selesai - s.mulai), 0) + MIN_POTONGAN) continue;
    const kedua = pilihPotongan(b.sampel ?? [], b.durasi, Math.min(panjang, MAX_POTONGAN), ada);
    if (ada.some((h) => kedua.mulai < h.selesai && kedua.mulai + kedua.panjang > h.mulai)) continue;
    const posisi = segmen.findIndex((s) => s.mediaId === b.id);
    segmen.splice(posisi + 1, 0, { mediaId: b.id, jenis: "video", label: b.label, mulai: kedua.mulai, panjang: kedua.panjang });
    total += kedua.panjang;
  }
  // Hanya foto (atau masih kurang): tampilkan foto lagi dengan gerakan berbeda, tepat setelah foto yang sama.
  const foto = urut.filter((b) => b.jenis === "foto");
  for (let i = 0; foto.length && total < ISI_MINIMAL && segmen.length < 8; i++) {
    const b = foto[i % foto.length];
    const posisi = segmen.map((s) => s.mediaId).lastIndexOf(b.id);
    segmen.splice(posisi + 1, 0, { mediaId: b.id, jenis: "foto", label: b.label, mulai: 0, panjang: MAX_POTONGAN, gerak: gerakBerikut() });
    total += MAX_POTONGAN;
  }
  return segmen;
}

export function jumlahKata(teks: string): number {
  return teks.split(/\s+/).filter((k) => k && k !== "·" && k !== "-").length;
}
