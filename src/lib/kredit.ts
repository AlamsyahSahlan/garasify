import { formatRupiah, persen } from "@/lib/format";

export const TENOR_TAHUN = [1, 2, 3, 4, 5] as const;

export function bulatkanRibuan(n: number): number {
  return Math.round(n / 1000) * 1000;
}

/** Bunga flat: pokok = harga - uang muka; total = pokok x (1 + bunga x tenor_tahun); cicilan = total / tenor_bulan. */
export function hitungCicilan(harga: number, uangMuka: number, bungaPersenPerTahun: number, tenorBulan: number) {
  if (tenorBulan < 12 || tenorBulan > 60) throw new Error("Tenor harus 1 sampai 5 tahun.");
  if (uangMuka < 0 || uangMuka >= harga) throw new Error("Uang muka harus lebih kecil dari harga.");
  const pokok = harga - uangMuka;
  const total = pokok * (1 + (bungaPersenPerTahun / 100) * (tenorBulan / 12));
  return { pokok, total: Math.round(total), cicilan: bulatkanRibuan(total / tenorBulan) };
}

export function tabelSimulasi(harga: number, uangMuka: number, bunga: number) {
  return TENOR_TAHUN.map((tahun) => ({
    tahun,
    bulan: tahun * 12,
    ...hitungCicilan(harga, uangMuka, bunga, tahun * 12),
  }));
}

/** Teks penawaran kredit siap salin untuk dikirim ke WhatsApp atau Telegram pembeli. */
export function teksPenawaranKredit(namaMobil: string, harga: number, uangMuka: number, bunga: number): string {
  const baris = tabelSimulasi(harga, uangMuka, bunga);
  const persenDp = Math.round((uangMuka / harga) * 100);
  return [
    `Simulasi Kredit ${namaMobil}`,
    `Harga unit: ${formatRupiah(harga)}`,
    `Uang muka (${persenDp}%): ${formatRupiah(uangMuka)}`,
    `Sisa pinjaman: ${formatRupiah(harga - uangMuka)}`,
    `Bunga perkiraan: ${persen(bunga)} per tahun (flat)`,
    "",
    "Perkiraan cicilan per bulan:",
    ...baris.map((b) => `- ${b.tahun} tahun (${b.bulan} kali): ${formatRupiah(b.cicilan)}`),
    "",
    "Catatan: angka ini merupakan perkiraan, rincian pasti mengikuti perusahaan pembiayaan.",
  ].join("\n");
}
