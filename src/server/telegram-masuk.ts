import { namaMobilPendek } from "@/lib/format";
import type { Lead, Tombol } from "@/lib/types";
import { salamWaktu } from "@/lib/waktu";
import { bacaPemilik, bacaStart, kodePemilikBaru, type MasukanTelegram } from "@/lib/telegram-aturan";
import { detailMobil, tombolMobil } from "@/agents/dimas";
import { sapaNama } from "@/agents/gaya";
import { cekBatasPesan, cocokkanTombol, PESAN_BATAS, pesanDaftarMobil, POLA_AKSI, teksTombol, teruskanKePemilik } from "@/agents/percakapan";
import { getSetting, sekarangIso, setSetting, type Db } from "@/server/db";
import { gambarMobil } from "@/server/kolase";
import { ambilLead, ambilMobil, ambilShowroom, antrekanJob, asetTerbaru, catatAktivitas, perbaruiLead, setujuiIklanTerbaru, simpanPesanKeluar, simpanPesanMasuk } from "@/server/repo";

export type KirimLangsung = (chatId: string, teks: string, tombol?: Tombol[]) => Promise<void>;

export function cariAtauBuatLead(chatId: string, nama: string, username: string | null, db: Db): Lead {
  const ada = db.prepare("SELECT * FROM leads WHERE telegram_chat_id = ? ORDER BY id DESC LIMIT 1").get(chatId) as Lead | undefined;
  if (ada) {
    if (username && ada.telegram_username !== username) perbaruiLead(ada.id, { telegram_username: username }, db);
    return ada;
  }
  const hasil = db.prepare(`INSERT INTO leads(nama, telegram_chat_id, telegram_username, sumber, status, agen_aktif, dibuat_pada)
    VALUES (?, ?, ?, 'telegram', 'baru', 'dimas', ?)`).run(nama, chatId, username, sekarangIso());
  const lead = ambilLead(Number(hasil.lastInsertRowid), db)!;
  catatAktivitas({ agen: "dimas", aksi: "lead_baru", ringkasan: `Calon pembeli baru dari Telegram: ${nama}`, ref_id: lead.id }, db);
  return lead;
}

/** Mencatat pilihan tombol sebagai pesan pembeli (tampil di sisi kanan chat), lalu mengantre aksinya. */
function jalankanTombol(lead: Lead, data: string, teks: string, db: Db, messageId?: string) {
  simpanPesanMasuk(lead.id, teks, db, messageId);
  teruskanKePemilik(lead, teks, db);
  const batas = cekBatasPesan(lead.id, db);
  if (batas === "peringatkan") simpanPesanKeluar(lead, { pengirim: "dimas", isi: PESAN_BATAS }, db);
  if (batas !== "lanjut") return;
  antrekanJob("aksi", { lead_id: lead.id, data }, db);
}

/** Menangani satu masukan Telegram yang sudah disaring. Balasan ke pembeli lewat antrean pesan; balasan ke pemilik langsung. */
export async function prosesMasukan(m: MasukanTelegram, db: Db, kirim: KirimLangsung): Promise<void> {
  const pemilik = getSetting("telegram_owner_chat_id", db);
  const showroom = ambilShowroom(db);

  if (m.jenis === "pesan") {
    const kode = bacaPemilik(m.teks);
    if (kode) {
      const benar = getSetting("telegram_owner_link_code", db);
      if (benar && kode === benar) {
        setSetting("telegram_owner_chat_id", m.chatId, db);
        setSetting("telegram_owner_nama", m.nama, db);
        setSetting("telegram_owner_link_code", kodePemilikBaru(), db);
        await kirim(m.chatId, `Akun Telegram Anda telah tertaut sebagai pemilik ${showroom.nama}. Laporan harian dan pemberitahuan pembeli akan dikirim ke sini.`);
      } else {
        await kirim(m.chatId, "Kode pemilik tidak sesuai. Periksa kode di halaman Pengaturan Kemudi.");
      }
      return;
    }
  }

  if (pemilik && m.chatId === pemilik) {
    if (m.jenis === "tombol") {
      const video = m.data.match(/^sv:(\d{1,9})$/);
      if (video) {
        const car = ambilMobil(Number(video[1]), db);
        const disetujui = car ? setujuiIklanTerbaru(car.id, db) : false;
        await kirim(m.chatId, disetujui
          ? `Video iklan ${namaMobilPendek(car!)} sudah disetujui. Video ini akan dikirim kepada pembeli yang menanyakan mobil tersebut.`
          : "Tidak ada video baru yang menunggu persetujuan untuk mobil ini.");
        return;
      }
      const cocok = m.data.match(/^pb:(\d{1,9})$/);
      const lead = cocok ? ambilLead(Number(cocok[1]), db) : undefined;
      if (lead) {
        setSetting("telegram_owner_balas_lead", String(lead.id), db);
        await kirim(m.chatId, `Silakan ketik balasan untuk ${lead.nama}. Pesan berikutnya dari Anda akan diteruskan kepada pembeli ini.`);
      }
      return;
    }
    if (m.jenis === "pesan") {
      const target = getSetting("telegram_owner_balas_lead", db);
      const lead = target ? ambilLead(Number(target), db) : undefined;
      if (lead && !m.teks.startsWith("/")) {
        simpanPesanKeluar(lead, { pengirim: "pemilik", isi: m.teks.slice(0, 2000) }, db);
        perbaruiLead(lead.id, { perlu_pemilik: 0 }, db);
        setSetting("telegram_owner_balas_lead", null, db);
        await kirim(m.chatId, `Pesan Anda telah diteruskan kepada ${lead.nama}.`);
        return;
      }
      await kirim(m.chatId, `Akun ini tertaut sebagai pemilik ${showroom.nama}. Laporan harian dan pemberitahuan pembeli dikirim ke sini. Tekan tombol "Balas pembeli ini" pada pemberitahuan untuk membalas pembeli.`);
    }
    return;
  }

  const lead = cariAtauBuatLead(m.chatId, m.nama, m.username, db);

  if (m.jenis === "kontak") {
    perbaruiLead(lead.id, { nomor_telepon: m.telepon }, db);
    simpanPesanMasuk(lead.id, `Membagikan nomor telepon: ${m.telepon}`, db);
    teruskanKePemilik(lead, `Membagikan nomor telepon: ${m.telepon}`, db);
    simpanPesanKeluar(lead, { pengirim: "dimas", isi: "Terima kasih, Bapak/Ibu. Nomor telepon Bapak/Ibu telah kami simpan." }, db);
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
    const pembuka = `${salamWaktu()}, ${sapaNama(lead.nama)}.\n\nTerima kasih telah menghubungi ${showroom.nama}, ${showroom.alamat}, ${showroom.kota}. Saya Dimas, petugas layanan pembeli.`;
    const car = start.carId ? ambilMobil(start.carId, db) : undefined;
    if (car) {
      perbaruiLead(lead.id, { car_id_diminati: car.id, status: lead.status === "baru" ? "tertarik" : lead.status }, db);
      const video = asetTerbaru(car.id, "video_tegak", db, true);
      simpanPesanKeluar(lead, {
        pengirim: "dimas", lampiran: video?.path_atau_isi ?? gambarMobil(car.id, db), tombol: tombolMobil(car, false),
        isi: `${pembuka}\n\nBerikut informasi mobil yang Bapak/Ibu pilih.\n\n${detailMobil(car)}\n\nSilakan pilih langkah berikutnya melalui tombol di bawah.`,
      }, db);
      teruskanKePemilik(lead, `Memulai chat dari tautan ${namaMobilPendek(car)}.`, db);
      catatAktivitas({ agen: "dimas", aksi: "deep_link", ringkasan: `${lead.nama} membuka tautan ${namaMobilPendek(car)} dari Telegram`, ref_id: lead.id }, db);
    } else {
      const pesan = await pesanDaftarMobil(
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
    antrekanJob("kirim_pemilik", { teks: `Pesan baru dari ${lead.nama}: ${m.teks.slice(0, 500)}`, tombol: [{ teks: "Balas pembeli ini", data: `pb:${lead.id}` }] }, db);
    return;
  }
  teruskanKePemilik(lead, m.teks, db);
  antrekanJob("balas_pesan", { lead_id: lead.id }, db);
}
