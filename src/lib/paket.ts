import { bagianLokal, dariLokal, ZONA_BAWAAN } from "@/lib/waktu";

export type KodePaket = "gratis" | "starter" | "pro";

export type AturanPaket = {
  kode: KodePaket;
  nama: string;
  harga: number;
  /** null = tanpa batas. */
  maksMobil: number | null;
  maksVideo: number;
  /** "total" = sepanjang masa (Gratis); "bulan" = per bulan kalender. */
  videoPer: "total" | "bulan";
  maksKaryawan: number;
  /** Revisi video dengan Copilot per mobil. 0 = fitur tidak tersedia di paket ini. */
  maksRevisiPerMobil: number;
};

export const PAKET: Record<KodePaket, AturanPaket> = {
  gratis: { kode: "gratis", nama: "Gratis", harga: 0, maksMobil: 3, maksVideo: 5, videoPer: "total", maksKaryawan: 0, maksRevisiPerMobil: 0 },
  starter: { kode: "starter", nama: "Starter", harga: 79_000, maksMobil: 20, maksVideo: 30, videoPer: "bulan", maksKaryawan: 2, maksRevisiPerMobil: 3 },
  pro: { kode: "pro", nama: "Pro", harga: 149_000, maksMobil: null, maksVideo: 150, videoPer: "bulan", maksKaryawan: 10, maksRevisiPerMobil: 3 },
};

export const PESAN_REVISI_KHUSUS_BERBAYAR =
  "Revisi video dengan Copilot hanya tersedia di Paket Starter dan Pro. Silakan daftar Paket Starter atau Pro dulu di menu Langganan.";

export function pesanRevisiHabis(batas: number): string {
  return `Batas ${batas} revisi video dengan Copilot untuk mobil ini sudah habis. Anda tetap bisa memilih versi video sebelumnya dengan tombol Gunakan versi ini, ` +
    "atau menekan Buat ulang video (memakai 1 jatah video iklan).";
}

export function teksRevisiPaket(p: AturanPaket): string {
  return p.maksRevisiPerMobil ? `Revisi video dengan Copilot ${p.maksRevisiPerMobil} kali per mobil` : "Revisi video dengan Copilot (khusus Starter & Pro)";
}

/** Baris kartu paket yang sama di halaman depan dan halaman Langganan. `ada: false` = tidak termasuk paket (ikon silang, redup). */
export function fiturPaket(p: AturanPaket): { teks: string; ada: boolean }[] {
  return [
    ...(p.kode === "gratis" ? [{ teks: "Berlaku selamanya, tanpa batas waktu", ada: true }] : []),
    { teks: p.maksMobil === null ? "Mobil tanpa batas" : `Maksimal ${p.maksMobil} mobil aktif`, ada: true },
    {
      teks: p.videoPer === "total" ? `${p.maksVideo} video iklan untuk seumur akun (tidak bertambah tiap bulan)` : `Maksimal ${p.maksVideo} video iklan per bulan`,
      ada: true,
    },
    { teks: p.maksKaryawan ? `1 akun pemilik + ${p.maksKaryawan} akun karyawan/penjual` : "1 akun pemilik, tanpa akun karyawan", ada: true },
    { teks: teksRevisiPaket(p), ada: p.maksRevisiPerMobil > 0 },
  ];
}

/** Satuan di samping harga kartu paket: Gratis tidak punya masa berlaku. */
export function satuanHarga(p: AturanPaket): string {
  return p.harga ? "/ bulan" : "/ selamanya";
}

export const DAFTAR_PAKET: AturanPaket[] = [PAKET.gratis, PAKET.starter, PAKET.pro];
export const PAKET_BERBAYAR: KodePaket[] = ["starter", "pro"];
export const LAMA_PAKET_HARI = 30;

export function kodePaketValid(kode: unknown): kode is KodePaket {
  return kode === "gratis" || kode === "starter" || kode === "pro";
}

/** Paket yang berlaku sekarang. Starter/Pro yang sudah lewat masa aktifnya kembali ke Gratis (data tidak dihapus). */
export function paketBerlaku(s: { paket: string | null; paket_berakhir: string | null }, sekarang = Date.now()): KodePaket {
  if (!kodePaketValid(s.paket) || s.paket === "gratis") return "gratis";
  if (!s.paket_berakhir || Date.parse(s.paket_berakhir) <= sekarang) return "gratis";
  return s.paket;
}

export function sisaHari(paketBerakhir: string | null, sekarang = Date.now()): number {
  if (!paketBerakhir) return 0;
  return Math.max(0, Math.ceil((Date.parse(paketBerakhir) - sekarang) / 86_400_000));
}

/** Awal periode hitung kuota video: Gratis dihitung sejak awal; Starter/Pro sejak tanggal 1 bulan ini (zona showroom). */
export function awalPeriodeVideo(kode: KodePaket, sekarang = Date.now(), zona: string = ZONA_BAWAAN): string | null {
  if (PAKET[kode].videoPer === "total") return null;
  const b = bagianLokal(sekarang, zona);
  return dariLokal(b.tahun, b.bulan, 1, 0, 0, zona).toISOString();
}

/** Masa aktif baru setelah pembayaran disetujui: diperpanjang dari tanggal berakhir bila paket yang sama masih aktif. */
export function masaAktifBaru(s: { paket: string | null; paket_berakhir: string | null }, paketBaru: KodePaket, sekarang = Date.now()) {
  const masihAktif = paketBerlaku(s, sekarang) === paketBaru && s.paket_berakhir;
  const mulai = masihAktif ? Date.parse(s.paket_berakhir!) : sekarang;
  return { mulai: new Date(sekarang).toISOString(), berakhir: new Date(mulai + LAMA_PAKET_HARI * 86_400_000).toISOString() };
}

export function teksBatas(n: number | null, satuan: string): string {
  return n === null ? `${satuan} tanpa batas` : `Maksimal ${n} ${satuan}`;
}
