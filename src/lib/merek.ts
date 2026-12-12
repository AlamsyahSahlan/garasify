/** Nama aplikasi di satu tempat. Logo memakai dua bagian: "Gas" (gelap) dan "Pol" (warna utama). */
export const MEREK = { depan: "Gas", belakang: "Pol" } as const;
export const NAMA_APLIKASI = `${MEREK.depan}${MEREK.belakang}`;
/** Judul besar beranda: bagian kedua diberi warna gradasi. */
export const SLOGAN_AWAL = "Showroom mobil bekas Anda,";
export const SLOGAN_SOROT = "tancap gas 24 jam.";
export const SLOGAN = `${SLOGAN_AWAL} ${SLOGAN_SOROT}`;
export const DESKRIPSI = "Lima agen AI untuk showroom mobil bekas: video iklan otomatis, balas chat pembeli 24 jam, simulasi kredit, jadwal kunjungan, dan laporan harian.";
/** Akun bawaan data contoh (npm run demo:reset). */
export const AKUN_CONTOH = { email: "demo@gaspol.id", sandi: "demo123", nama: "Anwar" } as const;
