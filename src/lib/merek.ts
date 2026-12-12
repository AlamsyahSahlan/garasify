/** Nama aplikasi di satu tempat. Logo memakai dua bagian: "Oto" (gelap) dan "Pilot" (warna utama). */
export const MEREK = { depan: "Oto", belakang: "Pilot" } as const;
export const NAMA_APLIKASI = `${MEREK.depan}${MEREK.belakang}`;
export const SLOGAN = "Showroom mobil bekas Anda, berjalan otomatis.";
export const DESKRIPSI = "Lima agen AI untuk showroom mobil bekas: video iklan otomatis, balas chat pembeli 24 jam, simulasi kredit, jadwal kunjungan, dan laporan harian.";
/** Akun bawaan data contoh (npm run demo:reset). */
export const AKUN_CONTOH = { email: "demo@otopilot.id", sandi: "demo123", nama: "Anwar" } as const;
