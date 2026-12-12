import type { LabelKlip } from "@/lib/types";

export const URUTAN_LABEL: LabelKlip[] = ["depan", "samping", "belakang", "interior", "dasbor", "mesin", "lainnya"];
/** Urutan label untuk "Tebak otomatis" (tanpa belakang, sesuai urutan unggah yang disarankan). */
const URUTAN_TEBAK: LabelKlip[] = ["depan", "samping", "interior", "dasbor", "mesin", "lainnya"];

export const BATAS_DURASI_KLIP = 60;
export const BATAS_UKURAN_FILE = 100 * 1024 * 1024;
export const DURASI_KARTU = 4;
export const TARGET_ISI = 28; // detik potongan; + kartu penutup 4 detik = sekitar 32 detik
export const MIN_POTONGAN = 3;
export const MAX_POTONGAN = 8;
/** Batas potongan yang diatur penjual sendiri. */
export const MIN_POTONGAN_ATUR = 2;
export const MAX_POTONGAN_ATUR = 10;
const MAKS_SEGMEN = 14;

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

/** Pengaturan penjual per klip: urutan (posisi di daftar), durasi khusus, atau disembunyikan. */
export type AturKlip = { media_id: number; durasi: number | null; sembunyi: boolean };
export type OpsiSegmen = {
  /** Target isi video tanpa kartu penutup (detik). */
  durasiIsi?: number;
  klip?: AturKlip[];
  /** Detik tumpang tindih per sambungan (transisi memudar silang/geser) agar durasi akhir tetap sesuai target. */
  tumpang?: number;
};

const batas = (n: number, min: number, maks: number) => Math.min(maks, Math.max(min, n));

/**
 * Merencanakan potongan berurutan (bawaan depan→samping→interior→dasbor→mesin) dengan total isi sesuai target
 * (bawaan 28 detik). Urutan, durasi per klip, dan klip yang disembunyikan mengikuti pengaturan penjual.
 */
export function rencanakanSegmen(bahan: BahanKlip[], opsi: OpsiSegmen = {}): Segmen[] {
  const atur = new Map((opsi.klip ?? []).map((k) => [k.media_id, k]));
  let urut = urutkanKlip(bahan);
  if (opsi.klip?.length) {
    const posisi = new Map(opsi.klip.map((k, i) => [k.media_id, i]));
    const bawaan = new Map(urut.map((b, i) => [b.id, i]));
    urut = [...urut].sort((a, b) => (posisi.get(a.id) ?? 1000 + bawaan.get(a.id)!) - (posisi.get(b.id) ?? 1000 + bawaan.get(b.id)!));
  }
  urut = urut.filter((b) => !atur.get(b.id)?.sembunyi).slice(0, 8);
  if (!urut.length) return [];
  const durasiAtur = (id: number) => {
    const d = atur.get(id)?.durasi;
    return d == null ? null : batas(d, MIN_POTONGAN_ATUR, MAX_POTONGAN_ATUR);
  };
  const tumpang = Math.max(0, opsi.tumpang ?? 0);
  const isiDasar = batas(opsi.durasiIsi ?? TARGET_ISI, 10, 57);
  // Setiap sambungan (termasuk ke kartu penutup) memakan sedikit durasi saat transisi tumpang tindih.
  const isi = isiDasar + tumpang * urut.length;
  const ambang = (n: number) => isiDasar + tumpang * n - 2;
  const tetap = urut.reduce((a, b) => a + (durasiAtur(b.id) ?? 0), 0);
  const otomatis = urut.filter((b) => durasiAtur(b.id) == null).length;
  const panjang = otomatis ? batas((isi - tetap) / otomatis, MIN_POTONGAN, MAX_POTONGAN) : 0;
  let gerakKe = 0;
  const gerakBerikut = () => URUTAN_GERAK[gerakKe++ % URUTAN_GERAK.length];
  const segmen: Segmen[] = urut.map((b) => {
    const p = durasiAtur(b.id) ?? panjang;
    if (b.jenis === "foto") return { mediaId: b.id, jenis: "foto", label: b.label, mulai: 0, panjang: p, gerak: gerakBerikut() };
    const pilih = pilihPotongan(b.sampel ?? [], b.durasi, p);
    return { mediaId: b.id, jenis: "video", label: b.label, mulai: pilih.mulai, panjang: pilih.panjang };
  });
  // Bahan sedikit: ambil potongan tambahan dari klip video terpanjang (yang durasinya tidak diatur penjual) tanpa tumpang tindih.
  let total = segmen.reduce((a, s) => a + s.panjang, 0);
  const kandidat = urut.filter((b) => b.jenis === "video" && durasiAtur(b.id) == null).sort((a, b) => b.durasi - a.durasi);
  for (let putaran = 0; putaran < 4 && total < ambang(segmen.length) && segmen.length < MAKS_SEGMEN; putaran++) {
    for (const b of kandidat) {
      if (total >= ambang(segmen.length) || segmen.length >= MAKS_SEGMEN) break;
      const ada = segmen.filter((s) => s.mediaId === b.id).map((s) => ({ mulai: s.mulai, selesai: s.mulai + s.panjang }));
      const ingin = batas(Math.min(panjang || MAX_POTONGAN, ambang(segmen.length + 1) + 2 - total), MIN_POTONGAN, MAX_POTONGAN);
      if (b.durasi - 2 < ada.reduce((a, s) => a + (s.selesai - s.mulai), 0) + MIN_POTONGAN) continue;
      const berikut = pilihPotongan(b.sampel ?? [], b.durasi, ingin, ada);
      if (ada.some((h) => berikut.mulai < h.selesai && berikut.mulai + berikut.panjang > h.mulai)) continue;
      const posisi = segmen.map((s) => s.mediaId).lastIndexOf(b.id);
      segmen.splice(posisi + 1, 0, { mediaId: b.id, jenis: "video", label: b.label, mulai: berikut.mulai, panjang: berikut.panjang });
      total += berikut.panjang;
    }
  }
  // Hanya foto (atau masih kurang): tampilkan foto lagi dengan gerakan berbeda, tepat setelah foto yang sama.
  const foto = urut.filter((b) => b.jenis === "foto" && durasiAtur(b.id) == null);
  for (let i = 0; foto.length && total < ambang(segmen.length) && segmen.length < MAKS_SEGMEN; i++) {
    const b = foto[i % foto.length];
    const p = batas(ambang(segmen.length + 1) + 2 - total, MIN_POTONGAN, MAX_POTONGAN);
    const posisi = segmen.map((s) => s.mediaId).lastIndexOf(b.id);
    segmen.splice(posisi + 1, 0, { mediaId: b.id, jenis: "foto", label: b.label, mulai: 0, panjang: p, gerak: gerakBerikut() });
    total += p;
  }
  return segmen;
}

export function jumlahKata(teks: string): number {
  return teks.split(/\s+/).filter((k) => k && k !== "·" && k !== "-").length;
}
