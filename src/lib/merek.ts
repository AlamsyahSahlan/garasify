/** Nama aplikasi di satu tempat. Garasify = garasi + -fy (menjadikan): membuat garasi/showroom mobil menjadi pintar. Tulisan logo memakai dua warna: "Garasi" dan "fy". */
export const MEREK = { depan: "Garasi", belakang: "fy" } as const;
export const NAMA_APLIKASI = `${MEREK.depan}${MEREK.belakang}`;
/** Judul besar beranda: bagian kedua diberi warna gradasi. */
export const SLOGAN_AWAL = "Showroom mobil bekas Anda,";
export const SLOGAN_SOROT = "melaju otomatis.";
export const SLOGAN = `${SLOGAN_AWAL} ${SLOGAN_SOROT}`;
export const DESKRIPSI = "Lima agen AI untuk showroom mobil bekas: video iklan otomatis, balas chat pembeli 24 jam, simulasi kredit, jadwal kunjungan, dan laporan harian.";
/** Akun bawaan data contoh (npm run demo:reset). */
export const AKUN_CONTOH = { email: "demo@garasify.id", sandi: "demo123", nama: "Anwar" } as const;
