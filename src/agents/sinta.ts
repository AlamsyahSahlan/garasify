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
  if (lead.sumber !== "telegram") return null;
  if (lead.agen_aktif === "pemilik") return null;
  const t = sekarang.getTime();
  const diamCukup = paksa || !lead.terakhir_pesan_masuk || t - Date.parse(lead.terakhir_pesan_masuk) >= JAM_24;
  const jedaCukup = paksa || !lead.terakhir_dihubungi || t - Date.parse(lead.terakhir_dihubungi) >= JAM_24;
  if (!diamCukup || !jedaCukup) return null;
  if (lead.jumlah_pengingat >= batas) return "nonaktifkan";
  return "ingatkan";
}

/**
 * Pilihan jadwal fleksibel di dalam jam buka:
 * - 1 slot hari ini bila masih dalam jam buka (minimal 1 jam dari sekarang);
 * - slot besok pagi (10.00), siang (13.00), dan sore (16.00), menyesuaikan jam buka showroom.
 */
type JamBuka = Pick<Showroom, "jam_buka_mulai" | "jam_buka_selesai"> & { zona_waktu?: string };

export function slotKunjungan(sekarang: Date, showroom: JamBuka): Date[] {
  const zona = showroom.zona_waktu ?? ZONA_BAWAAN;
  const mulai = showroom.jam_buka_mulai;
  const selesai = showroom.jam_buka_selesai;
  const maksJam = Math.max(mulai, selesai - 1);
  const hasil: Date[] = [];

  const hariIni = tanggalLokal(sekarang, zona);
  const kini = bagianLokal(sekarang, zona);
  // Slot hari ini minimal 1 jam dari sekarang, dibulatkan ke jam penuh berikutnya.
  const jamMinimalHariIni = kini.jam + (kini.menit > 0 ? 2 : 1);
  const jamHariIni = Math.max(mulai, jamMinimalHariIni);
  if (jamHariIni < selesai) {
    const [th, bl, tg] = hariIni.split("-").map(Number);
    const d = dariLokal(th, bl, tg, jamHariIni, 0, zona);
    if (d.getTime() > sekarang.getTime()) hasil.push(d);
  }

  const besok = tambahHari(hariIni, 1);
  const [t, b, h] = besok.split("-").map(Number);
  const clamp = (j: number) => Math.min(Math.max(j, mulai), maksJam);
  const jamBesok = [...new Set([clamp(10), clamp(13), clamp(16)])].sort((a, c) => a - c);
  for (const j of jamBesok) hasil.push(dariLokal(t, b, h, j, 0, zona));
  return hasil;
}

const HARI_PEKAN: Record<string, number> = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6 };

export type HasilWaktuKunjungan =
  | { status: "valid"; waktu: Date }
  | { status: "di_luar_jam_buka"; waktu: Date }
  | { status: "sudah_lewat"; waktu: Date }
  | { status: "tidak_dikenali" };

/**
 * Mengenali waktu kunjungan bebas yang diketik pembeli, misalnya:
 * "besok jam 3 sore", "hari ini jam 15.00", "lusa jam 10 pagi", "senin jam 2 siang", atau "besok sore".
 */
export function bacaWaktuKunjungan(teks: string, sekarang: Date, showroom: JamBuka): HasilWaktuKunjungan {
  const t = teks.toLowerCase();
  const zona = showroom.zona_waktu ?? ZONA_BAWAAN;
  const hariIni = tanggalLokal(sekarang, zona);
  const mulai = showroom.jam_buka_mulai;
  const selesai = showroom.jam_buka_selesai;

  // 1. Cari indikasi hari
  let tanggalTarget: string | null = null;
  if (/\b(hari ini|siang ini|sore ini|pagi ini|nanti|sebentar lagi)\b/.test(t)) {
    tanggalTarget = hariIni;
  } else if (/\bbesok\b/.test(t)) {
    tanggalTarget = tambahHari(hariIni, 1);
  } else if (/\blusa\b/.test(t)) {
    tanggalTarget = tambahHari(hariIni, 2);
  } else {
    const namaHari = t.match(/\b(minggu|ahad|senin|selasa|rabu|kamis|jum'?at|sabtu)\b/);
    if (namaHari) {
      const targetDow = HARI_PEKAN[namaHari[1]];
      const [th, bl, tg] = hariIni.split("-").map(Number);
      const kiniDow = new Date(Date.UTC(th, bl - 1, tg)).getUTCDay();
      const selisih = (targetDow - kiniDow + 7) % 7 || 7;
      tanggalTarget = tambahHari(hariIni, selisih);
    }
  }

  // 2. Cari jam dan menit eksplisit ("jam 3 sore", "jam 15.00", "pukul 14:30", "15:00")
  const cocokJam = t.match(/(?:jam|pukul|pkl\.?)\s*(\d{1,2})(?:[:.](\d{2}))?(?:\s*(pagi|siang|sore|malam))?/)
    ?? t.match(/(?<!\d)(\d{1,2}):(\d{2})(?!\d)(?:\s*(pagi|siang|sore|malam))?/);

  let jam: number | null = null;
  let menit = 0;

  if (cocokJam) {
    let j = Number(cocokJam[1]);
    menit = cocokJam[2] ? Number(cocokJam[2]) : 0;
    if (j > 23 || menit > 59) return { status: "tidak_dikenali" };
    const periode = cocokJam[3] ?? (t.match(/\b(pagi|siang|sore|malam)\b/)?.[1] ?? null);
    if (periode === "siang" && j >= 1 && j <= 4) j += 12;
    else if (periode === "sore" && j >= 1 && j <= 7) j += 12;
    else if (periode === "malam" && j >= 1 && j <= 11) j += 12;
    else if (!periode && j >= 1 && j <= 6 && mulai >= 7) j += 12;
    jam = j;
  } else if (tanggalTarget) {
    // Hari disebut bersama periode tanpa angka, mis. "besok sore" atau "hari ini siang".
    const periode = t.match(/\b(pagi|siang|sore|malam)\b/)?.[1];
    if (!periode) return { status: "tidak_dikenali" };
    const maksJam = Math.max(mulai, selesai - 1);
    if (periode === "pagi") jam = Math.min(Math.max(10, mulai), maksJam);
    else if (periode === "siang") jam = Math.min(Math.max(13, mulai), maksJam);
    else if (periode === "sore") jam = Math.min(Math.max(16, mulai), maksJam);
    else jam = 20;
  }

  if (jam === null) return { status: "tidak_dikenali" };

  // Jika hanya menyebut jam tanpa hari ("jam 3 sore"), pilih hari ini bila masih di depan, atau besok.
  let tgl = tanggalTarget;
  if (!tgl) {
    const [th, bl, tg] = hariIni.split("-").map(Number);
    const cobaHariIni = dariLokal(th, bl, tg, jam, menit, zona);
    tgl = cobaHariIni.getTime() > sekarang.getTime() ? hariIni : tambahHari(hariIni, 1);
  }

  const [th, bl, tg] = tgl.split("-").map(Number);
  const waktu = dariLokal(th, bl, tg, jam, menit, zona);
  if (waktu.getTime() <= sekarang.getTime()) return { status: "sudah_lewat", waktu };
  if (waktu.getTime() - sekarang.getTime() > 30 * JAM_24) return { status: "tidak_dikenali" };
  if (jam < mulai || jam >= selesai) return { status: "di_luar_jam_buka", waktu };
  return { status: "valid", waktu };
}

export function labelSlot(waktu: Date, zona: string = ZONA_BAWAAN): string {
  return `${formatTanggal(waktu, { hari: true, pendek: true, zona })}, ${formatJam(waktu, zona)}`;
}

/**
 * Jam terdekat yang masih buka untuk waktu yang diminta pembeli di luar jam buka:
 * terlalu pagi → jam buka hari itu; terlalu malam → jam terakhir hari itu; bila sudah lewat (atau kurang dari 1 jam lagi) → jam buka hari berikutnya.
 */
export function jamTerdekat(diminta: Date, sekarang: Date, showroom: JamBuka): Date {
  const zona = showroom.zona_waktu ?? ZONA_BAWAAN;
  const mulai = showroom.jam_buka_mulai;
  const terakhir = Math.max(mulai, showroom.jam_buka_selesai - 1);
  const lokal = bagianLokal(diminta, zona);
  const tanggal = tanggalLokal(diminta, zona);
  const [th, bl, tg] = tanggal.split("-").map(Number);
  const jam = lokal.jam < mulai ? mulai : lokal.jam >= showroom.jam_buka_selesai ? terakhir : lokal.jam;
  const calon = dariLokal(th, bl, tg, jam, 0, zona);
  if (calon.getTime() - sekarang.getTime() >= 60 * 60 * 1000) return calon;
  const [t2, b2, h2] = tambahHari(tanggal, 1).split("-").map(Number);
  const besok = dariLokal(t2, b2, h2, mulai, 0, zona);
  return besok.getTime() - sekarang.getTime() >= 60 * 60 * 1000 ? besok : slotKunjungan(sekarang, showroom)[0] ?? besok;
}

/** Tombol pada konfirmasi jadwal: pembeli bisa mengubah atau membatalkan sendiri. */
export function tombolJadwalAktif(apptId: number): Tombol[] {
  return [
    { teks: "Ubah jadwal", data: `uj:${apptId}` },
    { teks: "Batalkan jadwal", data: `bj:${apptId}` },
    TOMBOL_MOBIL_LAIN,
  ];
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
  return `Baik, Bapak/Ibu. Kami dengan senang hati menerima kunjungan Bapak/Ibu${mobil} di ${showroom.nama} (buka pukul ${showroom.jam_buka}).\n\nSilakan pilih waktu kunjungan melalui tombol di bawah, atau ketik langsung waktu yang Bapak/Ibu inginkan (misalnya "besok jam 3 sore").`;
}

export function pesanKonfirmasi(waktu: Date, car: Car | undefined, showroom: Showroom, jadwalLama?: Date): string {
  return [
    jadwalLama
      ? `Terima kasih, Bapak/Ibu. Jadwal kunjungan sudah kami ubah (sebelumnya ${formatTanggalJam(jadwalLama, showroom.zona_waktu)}).`
      : "Terima kasih, Bapak/Ibu. Jadwal kunjungan sudah kami catat.",
    "",
    ...(car ? [`Mobil: ${namaMobilPendek(car)}`] : []),
    `Waktu: ${formatTanggalJam(waktu, showroom.zona_waktu)}`,
    `Alamat: ${showroom.alamat}, ${showroom.kota}`,
    `Telepon: ${showroom.nomor_telepon}`,
    "",
    "Sampai bertemu di showroom. Bila ada perubahan, tekan Ubah jadwal atau Batalkan jadwal di bawah.",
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

export { tautanPeta } from "@/lib/peta";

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
