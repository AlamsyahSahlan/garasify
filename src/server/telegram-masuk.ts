import { randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { namaMobilPendek } from "@/lib/format";
import type { Car, Lead, Showroom, Tombol } from "@/lib/types";
import { salamWaktu } from "@/lib/waktu";
import { NAMA_APLIKASI } from "@/lib/merek";
import { bacaPemilik, bacaStart, kodePemilikBaru, type MasukanTelegram, type TipeMediaTelegram } from "@/lib/telegram-aturan";
import { type Bagian, detailMobil, kenaliNiat, NAMA_BAGIAN, TOMBOL_MOBIL_LAIN, TOMBOL_UMUM, tombolMobil } from "@/agents/dimas";
import { sapaNama } from "@/agents/gaya";
import { catatanPeminatLain, pesanMobilTidakTersedia } from "@/agents/antrean";
import { cekBatasPesan, cocokkanTombol, leadDariKode, mobilTerbaru, PESAN_BATAS, pesanDaftarMobil, pesanStokKosong, POLA_AKSI, teksTombol, tombolBalas, teruskanKePemilik } from "@/agents/percakapan";
import { getSetelan, sekarangIso, setSetelan, type Db } from "@/server/db";
import { gambarMobil } from "@/server/kolase";
import { pathDisk, pathRelatifMedia } from "@/server/media";
import { ambilLead, ambilMobil, antrekanJob, asetTerbaru, catatAktivitas, perbaruiLead, setujuiIklanTerbaru, simpanPesanKeluar, simpanPesanMasuk } from "@/server/repo";
import { durasiMedia } from "@/server/video";

export type KirimLangsung = (chatId: string, teks: string, tombol?: Tombol[]) => Promise<void>;

export function cariAtauBuatLead(sid: number, chatId: string, nama: string, username: string | null, db: Db): Lead {
  const ada = db.prepare("SELECT * FROM leads WHERE showroom_id = ? AND telegram_chat_id = ? ORDER BY id DESC LIMIT 1").get(sid, chatId) as Lead | undefined;
  if (ada) {
    if (username && ada.telegram_username !== username) perbaruiLead(ada.id, { telegram_username: username }, db);
    return ada;
  }
  const hasil = db.prepare(`INSERT INTO leads(showroom_id, nama, telegram_chat_id, telegram_username, sumber, status, agen_aktif, dibuat_pada)
    VALUES (?, ?, ?, ?, 'telegram', 'baru', 'dimas', ?)`).run(sid, nama, chatId, username, sekarangIso());
  const lead = ambilLead(Number(hasil.lastInsertRowid), db)!;
  catatAktivitas(sid, { agen: "dimas", aksi: "lead_baru", ringkasan: `Calon pembeli baru dari Telegram: ${nama}`, ref_id: lead.id }, db);
  return lead;
}

/** Mencatat pilihan tombol sebagai pesan pembeli (tampil di sisi kanan chat), lalu mengantre aksinya. */
function jalankanTombol(lead: Lead, data: string, teks: string, db: Db, messageId?: string) {
  simpanPesanMasuk(lead.id, teks, db, messageId);
  teruskanKePemilik(lead, teks, db);
  const batas = cekBatasPesan(lead.id, db);
  if (batas === "peringatkan") simpanPesanKeluar(lead, { pengirim: "dimas", isi: PESAN_BATAS }, db);
  if (batas !== "lanjut") return;
  antrekanJob(lead.showroom_id, "aksi", { lead_id: lead.id, data }, db);
}

/** Mengunduh berkas Telegram ke path tujuan (diisi pekerja latar; dipalsukan di tes). */
export type UnduhBerkas = (fileId: string, tujuan: string) => Promise<void>;
export type OpsiMasukan = { unduh?: UnduhBerkas };

/** Batas unduhan Bot API Telegram. */
const BATAS_UNDUH = 20 * 1024 * 1024;
const LAMA_KIRIM_MEDIA = 30 * 60 * 1000;
type StatusKirimMedia = { lead: number; car: number; bagian: Bagian; sampai: number };

/** Pemilik sedang mengirim foto/video untuk satu permintaan pembeli (setelah menekan "Kirim foto/video"). */
function bacaStatusMedia(sid: number, db: Db): StatusKirimMedia | null {
  const nilai = getSetelan(sid, "telegram_owner_kirim_media", db);
  if (!nilai) return null;
  try {
    const status = JSON.parse(nilai) as StatusKirimMedia;
    return status.sampai > Date.now() ? status : null;
  } catch {
    return null;
  }
}

/** Mengunduh foto/video pemilik, menyimpannya ke data mobil (bila bagiannya diketahui), lalu meneruskannya ke pembeli. */
async function teruskanMediaPemilik(m: Extract<MasukanTelegram, { jenis: "media" }> & { tipe: "foto" | "video" }, lead: Lead, car: Car | undefined, bagian: Bagian | null,
  db: Db, unduh: UnduhBerkas): Promise<string> {
  const rel = car ? pathRelatifMedia("unggahan", String(car.id), `tg-${Date.now()}-${randomBytes(3).toString("hex")}.${m.ekstensi}`)
    : pathRelatifMedia("unggahan", "pemilik", String(lead.showroom_id), `tg-${Date.now()}-${randomBytes(3).toString("hex")}.${m.ekstensi}`);
  const disk = pathDisk(rel);
  await mkdir(dirname(disk), { recursive: true });
  await unduh(m.fileId, disk);
  const simpan = !!(car && bagian);
  if (car && bagian) {
    const durasi = m.tipe === "video" ? await durasiMedia(disk).catch(() => null) : null;
    const { u } = db.prepare("SELECT COALESCE(MAX(urutan), -1) + 1 AS u FROM car_media WHERE car_id = ?").get(car.id) as { u: number };
    db.prepare("INSERT INTO car_media(showroom_id, car_id, jenis, label, path, durasi_detik, urutan) VALUES (?, ?, ?, ?, ?, ?, ?)").run(car.showroom_id, car.id, m.tipe, bagian, rel, durasi, u);
  }
  const ket = car && bagian ? `${m.tipe} bagian ${NAMA_BAGIAN[bagian]} ${namaMobilPendek(car)}` : m.tipe;
  simpanPesanKeluar(lead, { pengirim: "pemilik", isi: m.caption ?? `Berikut ${ket}, Bapak/Ibu.`, lampiran: rel }, db);
  perbaruiLead(lead.id, { perlu_pemilik: 0 }, db);
  catatAktivitas(lead.showroom_id, { agen: "dimas", aksi: "media_pemilik", ringkasan: `Pemilik mengirim ${ket} kepada ${lead.nama}${simpan ? " (disimpan ke data mobil)" : ""}`, ref_id: lead.id }, db);
  return ket;
}

const LABEL_MEDIA_PEMBELI: Record<TipeMediaTelegram, string> = {
  foto: "foto",
  video: "video",
  suara: "pesan suara",
  dokumen: "dokumen",
  stiker: "stiker",
};

/** Menyimpan kiriman media/stiker pembeli (mengunduh foto/video/suara <= 20 MB), membalas ramah, menandai perlu pemilik, dan memberi tahu pemilik. */
async function tanganiMediaPembeli(sid: number, lead: Lead, m: Extract<MasukanTelegram, { jenis: "media" }>, db: Db, unduh?: UnduhBerkas) {
  const batas = cekBatasPesan(lead.id, db);
  if (batas === "abaikan") return;
  if (batas === "peringatkan") {
    simpanPesanKeluar(lead, { pengirim: "dimas", isi: PESAN_BATAS }, db);
    return;
  }
  const label = LABEL_MEDIA_PEMBELI[m.tipe];
  let lampiran: string | null = null;
  const bolehUnduh = unduh && (m.tipe === "foto" || m.tipe === "video" || m.tipe === "suara") && (m.ukuran == null || m.ukuran <= BATAS_UNDUH);
  if (bolehUnduh) {
    const rel = pathRelatifMedia("unggahan", "pembeli", String(sid), `tg-${lead.id}-${Date.now()}-${randomBytes(3).toString("hex")}.${m.ekstensi}`);
    const disk = pathDisk(rel);
    try {
      await mkdir(dirname(disk), { recursive: true });
      await unduh(m.fileId, disk);
      lampiran = rel;
    } catch {
      lampiran = null;
    }
  }
  const detail = m.tipe === "suara" && m.durasi ? ` (${m.durasi} detik)`
    : m.tipe === "dokumen" && m.namaBerkas ? `: ${m.namaBerkas}`
    : "";
  const catatanUkuran = (m.tipe === "foto" || m.tipe === "video") && m.ukuran != null && m.ukuran > BATAS_UNDUH ? " (ukuran melebihi 20 MB)" : "";
  const isiMasuk = `[Mengirim ${label}${detail}${catatanUkuran}]${m.caption ? ` ${m.caption}` : ""}`;
  simpanPesanMasuk(lead.id, isiMasuk, db, String(m.messageId), lampiran);
  perbaruiLead(lead.id, { perlu_pemilik: 1 }, db);

  const car = lead.car_id_diminati ? ambilMobil(lead.car_id_diminati, db) : undefined;
  const labelKapital = label[0].toUpperCase() + label.slice(1);
  // Caption yang berisi pertanyaan/nama mobil tetap dijawab Dimas seperti pesan biasa (setelah tanda terima).
  const captionBermakna = !!m.caption && (/[a-z]{3,}.*\s+.*[a-z]{2,}/i.test(m.caption) || kenaliNiat(m.caption).some((n) => n !== "lainnya"));
  const contohMobil = mobilTerbaru(sid, db, 1)[0];
  const contohTanya = contohMobil ? `"${contohMobil.model} masih ada?"` : "\"Ada mobil matic di bawah 200 juta?\"";
  if (lead.agen_aktif !== "pemilik") {
    const isi = captionBermakna
      ? `Terima kasih, Bapak/Ibu. ${labelKapital} dari Bapak/Ibu sudah kami terima dan kami teruskan kepada pemilik showroom.`
      : m.tipe === "suara"
        ? `Terima kasih, Bapak/Ibu. Pesan suara dari Bapak/Ibu sudah kami terima dan akan didengarkan oleh pemilik showroom. ` +
          `Agar dapat kami jawab otomatis lebih cepat, Bapak/Ibu juga boleh mengetik pertanyaan singkat, misalnya ${contohTanya}`
        : m.tipe === "stiker"
          ? `Terima kasih, Bapak/Ibu. Kiriman Bapak/Ibu sudah kami terima dan kami teruskan kepada pemilik showroom. ` +
            `Silakan ketik pertanyaan singkat, misalnya ${contohTanya}, atau pilih tombol di bawah.`
          : `Terima kasih, Bapak/Ibu. ${labelKapital} dari Bapak/Ibu sudah kami terima dan sedang kami teruskan kepada pemilik showroom. ` +
            "Bila kiriman ini terkait tukar tambah atau mobil yang sedang dicari, mohon tuliskan keterangan singkatnya agar kami dapat membantu lebih cepat.";
    simpanPesanKeluar(lead, { pengirim: "dimas", isi, tombol: car ? tombolMobil(car) : TOMBOL_UMUM }, db);
  }
  const lampiranPemilik = lampiran && (m.tipe === "foto" || m.tipe === "video" || m.tipe === "suara") ? lampiran : undefined;
  antrekanJob(sid, "kirim_pemilik", {
    teks: `Pembeli mengirim ${label} (perlu diperiksa pemilik).\nNama: ${lead.nama}\nKiriman: ${isiMasuk.slice(0, 500)}`,
    ...(lampiranPemilik ? { lampiran: lampiranPemilik } : {}),
    tombol: [tombolBalas(lead)],
  }, db);
  catatAktivitas(sid, { agen: "dimas", aksi: "media_pembeli", ringkasan: `${lead.nama} mengirim ${label}; diteruskan ke pemilik`, ref_id: lead.id }, db);
  if (captionBermakna && lead.agen_aktif !== "pemilik") antrekanJob(sid, "balas_pesan", { lead_id: lead.id, paksa: true }, db);
}

/**
 * Menangani satu masukan Telegram yang sudah disaring untuk bot milik showroom `sid`.
 * Balasan ke pembeli lewat antrean pesan; balasan ke pemilik langsung.
 */
export async function prosesMasukan(sid: number, m: MasukanTelegram, db: Db, kirim: KirimLangsung, opsi: OpsiMasukan = {}): Promise<void> {
  const showroom = db.prepare("SELECT * FROM showroom WHERE id = ?").get(sid) as Showroom | undefined;
  if (!showroom) {
    if (m.jenis === "pesan" || m.jenis === "tombol") await kirim(m.chatId, "Mohon maaf, layanan showroom ini belum aktif. Silakan coba lagi nanti.");
    return;
  }
  const getSetting = (k: string) => getSetelan(sid, k, db);
  const setSetting = (k: string, v: string | null) => setSetelan(sid, k, v, db);
  const mobilIni = (id: number) => { const c = ambilMobil(id, db); return c && c.showroom_id === sid ? c : undefined; };
  const pemilik = getSetting("telegram_owner_chat_id");

  if (m.jenis === "pesan") {
    const kode = bacaPemilik(m.teks);
    if (kode) {
      const benar = getSetting("telegram_owner_link_code");
      if (benar && kode === benar) {
        setSetting("telegram_owner_chat_id", m.chatId);
        setSetting("telegram_owner_nama", m.nama);
        setSetting("telegram_owner_link_code", kodePemilikBaru());
        await kirim(m.chatId, `Akun Telegram Anda telah tertaut sebagai pemilik ${showroom.nama}. Laporan harian dan pemberitahuan pembeli akan dikirim ke sini.`);
      } else {
        await kirim(m.chatId, `Kode pemilik tidak sesuai. Periksa kode di halaman Pengaturan ${NAMA_APLIKASI}.`);
      }
      return;
    }
  }

  if (pemilik && m.chatId === pemilik) {
    if (m.jenis === "tombol") {
      const video = m.data.match(/^sv:(\d{1,9})$/);
      if (video) {
        const car = mobilIni(Number(video[1]));
        const disetujui = car ? setujuiIklanTerbaru(car.id, db) : false;
        await kirim(m.chatId, disetujui
          ? `Video iklan ${namaMobilPendek(car!)} sudah disetujui. Video ini akan dikirim kepada pembeli yang menanyakan mobil tersebut.`
          : "Tidak ada video baru yang menunggu persetujuan untuk mobil ini.");
        return;
      }
      const media = m.data.match(/^km:(\d{1,9}\.[0-9a-z]{1,10}):(\d{1,9}):([a-z]+)$/);
      const cocok = m.data.match(/^pb:(\d{1,9}\.[0-9a-z]{1,10})$/);
      const lead = media || cocok ? leadDariKode(sid, (media ?? cocok)![1], db) : undefined;
      const car = media ? mobilIni(Number(media[2])) : undefined;
      if (!lead || (media && (!car || !(media[3] in NAMA_BAGIAN)))) {
        await kirim(m.chatId, "Tombol ini sudah tidak berlaku karena data pembelinya sudah tidak ada. Gunakan tombol pada pesan yang lebih baru.");
        return;
      }
      if (media) {
        const bagian = media[3] as Bagian;
        setSetting("telegram_owner_kirim_media", JSON.stringify({ lead: lead.id, car: car!.id, bagian, sampai: Date.now() + LAMA_KIRIM_MEDIA } satisfies StatusKirimMedia));
        setSetting("telegram_owner_balas_lead", null);
        await kirim(m.chatId, `Silakan kirim foto atau video bagian ${NAMA_BAGIAN[bagian]} ${namaMobilPendek(car!)} dari HP Anda. Boleh lebih dari satu.\n\n` +
          `Setiap berkas langsung diteruskan kepada ${lead.nama} dan disimpan ke data mobil. Ketik selesai jika sudah.`);
        return;
      }
      setSetting("telegram_owner_balas_lead", String(lead.id));
      setSetting("telegram_owner_kirim_media", null);
      await kirim(m.chatId, `Silakan ketik balasan atau kirim foto/video untuk ${lead.nama}. Pesan berikutnya dari Anda akan diteruskan kepada pembeli ini.`);
      return;
    }
    const status = bacaStatusMedia(sid, db);
    if (m.jenis === "media") {
      if (m.tipe !== "foto" && m.tipe !== "video") {
        await kirim(m.chatId, "Untuk sementara hanya foto atau video yang dapat diteruskan ke pembeli. Kirim foto atau video dari galeri Anda.");
        return;
      }
      const leadId = status ? status.lead : Number(getSetting("telegram_owner_balas_lead") ?? 0);
      const lead = ambilLead(leadId, db)?.showroom_id === sid ? ambilLead(leadId, db) : undefined;
      if (!lead) {
        await kirim(m.chatId, "Tekan tombol \"Kirim foto/video\" atau \"Balas pembeli ini\" pada pesan pembeli terlebih dahulu, lalu kirim foto atau videonya.");
        return;
      }
      if (!opsi.unduh) {
        await kirim(m.chatId, "Foto atau video belum dapat diproses saat ini.");
        return;
      }
      if (m.ukuran && m.ukuran > BATAS_UNDUH) {
        await kirim(m.chatId, "Berkas terlalu besar (maksimal 20 MB). Kirim video yang lebih pendek.");
        return;
      }
      const car = mobilIni(status ? status.car : lead.car_id_diminati ?? 0);
      try {
        const ket = await teruskanMediaPemilik({ ...m, tipe: m.tipe }, lead, car, status?.bagian ?? null, db, opsi.unduh);
        await kirim(m.chatId, `${ket.replace(/^./, (c) => c.toUpperCase())} telah diteruskan kepada ${lead.nama}${status ? " dan disimpan ke data mobil" : ""}.`);
      } catch {
        await kirim(m.chatId, "Foto atau video gagal diunduh. Silakan kirim ulang.");
      }
      return;
    }
    if (m.jenis === "pesan") {
      if (status && /^(selesai|sudah|cukup)[.!]?$/i.test(m.teks.trim())) {
        setSetting("telegram_owner_kirim_media", null);
        await kirim(m.chatId, "Terima kasih. Pengiriman foto dan video selesai.");
        return;
      }
      const target = status ? String(status.lead) : getSetting("telegram_owner_balas_lead");
      const kandidat = target ? ambilLead(Number(target), db) : undefined;
      const lead = kandidat?.showroom_id === sid ? kandidat : undefined;
      if (lead && !m.teks.startsWith("/")) {
        simpanPesanKeluar(lead, { pengirim: "pemilik", isi: m.teks.slice(0, 2000) }, db);
        perbaruiLead(lead.id, { perlu_pemilik: 0 }, db);
        if (!status) setSetting("telegram_owner_balas_lead", null);
        await kirim(m.chatId, `Pesan Anda telah diteruskan kepada ${lead.nama}.`);
        return;
      }
      await kirim(m.chatId, `Akun ini tertaut sebagai pemilik ${showroom.nama}. Laporan harian dan pemberitahuan pembeli dikirim ke sini. ` +
        "Tekan tombol \"Balas pembeli ini\" atau \"Kirim foto/video\" pada pemberitahuan untuk membalas pembeli.");
    }
    return;
  }

  const lead = cariAtauBuatLead(sid, m.chatId, m.nama, m.username, db);

  if (m.jenis === "media") {
    await tanganiMediaPembeli(sid, lead, m, db, opsi.unduh);
    return;
  }

  if (m.jenis === "kontak") {
    perbaruiLead(lead.id, { nomor_telepon: m.telepon }, db);
    simpanPesanMasuk(lead.id, `Membagikan nomor telepon: ${m.telepon}`, db);
    teruskanKePemilik(lead, `Membagikan nomor telepon: ${m.telepon}`, db);
    simpanPesanKeluar(lead, { pengirim: "dimas", isi: "Terima kasih, Bapak/Ibu. Nomor telepon Bapak/Ibu telah kami simpan.", tombol: [TOMBOL_MOBIL_LAIN] }, db);
    return;
  }

  if (m.jenis === "tombol") {
    if (!POLA_AKSI.test(m.data)) return;
    jalankanTombol(lead, m.data, teksTombol(lead.id, m.data, db), db);
    return;
  }

  const start = bacaStart(m.teks);
  if (start.start) {
    simpanPesanMasuk(lead.id, m.teks, db, String(m.messageId));
    const pembuka = `${salamWaktu(Date.now(), showroom.zona_waktu)}, ${sapaNama(lead.nama)}.\n\nTerima kasih telah menghubungi ${showroom.nama}, ${showroom.alamat}, ${showroom.kota}. Saya Dimas, petugas layanan pembeli.`;
    const car = start.carId ? mobilIni(start.carId) : undefined;
    if (car && car.status !== "tersedia" && car.dipesan_oleh !== lead.id) {
      // Tautan iklan mobil yang sudah dipesan/terjual: sampaikan statusnya dengan jujur dan tawarkan mobil pengganti.
      perbaruiLead(lead.id, { ...(car.status === "dipesan" ? { car_id_diminati: car.id } : {}), status: lead.status === "baru" ? "tertarik" : lead.status }, db);
      simpanPesanKeluar(lead, pesanMobilTidakTersedia(car, db, { pembuka, foto: true }), db);
      teruskanKePemilik(lead, `Memulai chat dari tautan ${namaMobilPendek(car)} (${car.status === "terjual" ? "sudah terjual" : "sedang dipesan"}).`, db);
      catatAktivitas(sid, { agen: "dimas", aksi: "deep_link", ringkasan: `${lead.nama} membuka tautan ${namaMobilPendek(car)} yang ${car.status === "terjual" ? "sudah terjual" : "sedang dipesan"}; ditawarkan mobil pengganti`, ref_id: lead.id }, db);
    } else if (car) {
      perbaruiLead(lead.id, { car_id_diminati: car.id, status: lead.status === "baru" ? "tertarik" : lead.status }, db);
      const video = asetTerbaru(car.id, "video_tegak", db, true);
      const catatan = catatanPeminatLain(car, lead.id, showroom.zona_waktu, db);
      simpanPesanKeluar(lead, {
        pengirim: "dimas", lampiran: video?.path_atau_isi ?? gambarMobil(car.id, db), tombol: tombolMobil(car),
        isi: `${pembuka}\n\nBerikut informasi mobil yang Bapak/Ibu pilih.\n\n${detailMobil(car)}${catatan ? `\n\n${catatan}` : ""}\n\nSilakan pilih langkah berikutnya melalui tombol di bawah.`,
      }, db);
      teruskanKePemilik(lead, `Memulai chat dari tautan ${namaMobilPendek(car)}.`, db);
      catatAktivitas(sid, { agen: "dimas", aksi: "deep_link", ringkasan: `${lead.nama} membuka tautan ${namaMobilPendek(car)} dari Telegram`, ref_id: lead.id }, db);
    } else if (!mobilTerbaru(sid, db, 1).length) {
      simpanPesanKeluar(lead, pesanStokKosong(pembuka), db);
      teruskanKePemilik(lead, "Memulai chat dengan bot (stok sedang kosong).", db);
    } else {
      const pesan = await pesanDaftarMobil(sid,
        `${pembuka}\n\nSilakan pilih mobil melalui tombol di bawah untuk melihat harga, video, dan simulasi kredit. Nama dan harga di gambar sama dengan tulisan di tombol. Bapak/Ibu juga dapat langsung mengetik pertanyaan.`,
        3, db,
      );
      simpanPesanKeluar(lead, { ...pesan, tombol: [...(pesan.tombol ?? []), { teks: "Bagikan nomor telepon", data: "__kontak" }] }, db);
      teruskanKePemilik(lead, "Memulai chat dengan bot.", db);
    }
    return;
  }

  // Tombol keyboard Telegram mengirim teks tombol sebagai pesan pembeli; jalankan aksinya.
  const dataTombol = cocokkanTombol(lead.id, m.teks, db);
  if (dataTombol) {
    jalankanTombol(lead, dataTombol, m.teks, db, String(m.messageId));
    return;
  }

  simpanPesanMasuk(lead.id, m.teks, db, String(m.messageId));
  if (lead.agen_aktif === "pemilik") {
    antrekanJob(sid, "kirim_pemilik", { teks: `Pesan baru dari ${lead.nama}: ${m.teks.slice(0, 500)}`, tombol: [tombolBalas(lead)] }, db);
    return;
  }
  teruskanKePemilik(lead, m.teks, db);
  antrekanJob(sid, "balas_pesan", { lead_id: lead.id }, db);
}
