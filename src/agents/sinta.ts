import { formatRupiah, namaMobilPendek } from "@/lib/format";
import { sapaNama } from "@/agents/gaya";
import { TOMBOL_MOBIL_LAIN } from "@/agents/dimas";
import type { Appointment, Car, Lead, Showroom, Tombol } from "@/lib/types";
import { bagianLokal, dariLokal, formatJam, formatTanggal, formatTanggalJam, salamWaktu, tambahHari, tanggalLokal, ZONA_BAWAAN } from "@/lib/waktu";

export const JAM_24 = 24 * 60 * 60 * 1000;

/** Jam tenang 21.00–07.00 waktu setempat showroom: Sinta tidak mengirim pesan. */
export function jamTenang(waktu: Date, zona: string = ZONA_BAWAAN): boolean {
  const jam = bagianLokal(waktu, zona).jam;
  return jam >= 21 || jam < 7;
}

export type AksiTindakLanjut = "ingatkan" | "nonaktifkan" | null;

/**
 * Lead "tertarik" yang diam 24 jam diingatkan, maksimal `batas` kali dengan jeda 24 jam,
 * lalu menjadi "tidak_aktif". Mode paksa (tombol "Jalankan sekarang") mengabaikan syarat 24 jam.
 */
export function aksiTindakLanjut(lead: Pick<Lead, "status" | "sumber" | "jumlah_pengingat" | "terakhir_pesan_masuk" | "terakhir_dihubungi" | "agen_aktif">,
  sekarang: Date, batas: number, paksa = false): AksiTindakLanjut {
  if (lead.status !== "tertarik") return null;
  if (lead.sumber !== "telegram" && lead.sumber !== "katalog") return null;
  if (lead.agen_aktif === "pemilik") return null;
  const t = sekarang.getTime();
  const diamCukup = paksa || !lead.terakhir_pesan_masuk || t - Date.parse(lead.terakhir_pesan_masuk) >= JAM_24;
  const jedaCukup = paksa || !lead.terakhir_dihubungi || t - Date.parse(lead.terakhir_dihubungi) >= JAM_24;
  if (!diamCukup || !jedaCukup) return null;
  if (lead.jumlah_pengingat >= batas) return "nonaktifkan";
  return "ingatkan";
}

/** Dua jadwal kunjungan berikutnya di dalam jam buka (besok pukul 10.00 dan 14.00, menyesuaikan jam buka). */
type JamBuka = Pick<Showroom, "jam_buka_mulai" | "jam_buka_selesai"> & { zona_waktu?: string };

export function slotKunjungan(sekarang: Date, showroom: JamBuka): Date[] {
  const zona = showroom.zona_waktu ?? ZONA_BAWAAN;
  const besok = tambahHari(tanggalLokal(sekarang, zona), 1);
  const [t, b, h] = besok.split("-").map(Number);
  const mulai = showroom.jam_buka_mulai;
  const selesai = showroom.jam_buka_selesai;
  const pagi = Math.min(Math.max(10, mulai + 1), selesai - 1);
  const siang = Math.min(Math.max(14, pagi + 2), selesai - 1);
  const jam = siang > pagi ? [pagi, siang] : [mulai, Math.max(mulai, selesai - 1)];
  return jam.map((j) => dariLokal(t, b, h, j, 0, zona));
}

export function labelSlot(waktu: Date, zona: string = ZONA_BAWAAN): string {
  return `${formatTanggal(waktu, { hari: true, pendek: true, zona })}, ${formatJam(waktu, zona)}`;
}

export function tombolSlot(slot: Date[], zona: string = ZONA_BAWAAN): Tombol[] {
  return [
    ...slot.map((s) => ({ teks: labelSlot(s, zona), data: `s:${Math.round(s.getTime() / 60000)}` })),
    { teks: "Pilih waktu lain", data: "sl" },
    TOMBOL_MOBIL_LAIN,
  ];
}

export function pesanPengingat(lead: Lead, car: Car | undefined, showroom: Showroom, waktu = new Date()): string {
  const mobil = car ? `${namaMobilPendek(car)} seharga ${formatRupiah(car.harga)}` : "mobil yang Bapak/Ibu tanyakan";
  return `${salamWaktu(waktu, showroom.zona_waktu)}, ${sapaNama(lead.nama)}.\n\nKami dari ${showroom.nama} ingin menyampaikan bahwa ${mobil} masih tersedia dan dapat Bapak/Ibu lihat langsung di showroom.\n\n` +
    "Silakan pilih waktu kunjungan melalui tombol di bawah.";
}

export function pesanTawarJadwal(car: Car | undefined, showroom: Showroom): string {
  const mobil = car ? ` untuk melihat ${namaMobilPendek(car)}` : "";
  return `Baik, Bapak/Ibu. Kami dengan senang hati menerima kunjungan Bapak/Ibu${mobil} di ${showroom.nama}.\n\nSilakan pilih waktu kunjungan melalui tombol di bawah.`;
}

export function pesanKonfirmasi(waktu: Date, car: Car | undefined, showroom: Showroom): string {
  return [
    "Terima kasih, Bapak/Ibu. Jadwal kunjungan sudah kami catat.",
    "",
    ...(car ? [`Mobil: ${namaMobilPendek(car)}`] : []),
    `Waktu: ${formatTanggalJam(waktu, showroom.zona_waktu)}`,
    `Alamat: ${showroom.alamat}, ${showroom.kota}`,
    "",
    "Sampai bertemu di showroom.",
  ].join("\n");
}

export function pesanPengingatH1(appt: Appointment, showroom: Showroom, waktu = new Date(), peta?: string): string {
  return [
    `${salamWaktu(waktu, showroom.zona_waktu)}, Bapak/Ibu. Kami mengingatkan jadwal kunjungan Bapak/Ibu ke ${showroom.nama} besok.`,
    "",
    `Waktu: ${formatTanggalJam(appt.waktu_kunjungan, showroom.zona_waktu)}`,
    `Alamat: ${showroom.alamat}, ${showroom.kota}`,
    ...(peta ? [`Peta: ${peta}`] : []),
    "",
    "Sampai bertemu di showroom.",
  ].join("\n");
}

export function tautanPeta(showroom: Pick<Showroom, "lat" | "lng" | "alamat" | "kota">): string {
  if (showroom.lat != null && showroom.lng != null) return `https://www.google.com/maps?q=${showroom.lat},${showroom.lng}`;
  return `https://www.google.com/maps/search/${encodeURIComponent(`${showroom.alamat}, ${showroom.kota}`)}`;
}

/** Jadwal berstatus "terjadwal" yang jatuh besok (waktu setempat showroom) dan belum diingatkan. */
export function perluPengingatH1(appts: Appointment[], sekarang: Date, zona: string = ZONA_BAWAAN): Appointment[] {
  const besok = tambahHari(tanggalLokal(sekarang, zona), 1);
  return appts.filter((a) => a.status === "terjadwal" && !a.pengingat_terkirim && tanggalLokal(a.waktu_kunjungan, zona) === besok);
}

/** Slot dari tombol: harus di masa depan dan di dalam jam buka. */
export function slotValid(menitEpoch: number, sekarang: Date, showroom: JamBuka): Date | null {
  const waktu = new Date(menitEpoch * 60000);
  if (!Number.isFinite(waktu.getTime()) || waktu.getTime() <= sekarang.getTime()) return null;
  if (waktu.getTime() - sekarang.getTime() > 30 * JAM_24) return null;
  const jam = bagianLokal(waktu, showroom.zona_waktu ?? ZONA_BAWAAN).jam;
  if (jam < showroom.jam_buka_mulai || jam >= showroom.jam_buka_selesai) return null;
  return waktu;
}
