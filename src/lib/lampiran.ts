/** Jenis lampiran chat menurut ekstensi berkas. Dipakai tampilan chat web dan pengiriman bot Telegram. */
export type JenisLampiran = "foto" | "video" | "suara" | "dokumen";
/** Lampiran yang boleh dikirim pemilik/karyawan dari kolom balasan chat. */
export type JenisUnggahan = "foto" | "video" | "dokumen";

const FOTO = ["jpg", "jpeg", "png", "webp"];
const VIDEO = ["mp4", "mov", "m4v", "webm"];
const SUARA = ["ogg", "oga", "opus", "mp3", "m4a", "wav"];
/** Dokumen kantor yang aman dibuka (bukan HTML, SVG, atau program). */
export const EKSTENSI_DOKUMEN = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv"];

/** Batas ukuran sesuai Bot API Telegram: foto 10 MB, video dan dokumen 50 MB. */
export const BATAS_LAMPIRAN_MB: Record<JenisUnggahan, number> = { foto: 10, video: 50, dokumen: 50 };
export const MAKS_LAMPIRAN = 5;
/** Nilai atribut accept untuk pemilih berkas. */
export const TERIMA_LAMPIRAN = [...FOTO, ...VIDEO, ...EKSTENSI_DOKUMEN].map((e) => `.${e}`).join(",");

export function ekstensi(nama: string | null | undefined): string {
  const m = (nama ?? "").match(/\.([a-z0-9]{1,8})$/i);
  return m ? m[1].toLowerCase() : "";
}

export function jenisLampiran(path: string | null | undefined): JenisLampiran | null {
  if (!path || path.startsWith("lokasi:")) return null;
  const e = ekstensi(path);
  if (FOTO.includes(e)) return "foto";
  if (VIDEO.includes(e)) return "video";
  if (SUARA.includes(e)) return "suara";
  return "dokumen";
}

/** Jenis berkas yang boleh diunggah dari kolom balasan, atau null bila formatnya tidak diizinkan. */
export function jenisUnggahan(nama: string): JenisUnggahan | null {
  const e = ekstensi(nama);
  if (FOTO.includes(e)) return "foto";
  if (VIDEO.includes(e)) return "video";
  if (EKSTENSI_DOKUMEN.includes(e)) return "dokumen";
  return null;
}

/** Nama asli berkas untuk ditampilkan dan diunduh: awalan penyimpanan ("web-<waktu>-<acak>--") dibuang. */
export function namaBerkasLampiran(path: string): string {
  const dasar = path.split("/").pop() ?? path;
  return dasar.replace(/^[a-z]+-\d+-[0-9a-f]+--/i, "") || dasar;
}

/** Ringkasan lampiran untuk pratinjau daftar chat bila pesannya tanpa teks. */
export function labelLampiran(path: string | null | undefined): string | null {
  const jenis = jenisLampiran(path);
  if (!jenis) return null;
  if (jenis === "dokumen") return `Dokumen: ${namaBerkasLampiran(path!)}`;
  return { foto: "Foto", video: "Video", suara: "Pesan suara" }[jenis];
}
