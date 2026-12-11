export const ZONA = "Asia/Makassar";
const OFFSET_MS = 8 * 60 * 60 * 1000; // WITA = UTC+8, tanpa musim panas

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export type BagianWaktu = { tahun: number; bulan: number; tanggal: number; jam: number; menit: number; hari: number };

/** Komponen tanggal/jam dalam WITA. bulan dimulai dari 1. */
export function bagianWita(waktu: Date | string | number): BagianWaktu {
  const d = new Date(new Date(waktu).getTime() + OFFSET_MS);
  return {
    tahun: d.getUTCFullYear(), bulan: d.getUTCMonth() + 1, tanggal: d.getUTCDate(),
    jam: d.getUTCHours(), menit: d.getUTCMinutes(), hari: d.getUTCDay(),
  };
}

/** Membuat Date dari jam WITA. */
export function dariWita(tahun: number, bulan: number, tanggal: number, jam = 0, menit = 0): Date {
  return new Date(Date.UTC(tahun, bulan - 1, tanggal, jam, menit) - OFFSET_MS);
}

/** "2026-12-12" menurut WITA. */
export function tanggalWita(waktu: Date | string | number = Date.now()): string {
  const b = bagianWita(waktu);
  return `${b.tahun}-${String(b.bulan).padStart(2, "0")}-${String(b.tanggal).padStart(2, "0")}`;
}

/** Awal hari WITA (00.00) sebagai Date. */
export function awalHariWita(tanggal: string): Date {
  const [t, b, h] = tanggal.split("-").map(Number);
  return dariWita(t, b, h);
}

export function tambahHari(tanggal: string, n: number): string {
  return tanggalWita(awalHariWita(tanggal).getTime() + n * 86400000 + 12 * 3600000);
}

export function jam2(n: number) {
  return String(n).padStart(2, "0");
}

export function formatJam(waktu: Date | string | number): string {
  const b = bagianWita(waktu);
  return `${jam2(b.jam)}.${jam2(b.menit)}`;
}

export function formatTanggal(waktu: Date | string | number, opsi: { hari?: boolean; pendek?: boolean } = {}): string {
  const b = bagianWita(waktu);
  const bulan = opsi.pendek ? BULAN_PENDEK[b.bulan - 1] : BULAN[b.bulan - 1];
  const teks = `${b.tanggal} ${bulan} ${b.tahun}`;
  return opsi.hari ? `${HARI[b.hari]}, ${teks}` : teks;
}

export function formatTanggalJam(waktu: Date | string | number): string {
  return `${formatTanggal(waktu, { hari: true })}, pukul ${formatJam(waktu)} WITA`;
}

export function formatBulanTahun(tanggal: string): string {
  const [t, b] = tanggal.split("-").map(Number);
  return `${BULAN[b - 1]} ${t}`;
}

export function namaHari(waktu: Date | string | number): string {
  return HARI[bagianWita(waktu).hari];
}

export function salamWaktu(waktu: Date | string | number = Date.now()): string {
  const jam = bagianWita(waktu).jam;
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}

export function relatif(waktu: Date | string | number, sekarang = Date.now()): string {
  const detik = Math.round((sekarang - new Date(waktu).getTime()) / 1000);
  if (detik < 60) return "baru saja";
  const menit = Math.floor(detik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari < 30) return `${hari} hari lalu`;
  return formatTanggal(waktu, { pendek: true });
}
