import { namaMobilPendek } from "@/lib/format";
import type { Car, CarMedia, LabelKlip, Lead, Showroom, Tombol } from "@/lib/types";
import { LABEL_KLIP_TAMPIL } from "@/lib/types";
import { lampiranLokasi } from "@/lib/peta";
import { formatTanggalJam, salamWaktu } from "@/lib/waktu";
import {
  type Bagian, detailMobil, INSTRUKSI_DIMAS, inputCopilotDimas, type JenisMedia, kenaliNiat, NAMA_BAGIAN, type Niat, PEMBUKA_TUKAR_TAMBAH, periksaJawabanCopilot,
  pesanLokasi, pesanPerluPemilik, putuskanCadangan, TOMBOL_DAFTAR_MOBIL, TOMBOL_LOKASI, TOMBOL_MOBIL_LAIN, TOMBOL_UMUM, tombolMobil,
} from "@/agents/dimas";
import { bacaUangMuka, buatSimulasi, pesanTanyaUangMuka } from "@/agents/fajar";
import { catatanPeminatLain, daftarkanTunggu, infoPeminatLain, pesanMobilTidakTersedia } from "@/agents/antrean";
import {
  bacaWaktuKunjungan, jamTerdekat, labelSlot, pesanKonfirmasi, pesanTawarJadwal, slotKunjungan, slotValid, tombolJadwalAktif, tombolSlot,
} from "@/agents/sinta";
import { copilotTeks } from "@/server/copilot";
import { getDb, getSetelan, sekarangIso, type Db } from "@/server/db";
import { gambarMobil, kolaseMobil, labelMobil } from "@/server/kolase";
import {
  ambilLead, ambilMobil, ambilShowroom, antrekanJob, asetTerbaru, catatAktivitas, cariSemuaMobilDariTeks, daftarMobil, pesanLead,
  perbaruiLead, simpanPesanKeluar, type PesanKeluar,
} from "@/server/repo";

export const BATAS_PESAN = 20;
export const JENDELA_BATAS_MS = 10 * 60 * 1000;
export const PESAN_BATAS = "Mohon maaf, Bapak/Ibu, pesan yang masuk terlalu banyak dalam waktu singkat. Silakan mencoba kembali beberapa menit lagi.";

/** Batas 20 pesan per 10 menit per pembeli. Mengembalikan "lanjut", "peringatkan" (sekali), atau "abaikan". */
export function cekBatasPesan(leadId: number, db: Db = getDb(), sekarang = Date.now()): "lanjut" | "peringatkan" | "abaikan" {
  const sejak = new Date(sekarang - JENDELA_BATAS_MS).toISOString();
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM messages WHERE lead_id = ? AND arah = 'masuk' AND waktu >= ?").get(leadId, sejak) as { n: number };
  if (n <= BATAS_PESAN) return "lanjut";
  const sudah = db.prepare("SELECT COUNT(*) AS n FROM messages WHERE lead_id = ? AND arah = 'keluar' AND isi = ? AND waktu >= ?").get(leadId, PESAN_BATAS, sejak) as { n: number };
  return sudah.n ? "abaikan" : "peringatkan";
}

function videoDisetujui(carId: number, db: Db) {
  return asetTerbaru(carId, "video_tegak", db, true);
}

function sudahDikirim(leadId: number, path: string, db: Db) {
  const row = db.prepare("SELECT 1 FROM messages WHERE lead_id = ? AND lampiran_path = ? LIMIT 1").get(leadId, path);
  return !!row;
}

function tandaiTertarik(lead: Lead, carId: number | null, db: Db) {
  const data: Partial<Lead> = {};
  if (carId && lead.car_id_diminati !== carId) data.car_id_diminati = carId;
  if (lead.status === "baru" || lead.status === "tidak_aktif") data.status = "tertarik";
  if (Object.keys(data).length) perbaruiLead(lead.id, data, db);
}

export const MOBIL_PER_HALAMAN = 6;

export function tombolPilihMobil(mobil: Car[], n = 3): Tombol[] {
  return mobil.slice(0, n).map((m) => ({ teks: labelMobil(m), data: `m:${m.id}` }));
}

export function mobilTerbaru(sid: number, db: Db, n = 3): Car[] {
  return daftarMobil(sid, db).filter((m) => m.status === "tersedia").slice(0, n);
}

/** Balasan jujur bila showroom belum punya unit tersedia: tawarkan kirim pertanyaan atau nomor telepon, tanpa tombol mobil kosong. */
export function pesanStokKosong(pembuka?: string): PesanKeluar {
  const inti = "Mohon maaf, Bapak/Ibu, saat ini stok mobil kami sedang diperbarui dan belum ada unit yang tersedia. " +
    "Bapak/Ibu dapat menuliskan mobil yang sedang dicari atau membagikan nomor telepon agar pemilik showroom segera menghubungi saat unit tersedia.";
  return {
    pengirim: "dimas",
    isi: pembuka ? `${pembuka}\n\n${inti}` : inti,
    lampiran: null,
    tombol: [{ teks: "Bagikan nomor telepon", data: "__kontak" }],
  };
}

/**
 * Pesan daftar mobil: satu gambar berisi foto setiap mobil, dengan nama yang sama seperti tulisan tombolnya.
 * Mendukung halaman (6 mobil per halaman dengan tombol Halaman sebelumnya / Halaman berikutnya) dan kondisi stok kosong.
 */
export async function pesanDaftarMobil(sid: number, isi: string, n = MOBIL_PER_HALAMAN, db: Db = getDb(), halaman = 1): Promise<PesanKeluar> {
  const tersedia = mobilTerbaru(sid, db, Infinity);
  if (!tersedia.length) return pesanStokKosong();
  const totalHalaman = Math.max(1, Math.ceil(tersedia.length / n));
  const hal = Math.min(Math.max(1, halaman), totalHalaman);
  const awal = (hal - 1) * n;
  const mobil = tersedia.slice(awal, awal + n);
  const tombol = tombolPilihMobil(mobil, n);
  let teks = isi;
  if (n < MOBIL_PER_HALAMAN) {
    // Tampilan ringkas (misalnya /start 3 unit): tawarkan "Lihat mobil lain" bila stok lebih dari n.
    if (tersedia.length > n) tombol.push(TOMBOL_MOBIL_LAIN);
  } else {
    if (hal > 1) tombol.push({ teks: "Halaman sebelumnya", data: `ml:${hal - 1}` });
    if (hal < totalHalaman) tombol.push({ teks: "Halaman berikutnya", data: `ml:${hal + 1}` });
    if (totalHalaman > 1) teks = `${isi}\n\nHalaman ${hal} dari ${totalHalaman} (${tersedia.length} mobil tersedia).`;
  }
  return { pengirim: "dimas", isi: teks, lampiran: await kolaseMobil(mobil, db), tombol };
}

/**
 * Kode pembeli untuk tombol pemilik: nomor + waktu dibuat. Nomor pembeli bisa dipakai ulang setelah data dihapus,
 * jadi tombol lama di Telegram pemilik tidak boleh tertuju ke pembeli lain.
 */
export function kodeLead(lead: Pick<Lead, "id" | "dibuat_pada">) {
  return `${lead.id}.${Math.floor(Date.parse(lead.dibuat_pada) / 1000).toString(36)}`;
}

/** Lead dari kode tombol pemilik. Hanya lead milik showroom bot yang menerima tombol tersebut. */
export function leadDariKode(sid: number, kode: string, db: Db = getDb()): Lead | undefined {
  const lead = ambilLead(Number(kode.split(".")[0]), db);
  return lead && lead.showroom_id === sid && kodeLead(lead) === kode ? lead : undefined;
}

function zonaLead(lead: Lead, db: Db) {
  return ambilShowroom(lead.showroom_id, db).zona_waktu;
}

export function tombolBalas(lead: Lead): Tombol {
  return { teks: "Balas pembeli ini", data: `pb:${kodeLead(lead)}` };
}

/** Salinan chat pembeli untuk pemilik di Telegram, agar pemilik bisa memantau dan membalas langsung. */
export function teruskanKePemilik(lead: Lead, teks: string, db: Db = getDb()) {
  const sid = lead.showroom_id;
  if (!getSetelan(sid, "telegram_owner_chat_id", db) || getSetelan(sid, "telegram_teruskan_chat", db) === "0") return;
  if (lead.agen_aktif === "pemilik") return; // saat diambil alih, pesan sudah diteruskan ke pemilik
  const sumber = lead.sumber === "manual" ? "Manual" : "Telegram";
  antrekanJob(sid, "kirim_pemilik", {
    teks: `Chat dari ${lead.nama} (${sumber}):\n${teks.slice(0, 500)}`,
    tombol: [tombolBalas(lead)],
  }, db);
}

function tombolTerakhir(leadId: number, db: Db): Tombol[][] {
  const rows = db.prepare("SELECT tombol_json FROM messages WHERE lead_id = ? AND arah = 'keluar' AND tombol_json IS NOT NULL ORDER BY id DESC LIMIT 10")
    .all(leadId) as { tombol_json: string }[];
  return rows.map((r) => JSON.parse(r.tombol_json) as Tombol[]);
}

/** Teks tombol yang ditekan pembeli, supaya pilihannya tercatat jelas di percakapan (misalnya nama mobil). */
export function teksTombol(leadId: number, data: string, db: Db = getDb()): string {
  for (const daftar of tombolTerakhir(leadId, db)) {
    const cocok = daftar.find((t) => t.data === data);
    if (cocok) return cocok.teks;
  }
  const lead = ambilLead(leadId, db);
  return labelAksi(data, [], lead ? zonaLead(lead, db) : undefined);
}

/** Tombol keyboard Telegram mengirim teksnya sebagai pesan biasa; cocokkan dengan tombol terbaru untuk lead ini. */
export function cocokkanTombol(leadId: number, teks: string, db: Db = getDb()): string | null {
  const normal = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const dicari = normal(teks);
  for (const daftar of tombolTerakhir(leadId, db).slice(0, 5)) {
    const cocok = daftar.find((t) => POLA_AKSI.test(t.data) && normal(t.teks) === dicari);
    if (cocok) return cocok.data;
  }
  return null;
}

/** Memberi tahu pemilik lewat Telegram (bila tertaut) bahwa pembeli butuh jawaban langsung. */
export function beriTahuPemilik(lead: Lead, pertanyaan: string, db: Db) {
  antrekanJob(lead.showroom_id, "kirim_pemilik", {
    teks: `Pembeli membutuhkan jawaban pemilik.\nNama: ${lead.nama}\nSumber: ${lead.sumber}\nPertanyaan: ${pertanyaan.slice(0, 500)}`,
    tombol: [tombolBalas(lead)],
  }, db);
}

async function kirimVideo(lead: Lead, car: Car, db: Db, pengantar?: string) {
  const video = videoDisetujui(car.id, db);
  if (!video) {
    simpanPesanKeluar(lead, {
      pengirim: "dimas", lampiran: gambarMobil(car.id, db), tombol: tombolMobil(car),
      isi: `Mohon maaf, Bapak/Ibu, video ${namaMobilPendek(car)} belum tersedia. Berikut foto dan rincian mobilnya.\n\n${detailMobil(car)}\n\nBapak/Ibu juga dapat melihat mobil ini langsung di showroom.`,
    }, db);
    return false;
  }
  simpanPesanKeluar(lead, {
    pengirim: "dimas", isi: pengantar ?? `Berikut video ${namaMobilPendek(car)}, Bapak/Ibu.`, lampiran: video.path_atau_isi,
    tombol: tombolMobil(car),
  }, db);
  catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "kirim_video", ringkasan: `Mengirim video ${namaMobilPendek(car)} kepada ${lead.nama}`, ref_id: lead.id }, db);
  return true;
}

export const MAKS_MEDIA_BAGIAN = 3;
/** Interior dan dasbor saling melengkapi; bagian lain hanya labelnya sendiri. */
const LABEL_TERKAIT: Record<Bagian, LabelKlip[]> = {
  interior: ["interior", "dasbor"], dasbor: ["dasbor", "interior"], depan: ["depan"], samping: ["samping"], belakang: ["belakang"], mesin: ["mesin"],
};

/** Foto/klip asli untuk bagian yang diminta, maksimal 3. Jenis yang diminta didahulukan; bila "semua", foto dan video diselang-seling. */
export function mediaBagian(carId: number, bagian: Bagian[], jenis: JenisMedia, db: Db = getDb(), maks = MAKS_MEDIA_BAGIAN): CarMedia[] {
  const semua = db.prepare("SELECT * FROM car_media WHERE car_id = ? ORDER BY urutan, id").all(carId) as CarMedia[];
  const hasil: CarMedia[] = [];
  for (const b of bagian) {
    const cocok = LABEL_TERKAIT[b].flatMap((label) => semua.filter((m) => m.label === label));
    const video = cocok.filter((m) => m.jenis === "video");
    const foto = cocok.filter((m) => m.jenis === "foto");
    const urut = jenis === "video" ? [...video, ...foto] : jenis === "foto" ? [...foto, ...video]
      : Array.from({ length: Math.max(video.length, foto.length) }, (_, i) => [video[i], foto[i]]).flat().filter((m): m is CarMedia => !!m);
    for (const m of urut) if (!hasil.some((h) => h.id === m.id)) hasil.push(m);
  }
  return hasil.slice(0, maks);
}

function teksJenis(media: { jenis: "foto" | "video" }[] | JenisMedia): string {
  const jenis = typeof media === "string" ? media : media.every((m) => m.jenis === "foto") ? "foto" : media.every((m) => m.jenis === "video") ? "video" : "semua";
  return jenis === "semua" ? "foto dan video" : jenis;
}

/** Mengirim foto/klip bagian yang diminta. Bila belum ada, menjawab jujur dan meminta pemilik mengirimkannya dari Telegram. */
export async function kirimBagian(lead: Lead, car: Car, bagian: Bagian[], jenis: JenisMedia, db: Db) {
  const nama = bagian.map((b) => NAMA_BAGIAN[b]).join(" dan ");
  const media = mediaBagian(car.id, bagian, jenis, db);
  if (media.length) {
    media.forEach((m, i) => {
      const isi = i === 0
        ? `Baik, Bapak/Ibu. Berikut ${teksJenis(media)} bagian ${nama} ${namaMobilPendek(car)}.\n\n${LABEL_KLIP_TAMPIL[m.label]}`
        : LABEL_KLIP_TAMPIL[m.label];
      simpanPesanKeluar(lead, { pengirim: "dimas", isi, lampiran: m.path, tombol: i === media.length - 1 ? tombolMobil(car) : undefined }, db);
    });
    catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "kirim_media_bagian", ringkasan: `Mengirim ${media.length} ${teksJenis(media)} bagian ${nama} ${namaMobilPendek(car)} kepada ${lead.nama}`, ref_id: lead.id }, db);
    return true;
  }
  simpanPesanKeluar(lead, {
    pengirim: "dimas", tombol: tombolMobil(car),
    isi: `Mohon maaf, Bapak/Ibu, ${teksJenis(jenis)} bagian ${nama} ${namaMobilPendek(car)} belum tersedia.\n\nPemilik showroom akan segera mengirimkannya melalui chat ini.`,
  }, db);
  perbaruiLead(lead.id, { perlu_pemilik: 1 }, db);
  const sumber = lead.sumber === "manual" ? "Manual" : "Telegram";
  antrekanJob(lead.showroom_id, "kirim_pemilik", {
    teks: `Permintaan dari ${lead.nama} (${sumber}):\n${teksJenis(jenis)} bagian ${nama} ${namaMobilPendek(car)} belum tersedia.\n\n` +
      "Tekan Kirim foto/video, lalu kirim dari HP Anda. Berkas akan diteruskan ke pembeli dan disimpan ke data mobil.",
    tombol: [{ teks: "Kirim foto/video", data: `km:${kodeLead(lead)}:${car.id}:${bagian[0]}` }, tombolBalas(lead)],
  }, db);
  catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "perlu_pemilik", ringkasan: `${lead.nama} meminta ${teksJenis(jenis)} bagian ${nama} ${namaMobilPendek(car)}; diteruskan ke pemilik`, ref_id: lead.id }, db);
  return false;
}

/** Mobil yang sudah terjual tidak bisa dijadwalkan: Dimas menyampaikan statusnya dan menawarkan mobil pengganti. */
function tolakJadwalTerjual(lead: Lead, car: Car, db: Db) {
  simpanPesanKeluar(lead, pesanMobilTidakTersedia(car, db), db);
  perbaruiLead(lead.id, { agen_aktif: "dimas" }, db);
  catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "mobil_terjual", ringkasan: `${lead.nama} ingin menjadwalkan ${namaMobilPendek(car)} yang sudah terjual; ditawarkan mobil pengganti`, ref_id: lead.id }, db);
}

export async function tawarkanJadwal(lead: Lead, car: Car | undefined, db: Db) {
  if (car?.status === "terjual" && car.dipesan_oleh !== lead.id) return tolakJadwalTerjual(lead, car, db);
  const showroom = ambilShowroom(lead.showroom_id, db);
  const slot = slotKunjungan(new Date(), showroom);
  simpanPesanKeluar(lead, { pengirim: "sinta", isi: pesanTawarJadwal(car, showroom), tombol: tombolSlot(slot, showroom.zona_waktu) }, db);
  perbaruiLead(lead.id, { agen_aktif: "sinta" }, db);
  catatAktivitas(lead.showroom_id, { agen: "sinta", aksi: "tawarkan_jadwal", ringkasan: `Menawarkan ${slot.length} jadwal kunjungan kepada ${lead.nama}`, ref_id: lead.id }, db);
}

/** Mencatat jadwal kunjungan yang sudah valid (dari tombol slot maupun waktu bebas yang diketik pembeli). */
function catatJadwal(lead: Lead, car: Car | undefined, waktu: Date, showroom: Showroom, db: Db) {
  if (car?.status === "terjual" && car.dipesan_oleh !== lead.id) return tolakJadwalTerjual(lead, car, db);
  const ada = db.prepare("SELECT id FROM appointments WHERE lead_id = ? AND waktu_kunjungan = ? AND status = 'terjadwal'").get(lead.id, waktu.toISOString()) as { id: number } | undefined;
  // Satu pembeli satu jadwal aktif: jadwal lama yang belum lewat otomatis diganti (alur "Ubah jadwal").
  const lama = db.prepare("SELECT id, waktu_kunjungan FROM appointments WHERE lead_id = ? AND status = 'terjadwal' AND waktu_kunjungan > ? AND waktu_kunjungan != ? ORDER BY waktu_kunjungan")
    .all(lead.id, new Date().toISOString(), waktu.toISOString()) as { id: number; waktu_kunjungan: string }[];
  if (lama.length) db.prepare(`UPDATE appointments SET status = 'batal' WHERE id IN (${lama.map(() => "?").join(",")})`).run(...lama.map((a) => a.id));
  const apptId = ada?.id ?? Number(db.prepare("INSERT INTO appointments(showroom_id, lead_id, car_id, waktu_kunjungan, status, dibuat_pada) VALUES (?, ?, ?, ?, 'terjadwal', ?)")
    .run(lead.showroom_id, lead.id, car?.id ?? null, waktu.toISOString(), sekarangIso()).lastInsertRowid);
  const jadwalLama = lama[0] ? new Date(lama[0].waktu_kunjungan) : undefined;
  perbaruiLead(lead.id, { status: "dijadwalkan", agen_aktif: "sinta", perlu_pemilik: 0 }, db);
  simpanPesanKeluar(lead, { pengirim: "sinta", isi: pesanKonfirmasi(waktu, car, showroom, jadwalLama), tombol: tombolJadwalAktif(apptId) }, db);
  const kapan = formatTanggalJam(waktu, showroom.zona_waktu);
  catatAktivitas(lead.showroom_id, { agen: "sinta", aksi: jadwalLama ? "jadwal_diubah" : "jadwal_dibuat", ringkasan: `${lead.nama} ${jadwalLama ? "mengubah jadwal ke" : "dijadwalkan"} ${kapan}`, ref_id: lead.id }, db);
  antrekanJob(lead.showroom_id, "kirim_pemilik", {
    teks: jadwalLama
      ? `Jadwal kunjungan diubah: ${lead.nama}, dari ${formatTanggalJam(jadwalLama, showroom.zona_waktu)} menjadi ${kapan}${car ? `, ${namaMobilPendek(car)}` : ""}.`
      : `Jadwal kunjungan baru: ${lead.nama}, ${kapan}${car ? `, ${namaMobilPendek(car)}` : ""}.`,
  }, db);
}

/** Jadwal aktif milik pembeli ini (untuk tombol Ubah/Batalkan jadwal). */
function jadwalPembeli(lead: Lead, apptId: number, db: Db): { id: number; waktu_kunjungan: string; car_id: number | null; status: string } | undefined {
  return db.prepare("SELECT id, waktu_kunjungan, car_id, status FROM appointments WHERE id = ? AND lead_id = ? AND showroom_id = ?")
    .get(apptId, lead.id, lead.showroom_id) as { id: number; waktu_kunjungan: string; car_id: number | null; status: string } | undefined;
}

/** Mencoba mengenali waktu kunjungan bebas yang diketik pembeli; mengembalikan true bila sudah ditangani. */
function tanganiWaktuBebas(lead: Lead, car: Car | undefined, teks: string, showroom: Showroom, db: Db, sekarang = new Date()): boolean {
  const hasil = bacaWaktuKunjungan(teks, sekarang, showroom);
  if (hasil.status === "tidak_dikenali") return false;
  if (hasil.status === "valid") {
    catatJadwal(lead, car, hasil.waktu, showroom, db);
    return true;
  }
  let slot = slotKunjungan(sekarang, showroom);
  let alasan: string;
  if (hasil.status === "di_luar_jam_buka") {
    // Tawarkan jam terdekat yang masih buka sebagai pilihan pertama.
    const terdekat = jamTerdekat(hasil.waktu, sekarang, showroom);
    slot = [terdekat, ...slot.filter((s) => s.getTime() !== terdekat.getTime())].slice(0, 4);
    alasan = `Mohon maaf, Bapak/Ibu, waktu ${formatTanggalJam(hasil.waktu, showroom.zona_waktu)} berada di luar jam buka kami (${showroom.jam_buka}). ` +
      `Jam terdekat yang tersedia adalah ${labelSlot(terdekat, showroom.zona_waktu)}. Silakan pilih jadwal berikut atau tuliskan jam lain.`;
  } else {
    alasan = `Mohon maaf, Bapak/Ibu, waktu ${formatTanggalJam(hasil.waktu, showroom.zona_waktu)} sudah terlewat. Silakan pilih jadwal berikut atau tuliskan waktu lain.`;
  }
  perbaruiLead(lead.id, { agen_aktif: "sinta" }, db);
  simpanPesanKeluar(lead, { pengirim: "sinta", isi: alasan, tombol: tombolSlot(slot, showroom.zona_waktu) }, db);
  catatAktivitas(lead.showroom_id, { agen: "sinta", aksi: "waktu_tidak_valid", ringkasan: `${lead.nama} menyebut waktu ${hasil.status === "di_luar_jam_buka" ? "di luar jam buka" : "yang sudah lewat"}; Sinta menawarkan jadwal lain`, ref_id: lead.id }, db);
  return true;
}

/**
 * Niat tambahan dalam pesan yang sama, misalnya "bisa kurang? kalau kredit DP 40 juta cicilannya berapa?":
 * setelah balasan utama, Fajar langsung menghitung cicilan dan/atau Sinta menawarkan jadwal.
 */
async function tanganiNiatLanjutan(lead: Lead, car: Car | undefined, teks: string, niat: Niat[], showroom: Showroom, db: Db, sudah: Niat[]) {
  if (niat.includes("kredit") && !sudah.includes("kredit") && car) {
    const uangMuka = bacaUangMuka(teks, car.harga);
    const kini = ambilLead(lead.id, db)!;
    perbaruiLead(lead.id, { agen_aktif: "fajar" }, db);
    if (uangMuka == null) simpanPesanKeluar(kini, pesanTanyaUangMuka(car), db);
    else await buatSimulasi(kini, car, uangMuka, showroom, db);
  }
  if (niat.includes("jadwal") && !sudah.includes("jadwal")) {
    const kini = ambilLead(lead.id, db)!;
    if (!tanganiWaktuBebas(kini, car, teks, showroom, db)) await tawarkanJadwal(kini, car, db);
  }
}

/** Pesan pembeli berikutnya setelah Dimas menanyakan data mobil lama untuk tukar tambah. */
function balasanDataTukarTambah(riwayat: { arah: string; pengirim: string; isi: string; id: number }[], idMasuk: number): boolean {
  const sebelum = [...riwayat].reverse().find((m) => m.id < idMasuk && m.arah === "keluar" && m.pengirim !== "pemilik");
  return !!sebelum?.isi.startsWith(PEMBUKA_TUKAR_TAMBAH);
}

/** Awalan catatan kiriman media pembeli ("[Mengirim foto] caption") dibuang agar caption dibaca seperti pesan biasa. */
export function teksTanpaPenandaMedia(isi: string): string {
  return isi.replace(/^\[Mengirim [^\]]*\]\s*/, "").trim();
}

/**
 * Balasan Dimas untuk pesan masuk (dijalankan worker).
 * `paksa`: tetap membalas walau sudah ada balasan sesudah pesan terakhir (misalnya caption foto pembeli setelah tanda terima kiriman).
 */
export async function balasPesan(leadId: number, db: Db = getDb(), opsi: { paksa?: boolean } = {}) {
  const lead = ambilLead(leadId, db);
  if (!lead) return;
  if (lead.agen_aktif === "pemilik") return; // pemilik sedang mengambil alih
  const riwayat = pesanLead(leadId, db);
  const terakhir = [...riwayat].reverse().find((m) => m.arah === "masuk");
  if (!terakhir) return;
  const sudahDibalas = riwayat.some((m) => m.id > terakhir.id && m.arah === "keluar" && m.pengirim !== "pemilik");
  if (sudahDibalas && !opsi.paksa) return;
  const batas = cekBatasPesan(leadId, db);
  if (batas === "abaikan") return;
  if (batas === "peringatkan") {
    simpanPesanKeluar(lead, { pengirim: "dimas", isi: PESAN_BATAS }, db);
    return;
  }
  const showroom = ambilShowroom(lead.showroom_id, db);
  const semuaMobil = daftarMobil(lead.showroom_id, db);
  const stokAktif = semuaMobil.filter((c) => c.status === "tersedia" || c.status === "dipesan");
  const teks = teksTanpaPenandaMedia(terakhir.isi);
  if (!teks) return;
  const mobilDisebut = cariSemuaMobilDariTeks(teks, semuaMobil);
  const car = mobilDisebut.length === 1
    ? mobilDisebut[0]
    : mobilDisebut.length === 0 && lead.car_id_diminati
      ? ambilMobil(lead.car_id_diminati, db)
      : undefined;
  const niat = kenaliNiat(teks);

  // Pembeli menjawab pertanyaan data mobil lama untuk tukar tambah: teruskan ke pemilik untuk ditaksir.
  const niatLain = niat.some((n) => n !== "lainnya" && n !== "tersedia" && n !== "harga" && n !== "km" && n !== "pajak" && n !== "tukar_tambah")
    || ((niat.includes("tersedia") || niat.includes("harga")) && teks.includes("?") && mobilDisebut.length > 0);
  if (balasanDataTukarTambah(riwayat, terakhir.id) && !niatLain) {
    perbaruiLead(lead.id, { perlu_pemilik: 1 }, db);
    simpanPesanKeluar(lead, {
      pengirim: "dimas",
      isi: `Terima kasih, Bapak/Ibu. Data mobil lama Bapak/Ibu sudah kami teruskan kepada pemilik showroom untuk ditaksir. Pemilik akan membalas langsung di chat ini pada jam operasional showroom (${showroom.jam_buka}).`,
      tombol: car ? tombolMobil(car) : TOMBOL_UMUM,
    }, db);
    beriTahuPemilik(lead, `(data mobil lama untuk tukar tambah) ${teks}`, db);
    catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "tukar_tambah", ringkasan: `${lead.nama} mengirim data mobil lama untuk tukar tambah; diteruskan ke pemilik`, ref_id: lead.id }, db);
    return;
  }

  const keputusan = putuskanCadangan(teks, { car, showroom, stok: stokAktif, mobilDisebut });
  if (car && car.status !== "terjual" && keputusan.jenis !== "rekomendasi" && niat.some((n) => n !== "salam" && n !== "lokasi")) tandaiTertarik(lead, car.id, db);
  const leadKini = ambilLead(leadId, db)!;
  const peminatLain = car ? infoPeminatLain(car, lead.id, showroom.zona_waktu, db) : null;

  // Pembeli membalas langsung pertanyaan uang muka Fajar (misalnya "50 juta" atau "35%").
  if (lead.agen_aktif === "fajar" && car && !niat.includes("nego") && !niat.includes("jadwal") && !niat.includes("lokasi")) {
    const dpLangsung = bacaUangMuka(teks, car.harga, false);
    if (dpLangsung != null) {
      await buatSimulasi(leadKini, car, dpLangsung, showroom, db);
      return;
    }
  }

  // Pembeli mengetik waktu kunjungan sendiri saat Sinta aktif (misalnya "besok jam 3 sore" atau "hari ini jam 15.00").
  if (lead.agen_aktif === "sinta" && !niat.includes("nego") && !niat.includes("kredit") && !niat.includes("lokasi") && keputusan.jenis !== "rekomendasi") {
    if (tanganiWaktuBebas(leadKini, car, teks, showroom, db)) return;
  }

  // Mobil sedang dipesan pembeli lain atau sudah terjual: sampaikan statusnya dengan jujur lalu tawarkan mobil pengganti yang tersedia.
  const tanyaMobil = keputusan.jenis === "jawab" || (keputusan.jenis === "pemilik" && (niat.includes("tersedia") || niat.includes("harga")));
  const mintaMobilTerjual = car?.status === "terjual" && (keputusan.jenis === "video" || keputusan.jenis === "media_bagian" || keputusan.jenis === "ke_fajar");
  if (car && car.status !== "tersedia" && car.dipesan_oleh !== lead.id && (tanyaMobil || mintaMobilTerjual)) {
    simpanPesanKeluar(leadKini, pesanMobilTidakTersedia(car, db), db);
    catatAktivitas(lead.showroom_id, {
      agen: "dimas", aksi: "mobil_pengganti", ref_id: lead.id,
      ringkasan: `${lead.nama} menanyakan ${namaMobilPendek(car)} yang ${car.status === "terjual" ? "sudah terjual" : "sedang dipesan"}; ditawarkan mobil pengganti`,
    }, db);
    return;
  }

  switch (keputusan.jenis) {
    case "tolak_nego":
      // Tawar-menawar adalah keputusan pemilik: tandai "perlu pemilik" dan kirim pemberitahuan agar tidak terlewat.
      perbaruiLead(lead.id, { perlu_pemilik: 1 }, db);
      simpanPesanKeluar(leadKini, {
        pengirim: "dimas", isi: keputusan.pesan,
        tombol: car ? [{ teks: "Jadwalkan kunjungan", data: `j:${car.id}` }, TOMBOL_MOBIL_LAIN]
          : keputusan.mobilCocok?.length ? [...tombolPilihMobil(keputusan.mobilCocok, MOBIL_PER_HALAMAN), TOMBOL_MOBIL_LAIN] : [TOMBOL_MOBIL_LAIN],
      }, db);
      beriTahuPemilik(leadKini, car ? `(menawar harga ${namaMobilPendek(car)}) ${teks}` : `(menawar harga) ${teks}`, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "tolak_nego", ringkasan: `${lead.nama} menawar harga${car ? ` ${namaMobilPendek(car)}` : ""}; diteruskan ke pemilik`, ref_id: lead.id }, db);
      // Pertanyaan ganda: kredit dan/atau jadwal di pesan yang sama tetap dijawab.
      await tanganiNiatLanjutan(leadKini, car, teks, niat, showroom, db, []);
      return;
    case "tukar_tambah":
      perbaruiLead(lead.id, { perlu_pemilik: 1, catatan: [lead.catatan, "Ingin tukar tambah."].filter(Boolean).join(" ").slice(0, 500) }, db);
      simpanPesanKeluar(leadKini, { pengirim: "dimas", isi: keputusan.pesan, tombol: car ? tombolMobil(car) : TOMBOL_UMUM }, db);
      beriTahuPemilik(leadKini, `(tukar tambah${car ? ` untuk ${namaMobilPendek(car)}` : ""}) ${teks}`, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "tukar_tambah", ringkasan: `${lead.nama} menanyakan tukar tambah; diteruskan ke pemilik`, ref_id: lead.id }, db);
      return;
    case "syarat_kredit": {
      // Syarat kredit dijawab Fajar tanpa tombol uang muka; bila pembeli juga menyebut nominal DP, simulasi langsung dihitung.
      if (keputusan.khusus) {
        perbaruiLead(lead.id, { perlu_pemilik: 1 }, db);
        beriTahuPemilik(leadKini, `(pertanyaan khusus kredit) ${teks}`, db);
      }
      const tombol: Tombol[] = car
        ? [{ teks: "Simulasi kredit", data: `k:${car.id}` }, ...(keputusan.khusus ? [] : [{ teks: "Tanyakan ke pemilik", data: "tp" }]), TOMBOL_MOBIL_LAIN]
        : [...(keputusan.khusus ? [] : [{ teks: "Tanyakan ke pemilik", data: "tp" }]), TOMBOL_DAFTAR_MOBIL];
      simpanPesanKeluar(leadKini, { pengirim: "fajar", isi: keputusan.pesan, tombol }, db);
      catatAktivitas(lead.showroom_id, { agen: "fajar", aksi: "syarat_kredit", ringkasan: `Menjelaskan syarat umum kredit kepada ${lead.nama}${keputusan.khusus ? "; pertanyaan khusus diteruskan ke pemilik" : ""}`, ref_id: lead.id }, db);
      const uangMuka = car ? bacaUangMuka(teks, car.harga) : null;
      if (car && uangMuka != null) await buatSimulasi(ambilLead(leadId, db)!, car, uangMuka, showroom, db);
      return;
    }
    case "ke_fajar": {
      const uangMuka = bacaUangMuka(teks, car!.harga);
      perbaruiLead(lead.id, { agen_aktif: "fajar" }, db);
      if (uangMuka == null) {
        simpanPesanKeluar(leadKini, pesanTanyaUangMuka(car!), db);
        catatAktivitas(lead.showroom_id, { agen: "fajar", aksi: "tanya_uang_muka", ringkasan: `Menanyakan uang muka kepada ${lead.nama}`, ref_id: lead.id }, db);
      } else {
        await buatSimulasi(leadKini, car!, uangMuka, showroom, db);
      }
      await tanganiNiatLanjutan(leadKini, car, teks, niat, showroom, db, ["kredit"]);
      return;
    }
    case "ke_sinta":
      if (tanganiWaktuBebas(leadKini, car, teks, showroom, db)) return;
      await tawarkanJadwal(leadKini, car, db);
      return;
    case "lokasi":
      // Alamat + tautan Google Maps; pin lokasi Telegram dikirim bila titik lokasi showroom sudah diatur di Pengaturan.
      simpanPesanKeluar(leadKini, { pengirim: "dimas", isi: keputusan.pesan, lampiran: lampiranLokasi(showroom), tombol: car ? tombolMobil(car) : [TOMBOL_MOBIL_LAIN] }, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "kirim_lokasi", ringkasan: `Mengirim alamat dan peta lokasi showroom kepada ${lead.nama}`, ref_id: lead.id }, db);
      return;
    case "video":
      await kirimVideo(leadKini, car!, db);
      return;
    case "media_bagian":
      await kirimBagian(leadKini, car!, keputusan.bagian, keputusan.media, db);
      return;
    case "pilih_mobil": {
      // Bila pembeli menyebut beberapa mobil, tawarkan mobil-mobil itu saja; bila belum jelas, tawarkan mobil terbaru.
      const daftar = keputusan.mobilCocok?.length
        ? { pengirim: "dimas" as const, isi: `${keputusan.pesan}\n\nNama dan harga di gambar sama dengan tulisan di tombol.`, lampiran: await kolaseMobil(keputusan.mobilCocok.slice(0, MOBIL_PER_HALAMAN), db),
          tombol: [...tombolPilihMobil(keputusan.mobilCocok, MOBIL_PER_HALAMAN), TOMBOL_MOBIL_LAIN] }
        : await pesanDaftarMobil(lead.showroom_id, `${keputusan.pesan}\n\nNama dan harga di gambar sama dengan tulisan di tombol.`, 3, db);
      simpanPesanKeluar(leadKini, daftar, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "balas_chat", ringkasan: `Meminta ${lead.nama} memilih mobil`, mode: null, ref_id: lead.id }, db);
      return;
    }
    case "pilih_unit": {
      simpanPesanKeluar(leadKini, {
        pengirim: "dimas", isi: keputusan.pesan, lampiran: await kolaseMobil(keputusan.mobilCocok.slice(0, MOBIL_PER_HALAMAN), db),
        tombol: [...tombolPilihMobil(keputusan.mobilCocok, MOBIL_PER_HALAMAN), TOMBOL_MOBIL_LAIN],
      }, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "pilih_unit", ringkasan: `Meminta ${lead.nama} memilih 1 dari ${keputusan.mobilCocok.length} unit ${keputusan.mobilCocok[0].model}`, ref_id: lead.id }, db);
      return;
    }
    case "salam": {
      // Sapaan dibalas langsung (tanpa menunggu Copilot) beserta tombol cepat agar pembeli tidak bingung mau mengetik apa.
      const tombol: Tombol[] = car
        ? [{ teks: `Rincian ${namaMobilPendek(car)}`.slice(0, 60), data: `m:${car.id}` }, TOMBOL_DAFTAR_MOBIL, TOMBOL_LOKASI]
        : TOMBOL_UMUM;
      simpanPesanKeluar(leadKini, { pengirim: "dimas", isi: keputusan.pesan, tombol }, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "balas_chat", ringkasan: `Membalas sapaan ${lead.nama}`, ref_id: lead.id }, db);
      return;
    }
    case "rekomendasi": {
      let pesan = keputusan.pesan;
      let mode: "copilot" | "cadangan" = "cadangan";
      if (stokAktif.length) {
        try {
          const jawaban = await copilotTeks(INSTRUKSI_DIMAS, inputCopilotDimas(teks, car, showroom, lead,
            riwayat.slice(-7, -1).map((m) => ({ dari: m.arah === "masuk" ? "pembeli" : m.pengirim, isi: m.isi.slice(0, 300) })),
            getSetelan(lead.showroom_id, "dimas_catatan", db), stokAktif, peminatLain));
          const cek = periksaJawabanCopilot(jawaban, car, semuaMobil);
          if (cek.ok) { pesan = cek.pesan; mode = "copilot"; }
        } catch { /* mode cadangan */ }
      }
      const disebutBalasan = cariSemuaMobilDariTeks(pesan, stokAktif);
      const kandidat = disebutBalasan.length ? disebutBalasan : keputusan.mobilCocok;
      const adaTersedia = stokAktif.some((c) => c.status === "tersedia");
      const tombol: Tombol[] = adaTersedia
        ? [...tombolPilihMobil(kandidat, 4), TOMBOL_MOBIL_LAIN]
        : [{ teks: "Bagikan nomor telepon", data: "__kontak" }];
      simpanPesanKeluar(leadKini, { pengirim: "dimas", isi: pesan, tombol }, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "rekomendasi", ringkasan: `Merekomendasikan ${kandidat.length} mobil untuk ${lead.nama}`, mode, ref_id: lead.id }, db);
      return;
    }
    default: {
      // Pertanyaan informasi: Copilot menulis jawaban dari seluruh data stok; cadangan memakai templat.
      let pesan: string | null = null;
      let mode: "copilot" | "cadangan" = "cadangan";
      let perluPemilik = keputusan.jenis === "pemilik";
      try {
        const jawaban = await copilotTeks(INSTRUKSI_DIMAS, inputCopilotDimas(teks, car, showroom, lead,
          riwayat.slice(-7, -1).map((m) => ({ dari: m.arah === "masuk" ? "pembeli" : m.pengirim, isi: m.isi.slice(0, 300) })),
          getSetelan(lead.showroom_id, "dimas_catatan", db), stokAktif, peminatLain));
        const cek = periksaJawabanCopilot(jawaban, car, semuaMobil);
        if (cek.ok) { pesan = cek.pesan; mode = "copilot"; perluPemilik = false; }
        else if (cek.perluPemilik) { perluPemilik = true; mode = "copilot"; }
      } catch { /* mode cadangan */ }
      if (perluPemilik) {
        perbaruiLead(lead.id, { perlu_pemilik: 1 }, db);
        simpanPesanKeluar(leadKini, { pengirim: "dimas", isi: pesanPerluPemilik(showroom), tombol: car ? tombolMobil(car) : [TOMBOL_MOBIL_LAIN, TOMBOL_LOKASI] }, db);
        beriTahuPemilik(leadKini, teks, db);
        catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "perlu_pemilik", ringkasan: `Pertanyaan ${lead.nama} diteruskan ke pemilik`, mode, ref_id: lead.id }, db);
        return;
      }
      if (!pesan) pesan = keputusan.jenis === "jawab" ? keputusan.pesan : pesanPerluPemilik(showroom);
      // Pertanyaan ketersediaan/harga: beri tahu jujur bila sudah ada calon pembeli lain yang dijadwalkan melihat unit ini (tanpa identitasnya).
      if (car && (niat.includes("tersedia") || niat.includes("harga")) && !/pembeli lain|peminat lain/i.test(pesan)) {
        const catatan = catatanPeminatLain(car, lead.id, showroom.zona_waktu, db);
        if (catatan) pesan = `${pesan}\n\n${catatan}`;
      }
      const video = car ? videoDisetujui(car.id, db) : undefined;
      const lampiran = car && video && !sudahDikirim(lead.id, video.path_atau_isi, db) && keputusan.jenis === "jawab" && keputusan.butuhMobil
        ? video.path_atau_isi : null;
      const cocokBalasan = !car ? cariSemuaMobilDariTeks(pesan, stokAktif) : [];
      const tombolBalasan = car ? tombolMobil(car) : [...tombolPilihMobil(cocokBalasan, 4), TOMBOL_MOBIL_LAIN];
      simpanPesanKeluar(leadKini, { pengirim: "dimas", isi: pesan, lampiran, tombol: tombolBalasan }, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "balas_chat", ringkasan: `Membalas ${lead.nama}${car ? ` tentang ${namaMobilPendek(car)}` : ""}${lampiran ? " beserta video" : ""}`, mode, ref_id: lead.id }, db);
    }
  }
}

/** Teks yang dicatat sebagai pesan pembeli ketika menekan tombol. */
export function labelAksi(data: string, tombol: Tombol[] = [], zona?: string): string {
  const cocok = tombol.find((t) => t.data === data);
  if (cocok) return cocok.teks;
  if (data.startsWith("v:")) return "Lihat video";
  if (data.startsWith("k:")) return "Simulasi kredit";
  if (data.startsWith("j:")) return "Jadwalkan kunjungan";
  if (data.startsWith("bg:")) return "Foto/video dalam & mesin";
  if (data.startsWith("dp:")) return `Uang muka ${data.split(":")[2]}%`;
  if (data.startsWith("m:")) return "Memilih mobil";
  if (data.startsWith("s:")) return `Memilih jadwal ${formatTanggalJam(Number(data.slice(2)) * 60000, zona)}`;
  if (data === "sl") return "Pilih waktu lain";
  if (data === "lok") return "Alamat & telepon showroom";
  if (data === "tp") return "Tanyakan ke pemilik";
  if (data.startsWith("uj:")) return "Ubah jadwal";
  if (data.startsWith("bj:")) return "Batalkan jadwal";
  if (data.startsWith("wt:")) return "Ingatkan jika batal dipesan";
  if (data === "ml") return "Lihat mobil lain";
  if (data.startsWith("ml:")) return `Daftar mobil halaman ${data.slice(3)}`;
  return data;
}

export const POLA_AKSI = /^(v|k|j|m|bg|uj|bj|wt):\d{1,9}$|^dp:\d{1,9}:(15|20|25|30)$|^s:\d{6,10}$|^sl$|^lok$|^tp$|^ml(?::\d{1,4})?$/;

export function pesanDetailMobil(car: Car, catatan?: string | null): string {
  return `Baik, Bapak/Ibu. Berikut informasi mobil pilihan Bapak/Ibu.\n\n${detailMobil(car)}${catatan ? `\n\n${catatan}` : ""}\n\nSilakan pilih langkah berikutnya melalui tombol di bawah.`;
}

/** Menjalankan aksi tombol Telegram. */
export async function jalankanAksi(leadId: number, data: string, db: Db = getDb()) {
  const lead = ambilLead(leadId, db);
  if (!lead || !POLA_AKSI.test(data)) return;
  const showroom = ambilShowroom(lead.showroom_id, db);
  if (data === "ml" || data.startsWith("ml:")) {
    const halaman = data.startsWith("ml:") ? Number(data.slice(3)) || 1 : 1;
    const daftar = await pesanDaftarMobil(
      lead.showroom_id,
      "Baik, Bapak/Ibu. Berikut mobil yang tersedia di showroom kami. Silakan pilih salah satu melalui tombol di bawah untuk melihat rinciannya.",
      MOBIL_PER_HALAMAN,
      db,
      halaman,
    );
    simpanPesanKeluar(lead, { ...daftar, tombol: daftar.tombol?.filter((t) => t.data !== "ml") }, db);
    catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "daftar_mobil", ringkasan: `Mengirim daftar mobil tersedia (halaman ${halaman}) kepada ${lead.nama}`, ref_id: lead.id }, db);
    return;
  }
  if (data === "lok") {
    const car = lead.car_id_diminati ? ambilMobil(lead.car_id_diminati, db) : undefined;
    const isi = pesanLokasi(showroom, salamWaktu(Date.now(), showroom.zona_waktu));
    simpanPesanKeluar(lead, { pengirim: "dimas", isi, lampiran: lampiranLokasi(showroom), tombol: car ? tombolMobil(car) : [TOMBOL_MOBIL_LAIN] }, db);
    catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "kirim_lokasi", ringkasan: `Mengirim alamat dan peta lokasi showroom kepada ${lead.nama}`, ref_id: lead.id }, db);
    return;
  }
  if (data === "tp") {
    // Pembeli ingin pertanyaannya dijawab pemilik (misalnya hal khusus soal kredit).
    const pertanyaan = [...pesanLead(lead.id, db)].reverse().find((m) => m.arah === "masuk" && m.isi !== "Tanyakan ke pemilik")?.isi ?? "Pembeli meminta dihubungi pemilik.";
    perbaruiLead(lead.id, { perlu_pemilik: 1 }, db);
    const car = lead.car_id_diminati ? ambilMobil(lead.car_id_diminati, db) : undefined;
    simpanPesanKeluar(lead, { pengirim: "dimas", isi: pesanPerluPemilik(showroom), tombol: car ? tombolMobil(car) : [TOMBOL_MOBIL_LAIN, TOMBOL_LOKASI] }, db);
    beriTahuPemilik(lead, pertanyaan, db);
    catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "perlu_pemilik", ringkasan: `${lead.nama} meminta jawaban langsung dari pemilik`, ref_id: lead.id }, db);
    return;
  }
  const [jenis, a, b] = data.split(":");
  if (jenis === "wt") {
    daftarkanTunggu(lead, Number(a), db);
    return;
  }
  if (jenis === "uj" || jenis === "bj") {
    const appt = jadwalPembeli(lead, Number(a), db);
    const car = appt?.car_id ? ambilMobil(appt.car_id, db) : lead.car_id_diminati ? ambilMobil(lead.car_id_diminati, db) : undefined;
    const slot = slotKunjungan(new Date(), showroom);
    if (!appt || appt.status !== "terjadwal") {
      simpanPesanKeluar(lead, { pengirim: "sinta", isi: "Mohon maaf, Bapak/Ibu, jadwal tersebut sudah tidak aktif. Silakan pilih waktu kunjungan baru melalui tombol di bawah.", tombol: tombolSlot(slot, showroom.zona_waktu) }, db);
      perbaruiLead(lead.id, { agen_aktif: "sinta" }, db);
      return;
    }
    const kapan = formatTanggalJam(appt.waktu_kunjungan, showroom.zona_waktu);
    if (jenis === "uj") {
      perbaruiLead(lead.id, { agen_aktif: "sinta" }, db);
      simpanPesanKeluar(lead, {
        pengirim: "sinta",
        isi: `Baik, Bapak/Ibu. Jadwal saat ini: ${kapan}.\n\nSilakan pilih waktu baru melalui tombol di bawah, atau ketik langsung (misalnya "besok jam 3 sore"). Jadwal lama otomatis kami ganti setelah waktu baru dipilih.`,
        tombol: tombolSlot(slot, showroom.zona_waktu),
      }, db);
      catatAktivitas(lead.showroom_id, { agen: "sinta", aksi: "ubah_jadwal", ringkasan: `${lead.nama} ingin mengubah jadwal ${kapan}`, ref_id: lead.id }, db);
      return;
    }
    db.prepare("UPDATE appointments SET status = 'batal' WHERE id = ?").run(appt.id);
    const masihAda = db.prepare("SELECT 1 FROM appointments WHERE lead_id = ? AND status = 'terjadwal' LIMIT 1").get(lead.id);
    perbaruiLead(lead.id, { agen_aktif: "dimas", ...(masihAda || lead.status !== "dijadwalkan" ? {} : { status: "tertarik" as const }) }, db);
    simpanPesanKeluar(lead, {
      pengirim: "sinta",
      isi: `Baik, Bapak/Ibu. Jadwal kunjungan ${kapan} sudah kami batalkan. Bila ingin datang di waktu lain, silakan tekan Jadwalkan kunjungan kapan saja.`,
      tombol: car ? [{ teks: "Jadwalkan kunjungan", data: `j:${car.id}` }, TOMBOL_MOBIL_LAIN] : [TOMBOL_DAFTAR_MOBIL],
    }, db);
    antrekanJob(lead.showroom_id, "kirim_pemilik", { teks: `Jadwal kunjungan dibatalkan pembeli: ${lead.nama}, ${kapan}${car ? `, ${namaMobilPendek(car)}` : ""}.` }, db);
    catatAktivitas(lead.showroom_id, { agen: "sinta", aksi: "jadwal_batal", ringkasan: `${lead.nama} membatalkan jadwal ${kapan}`, ref_id: lead.id }, db);
    return;
  }
  if (jenis === "v" || jenis === "k" || jenis === "j" || jenis === "m" || jenis === "dp" || jenis === "bg") {
    const car = ambilMobil(Number(a), db);
    if (!car || car.showroom_id !== lead.showroom_id) return;
    // Mobil terjual (semua tombol) atau dipesan pembeli lain (tombol pilih mobil): status jujur + mobil pengganti.
    if (car.dipesan_oleh !== lead.id && (car.status === "terjual" || (car.status === "dipesan" && jenis === "m"))) {
      simpanPesanKeluar(lead, pesanMobilTidakTersedia(car, db, { foto: jenis === "m" }), db);
      if (car.status === "dipesan") tandaiTertarik(lead, car.id, db);
      catatAktivitas(lead.showroom_id, {
        agen: "dimas", aksi: "mobil_pengganti", ref_id: lead.id,
        ringkasan: `${lead.nama} memilih ${namaMobilPendek(car)} yang ${car.status === "terjual" ? "sudah terjual" : "sedang dipesan"}; ditawarkan mobil pengganti`,
      }, db);
      return;
    }
    tandaiTertarik(lead, car.id, db);
    const kini = ambilLead(leadId, db)!;
    if (jenis === "v") await kirimVideo(kini, car, db);
    if (jenis === "bg") await kirimBagian(kini, car, ["interior", "mesin"], "semua", db);
    if (jenis === "m") {
      // Selalu sertakan video iklan (atau foto) agar pembeli melihat mobil yang dipilihnya.
      const video = videoDisetujui(car.id, db);
      const lampiran = video?.path_atau_isi ?? gambarMobil(car.id, db);
      const catatan = catatanPeminatLain(car, lead.id, showroom.zona_waktu, db);
      simpanPesanKeluar(kini, { pengirim: "dimas", isi: pesanDetailMobil(car, catatan), lampiran, tombol: tombolMobil(car) }, db);
      catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "detail_mobil", ringkasan: `Mengirim detail ${namaMobilPendek(car)} kepada ${lead.nama}`, ref_id: lead.id }, db);
    }
    if (jenis === "k") {
      perbaruiLead(lead.id, { agen_aktif: "fajar" }, db);
      simpanPesanKeluar(kini, pesanTanyaUangMuka(car), db);
      catatAktivitas(lead.showroom_id, { agen: "fajar", aksi: "tanya_uang_muka", ringkasan: `Menanyakan uang muka kepada ${lead.nama}`, ref_id: lead.id }, db);
    }
    if (jenis === "dp") {
      const persen = Number(b);
      await buatSimulasi(kini, car, Math.round((car.harga * persen) / 100 / 1000) * 1000, showroom, db);
    }
    if (jenis === "j") await tawarkanJadwal(kini, car, db);
    return;
  }
  if (jenis === "s") {
    const waktu = slotValid(Number(a), new Date(), showroom);
    const car = lead.car_id_diminati ? ambilMobil(lead.car_id_diminati, db) : undefined;
    if (!waktu) {
      simpanPesanKeluar(lead, { pengirim: "sinta", isi: "Mohon maaf, Bapak/Ibu, waktu tersebut sudah tidak tersedia. Silakan pilih waktu berikut.", tombol: tombolSlot(slotKunjungan(new Date(), showroom), showroom.zona_waktu) }, db);
      return;
    }
    catatJadwal(lead, car, waktu, showroom, db);
    return;
  }
  if (jenis === "sl") {
    perbaruiLead(lead.id, { agen_aktif: "sinta", perlu_pemilik: 1, catatan: [lead.catatan, "Meminta waktu kunjungan lain."].filter(Boolean).join(" ") }, db);
    simpanPesanKeluar(lead, { pengirim: "sinta", isi: "Baik, Bapak/Ibu. Silakan tuliskan hari dan jam yang Bapak/Ibu inginkan (misalnya \"besok jam 3 sore\" atau \"hari ini jam 15.00\").", tombol: [TOMBOL_MOBIL_LAIN] }, db);
    beriTahuPemilik(lead, "Pembeli meminta waktu kunjungan lain.", db);
    catatAktivitas(lead.showroom_id, { agen: "sinta", aksi: "waktu_lain", ringkasan: `${lead.nama} meminta waktu kunjungan lain`, ref_id: lead.id }, db);
  }
}
