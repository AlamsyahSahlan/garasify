import type { Agen, Pengirim, StatusLead, Tombol } from "@/lib/types";

/** Selalu ada di setiap pilihan pembeli, agar pembeli bisa kembali ke daftar mobil kapan saja. */
export const TOMBOL_MOBIL_LAIN: Tombol = { teks: "Lihat mobil lain", data: "ml" };

export const AGEN: { kode: Agen; nama: string; peran: string; inisial: string; tugas: string }[] = [
  { kode: "rara", nama: "Rara", peran: "Promosi", inisial: "R", tugas: "Membuat video iklan dan teks iklan" },
  { kode: "dimas", nama: "Dimas", peran: "Layanan Pembeli", inisial: "D", tugas: "Membalas chat calon pembeli 24 jam" },
  { kode: "sinta", nama: "Sinta", peran: "Tindak Lanjut", inisial: "S", tugas: "Mengingatkan pembeli dan mengatur jadwal kunjungan" },
  { kode: "fajar", nama: "Fajar", peran: "Simulasi Kredit", inisial: "F", tugas: "Menghitung simulasi cicilan" },
  { kode: "lia", nama: "Lia", peran: "Laporan", inisial: "L", tugas: "Menyusun laporan harian untuk pemilik" },
];

export function infoAgen(kode: string) {
  return AGEN.find((a) => a.kode === kode);
}

export const LABEL_PENGIRIM: Record<Pengirim, string> = {
  dimas: "Dimas · Layanan Pembeli",
  sinta: "Sinta · Tindak Lanjut",
  fajar: "Fajar · Simulasi Kredit",
  lia: "Lia · Laporan",
  pemilik: "Pemilik",
  pembeli: "Pembeli",
};

export const LABEL_STATUS_LEAD: Record<StatusLead, string> = {
  baru: "Baru",
  tertarik: "Tertarik",
  dijadwalkan: "Dijadwalkan",
  datang: "Datang",
  membeli: "Membeli",
  batal: "Batal",
  tidak_aktif: "Tidak aktif",
};

export const WARNA_STATUS_LEAD: Record<StatusLead, string> = {
  baru: "bg-sky-50 text-sky-800 border-sky-200",
  tertarik: "bg-amber-50 text-amber-800 border-amber-200",
  dijadwalkan: "bg-utama-muda text-utama border-[#BFD6CC]",
  datang: "bg-emerald-50 text-emerald-800 border-emerald-200",
  membeli: "bg-utama text-white border-utama",
  batal: "bg-netral text-redup border-garis",
  tidak_aktif: "bg-netral text-samar border-garis",
};

export const LABEL_STATUS_MOBIL: Record<string, string> = { tersedia: "Tersedia", dipesan: "Dipesan", terjual: "Terjual" };
