import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { Lead } from "@/lib/types";
import { bagianWita, dariWita, tambahHari, tanggalWita } from "@/lib/waktu";
import { saranCadangan } from "@/agents/lia";
import { jalankanRara } from "@/agents/rara";
import { dataLaporanDb } from "@/agents/tugas";
import { hashSandi } from "@/server/auth";
import { getSetting, migrasi, sekarangIso, setSetting, type Db } from "@/server/db";
import { MEDIA_DIR, PUBLIC_DIR } from "@/server/media";
import { antrekanJob } from "@/server/repo";
import { kodePemilikBaru } from "@/lib/telegram-aturan";
import { AKUN_CONTOH } from "@/lib/merek";
import { tabelSimulasi, tabelTeks } from "@/agents/fajar";

const JAM = 3600_000;
const HARI = 24 * JAM;

type MobilSeed = {
  kunci: string; merek: string; model: string; varian: string; tahun: number; transmisi: "otomatis" | "manual"; bahan_bakar: string;
  warna: string; km: number; harga: number; pajak: string; kondisi: string; kelengkapan: string; status: "tersedia" | "dipesan" | "terjual";
  hariLalu: number; foto?: string; video?: { file: string; label: string }[];
};

export const MOBIL_SEED: MobilSeed[] = [
  {
    kunci: "voxy", merek: "Toyota", model: "Voxy", varian: "1.8 Hybrid", tahun: 2019, transmisi: "otomatis", bahan_bakar: "Hibrida",
    warna: "Hitam", km: 52000, harga: 375_000_000, pajak: "2027-08-15", status: "tersedia", hariLalu: 1,
    kondisi: "Cat hitam orisinal, sistem hybrid normal, pintu geser berfungsi baik, kabin bersih",
    kelengkapan: "BPKB, STNK, faktur, buku servis, kunci cadangan",
    video: [
      { file: "/demo/videos/voxy-depan.mp4", label: "depan" },
      { file: "/demo/videos/voxy-samping.mp4", label: "samping" },
      { file: "/demo/videos/voxy-interior.mp4", label: "interior" },
      { file: "/demo/videos/voxy-dasbor.mp4", label: "dasbor" },
      { file: "/demo/videos/voxy-lampu.mp4", label: "mesin" },
    ],
  },
  {
    kunci: "avanza", merek: "Toyota", model: "Avanza", varian: "1.5 G CVT", tahun: 2022, transmisi: "otomatis", bahan_bakar: "Bensin",
    warna: "Silver", km: 27000, harga: 228_000_000, pajak: "2027-03-20", status: "tersedia", hariLalu: 3, foto: "/demo/photos/avanza.jpg",
    kondisi: "Servis rutin di bengkel resmi, ban masih tebal", kelengkapan: "BPKB, STNK, buku servis, kunci cadangan",
  },
  {
    kunci: "brio", merek: "Honda", model: "Brio", varian: "Satya E CVT", tahun: 2020, transmisi: "otomatis", bahan_bakar: "Bensin",
    warna: "Putih", km: 41000, harga: 158_000_000, pajak: "2027-01-10", status: "tersedia", hariLalu: 5, foto: "/demo/photos/brio.jpg",
    kondisi: "Pemakaian pribadi, kabin bersih", kelengkapan: "BPKB, STNK, kunci cadangan",
  },
  {
    kunci: "innova", merek: "Toyota", model: "Kijang Innova", varian: "2.4 Venturer AT", tahun: 2021, transmisi: "otomatis", bahan_bakar: "Diesel",
    warna: "Putih", km: 56000, harga: 415_000_000, pajak: "2027-06-05", status: "dipesan", hariLalu: 9, foto: "/demo/photos/innova.jpg",
    kondisi: "Mesin diesel halus, kaki-kaki senyap", kelengkapan: "BPKB, STNK, buku servis",
  },
  {
    kunci: "hrv", merek: "Honda", model: "HR-V", varian: "1.5 E CVT", tahun: 2015, transmisi: "otomatis", bahan_bakar: "Bensin",
    warna: "Silver", km: 92000, harga: 198_000_000, pajak: "2026-11-30", status: "tersedia", hariLalu: 16, foto: "/demo/photos/hrv.jpg",
    kondisi: "Pajak perlu diperpanjang, kondisi mesin baik", kelengkapan: "BPKB, STNK",
  },
  {
    kunci: "xpander", merek: "Mitsubishi", model: "Xpander Cross", varian: "1.5 CVT", tahun: 2022, transmisi: "otomatis", bahan_bakar: "Bensin",
    warna: "Putih", km: 22000, harga: 268_000_000, pajak: "2027-09-12", status: "tersedia", hariLalu: 6, foto: "/demo/photos/xpander.jpg",
    kondisi: "Tangan pertama, servis resmi", kelengkapan: "BPKB, STNK, buku servis, kunci cadangan",
  },
  {
    kunci: "fortuner", merek: "Toyota", model: "Fortuner", varian: "2.4 VRZ AT", tahun: 2017, transmisi: "otomatis", bahan_bakar: "Diesel",
    warna: "Abu-abu metalik", km: 88000, harga: 365_000_000, pajak: "2027-02-28", status: "terjual", hariLalu: 20, foto: "/demo/photos/fortuner.jpg",
    kondisi: "Mesin diesel terawat, interior kulit", kelengkapan: "BPKB, STNK, buku servis",
  },
  {
    kunci: "ertiga", merek: "Suzuki", model: "Ertiga", varian: "GX MT", tahun: 2017, transmisi: "manual", bahan_bakar: "Bensin",
    warna: "Abu-abu tua", km: 64000, harga: 148_000_000, pajak: "2027-04-18", status: "tersedia", hariLalu: 12, foto: "/demo/photos/ertiga.jpg",
    kondisi: "Kabin lega, AC dingin", kelengkapan: "BPKB, STNK, kunci cadangan",
  },
];

type Percakapan = { dari: "pembeli" | "dimas" | "sinta" | "fajar" | "pemilik"; isi: string; menit: number; lampiran?: string | null };

type LeadSeed = {
  nama: string; sumber: "telegram" | "katalog"; status: Lead["status"]; mobil: string; hariLalu: number; jam: number; telepon?: string;
  username?: string; perluPemilik?: boolean; pengingat?: number; catatan?: string; chat: Percakapan[];
};

const LEAD_SEED: LeadSeed[] = [
  {
    nama: "Budi Santoso", sumber: "telegram", status: "dijadwalkan", mobil: "avanza", hariLalu: 2, jam: 19, telepon: "081241110001", username: "budisantoso",
    catatan: "Mencari mobil keluarga untuk 7 orang.",
    chat: [
      { dari: "pembeli", isi: "Selamat malam. Apakah Avanza 2022 masih tersedia?", menit: 0 },
      { dari: "dimas", isi: "Selamat malam, Bapak. Toyota Avanza 2022 masih tersedia dengan harga Rp 228.000.000. Jarak tempuhnya 27.000 kilometer dan pajak berlaku hingga Maret 2027.", menit: 1 },
      { dari: "pembeli", isi: "Kalau kredit dengan uang muka 30% berapa cicilannya?", menit: 6 },
      { dari: "fajar", isi: "Baik, Bapak. Berikut simulasi kredit untuk Toyota Avanza 2022.\n\nSIMULASI\n\nSimulasi ini merupakan perkiraan. Angka pasti ditentukan oleh perusahaan pembiayaan.", menit: 7 },
      { dari: "pembeli", isi: "Baik, saya ingin melihat mobilnya besok.", menit: 20 },
      { dari: "sinta", isi: "JADWAL_BESOK", menit: 21 },
    ],
  },
  {
    nama: "Siti Rahmawati", sumber: "katalog", status: "tertarik", mobil: "brio", hariLalu: 3, jam: 12,
    chat: [
      { dari: "pembeli", isi: "Selamat siang. Honda Brio ini jarak tempuhnya berapa?", menit: 0 },
      { dari: "dimas", isi: "Selamat siang, Ibu. Honda Brio 2020 memiliki jarak tempuh 41.000 kilometer dan pajak berlaku hingga Januari 2027. Harganya Rp 158.000.000.", menit: 1 },
      { dari: "pembeli", isi: "Terima kasih, saya pertimbangkan dahulu.", menit: 4 },
      { dari: "dimas", isi: "Baik, Ibu. Silakan menghubungi kami kembali apabila ada yang ingin ditanyakan.", menit: 5 },
    ],
  },
  {
    nama: "Andi Pratama", sumber: "telegram", status: "baru", mobil: "xpander", hariLalu: 0, jam: 8, username: "andipratama", perluPemilik: true,
    chat: [
      { dari: "pembeli", isi: "Selamat pagi. Xpander Cross ini bisa tukar tambah dengan Ertiga saya?", menit: 0 },
      { dari: "dimas", isi: "Baik, Bapak/Ibu. Pertanyaan ini akan dijawab langsung oleh pemilik showroom.", menit: 1 },
    ],
  },
  {
    nama: "Hendra Wijaya", sumber: "katalog", status: "membeli", mobil: "fortuner", hariLalu: 6, jam: 16, telepon: "081355520002",
    chat: [
      { dari: "pembeli", isi: "Selamat sore. Apakah Fortuner VRZ 2017 masih ada?", menit: 0 },
      { dari: "dimas", isi: "Selamat sore, Bapak. Toyota Fortuner 2017 masih tersedia dengan harga Rp 365.000.000. Jarak tempuhnya 88.000 kilometer dan pajak berlaku hingga Februari 2027.", menit: 1 },
      { dari: "pembeli", isi: "Bisa kurang harganya?", menit: 3 },
      { dari: "dimas", isi: "Mohon maaf, Bapak/Ibu, kami tidak dapat memberikan potongan harga melalui pesan. Pembicaraan mengenai harga dapat dilakukan langsung dengan pemilik showroom saat Bapak/Ibu berkunjung.", menit: 4 },
      { dari: "pemilik", isi: "Selamat sore, Pak Hendra. Saya Anwar, pemilik Jaya Mobil. Silakan datang besok, kita bicarakan langsung di showroom.", menit: 30 },
    ],
  },
  {
    nama: "Rina Kartika", sumber: "telegram", status: "datang", mobil: "innova", hariLalu: 4, jam: 13, username: "rinakartika",
    chat: [
      { dari: "pembeli", isi: "Permisi, Innova Venturer diesel ini pajaknya sampai kapan?", menit: 0 },
      { dari: "dimas", isi: "Selamat siang, Ibu. Pajak Toyota Kijang Innova 2021 berlaku hingga Juni 2027. Mobil ini bertransmisi Matic dengan jarak tempuh 56.000 kilometer.", menit: 1 },
      { dari: "pembeli", isi: "Saya mau lihat langsung hari Sabtu.", menit: 9 },
      { dari: "sinta", isi: "Terima kasih, Ibu. Kunjungan telah kami jadwalkan. Alamat showroom: Jalan Perintis Kemerdekaan, Makassar.", menit: 10 },
    ],
  },
  {
    nama: "Yusuf Hamzah", sumber: "katalog", status: "tidak_aktif", mobil: "hrv", hariLalu: 13, jam: 19, pengingat: 3,
    chat: [
      { dari: "pembeli", isi: "Selamat malam. HR-V 2015 masih tersedia?", menit: 0 },
      { dari: "dimas", isi: "Selamat malam, Bapak. Honda HR-V 2015 masih tersedia dengan harga Rp 198.000.000. Jarak tempuhnya 92.000 kilometer dan pajak perlu diperpanjang.", menit: 1 },
      { dari: "sinta", isi: "Selamat malam, Bapak Yusuf Hamzah. Kami dari Jaya Mobil ingin menyampaikan bahwa Honda HR-V 2015 masih dapat Bapak lihat langsung di showroom. Silakan pilih waktu kunjungan yang sesuai.", menit: 1500 },
    ],
  },
];

const AKTIVITAS_SEED: { agen: string; aksi: string; ringkasan: string; jamLalu: number }[] = [
  { agen: "lia", aksi: "laporan", ringkasan: "Laporan kemarin selesai dan disimpan", jamLalu: 14 },
  { agen: "sinta", aksi: "pengingat", ringkasan: "Mengirim pengingat kepada Siti Rahmawati tentang Honda Brio 2020", jamLalu: 9 },
  { agen: "fajar", aksi: "simulasi_kredit", ringkasan: "Simulasi kredit Toyota Avanza 2022 untuk Budi Santoso, uang muka Rp 68.400.000", jamLalu: 30 },
  { agen: "dimas", aksi: "balas_chat", ringkasan: "Membalas Andi Pratama tentang Mitsubishi Xpander Cross 2022", jamLalu: 2 },
  { agen: "dimas", aksi: "perlu_pemilik", ringkasan: "Pertanyaan tukar tambah dari Andi Pratama diteruskan ke pemilik", jamLalu: 2 },
];

function iso(ms: number) {
  return new Date(ms).toISOString();
}

export function hapusData(db: Db) {
  for (const t of ["showroom", "cars", "car_media", "ad_assets", "leads", "messages", "appointments", "credit_simulations", "daily_reports", "agent_activity", "jobs"]) {
    db.exec(`DELETE FROM ${t}`);
  }
}

export function sudahDiisi(db: Db) {
  const row = db.prepare("SELECT COUNT(*) AS n FROM showroom").get() as { n: number };
  return row.n > 0;
}

/** Mobil contoh beserta foto/klipnya. Mengembalikan id mobil per kunci (misalnya "voxy"). */
export function isiMobilContoh(db: Db, now = Date.now()): Map<string, number> {
  const idMobil = new Map<string, number>();
  const simpanMobil = db.prepare(`INSERT INTO cars(merek, model, varian, tahun, transmisi, bahan_bakar, warna, jarak_tempuh_km, harga,
    pajak_berlaku_sampai, kondisi, kelengkapan, status, terjual_pada, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const simpanMedia = db.prepare("INSERT INTO car_media(car_id, jenis, label, path, durasi_detik, urutan) VALUES (?, ?, ?, ?, ?, ?)");
  for (const m of [...MOBIL_SEED].reverse()) {
    const dibuat = iso(now - m.hariLalu * HARI);
    const hasil = simpanMobil.run(m.merek, m.model, m.varian, m.tahun, m.transmisi, m.bahan_bakar, m.warna, m.km, m.harga, m.pajak,
      m.kondisi, m.kelengkapan, m.status, m.status === "terjual" ? iso(now - 1 * HARI) : null, dibuat);
    const id = Number(hasil.lastInsertRowid);
    idMobil.set(m.kunci, id);
    if (m.foto && existsSync(join(PUBLIC_DIR, m.foto))) simpanMedia.run(id, "foto", "depan", m.foto, null, 0);
    (m.video ?? []).forEach((v, i) => {
      if (existsSync(join(PUBLIC_DIR, v.file))) simpanMedia.run(id, "video", v.label, v.file, null, i);
    });
  }
  return idMobil;
}

/** Rara membuat video untuk mobil contoh di pekerja latar (langsung disetujui, tanpa Copilot agar cepat). */
export function antrekanVideoContoh(db: Db, kecuali: number[] = []): number {
  const mobil = (db.prepare(`SELECT c.id FROM cars c WHERE c.status != 'terjual'
    AND EXISTS (SELECT 1 FROM car_media m WHERE m.car_id = c.id) ORDER BY c.dibuat_pada DESC`).all() as { id: number }[])
    .filter((c) => !kecuali.includes(c.id));
  for (const { id } of mobil) antrekanJob("rara", { car_id: id, setujui: true, tanpaCopilot: true }, db);
  return mobil.length;
}

/** Mengisi data contoh. Video Rara untuk mobil demo dirender saat seed (mode cadangan, tanpa Copilot). */
export async function isiDataContoh(db: Db, opsi: { tanpaVideo?: boolean; log?: (s: string) => void } = {}) {
  const log = opsi.log ?? (() => undefined);
  migrasi(db);
  const now = Date.now();
  db.prepare(`INSERT INTO showroom(nama, slug, alamat, kota, nomor_telepon, jam_buka, jam_buka_mulai, jam_buka_selesai, warna_utama, logo_path,
    bunga_flat_per_tahun, batas_pengingat, lat, lng) VALUES ('Jaya Mobil', 'jaya-mobil', 'Jalan Perintis Kemerdekaan', 'Makassar', '0411-000-000',
    '08.00–17.00 WITA', 8, 17, '#1F5F4A', NULL, 5.5, 3, -5.1352, 119.4883)`).run();
  if (!db.prepare("SELECT 1 FROM users WHERE email = ?").get(AKUN_CONTOH.email)) {
    db.prepare("INSERT INTO users(email, nama, password_hash) VALUES (?, ?, ?)").run(AKUN_CONTOH.email, AKUN_CONTOH.nama, hashSandi(AKUN_CONTOH.sandi));
  }
  if (!getSetting("telegram_owner_link_code", db)) setSetting("telegram_owner_link_code", kodePemilikBaru(), db);
  const tokenEnv = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (tokenEnv && !getSetting("telegram_bot_token", db)) setSetting("telegram_bot_token", tokenEnv, db);

  const idMobil = isiMobilContoh(db, now);

  const simpanLead = db.prepare(`INSERT INTO leads(nama, telegram_chat_id, telegram_username, nomor_telepon, car_id_diminati, sumber, status, agen_aktif,
    perlu_pemilik, jumlah_pengingat, terakhir_pesan_masuk, terakhir_dihubungi, catatan, dibuat_pada) VALUES (?, NULL, ?, ?, ?, ?, ?, 'dimas', ?, ?, ?, ?, ?, ?)`);
  const simpanPesan = db.prepare(`INSERT INTO messages(lead_id, arah, isi, lampiran_path, pengirim, status_kirim, waktu) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const simpanJanji = db.prepare("INSERT INTO appointments(lead_id, car_id, waktu_kunjungan, status, pengingat_terkirim, dibuat_pada) VALUES (?, ?, ?, ?, 0, ?)");
  const hariIni = tanggalWita(now);
  const [th, bl, tg] = hariIni.split("-").map(Number);
  const besok = tambahHari(hariIni, 1).split("-").map(Number);
  const bunga = 5.5;

  for (const l of LEAD_SEED) {
    const carId = idMobil.get(l.mobil)!;
    const car = MOBIL_SEED.find((m) => m.kunci === l.mobil)!;
    // Percakapan dimulai pada jam yang sesuai salam pada hari tersebut (paling lambat 2 jam lalu).
    const hariMulai = tambahHari(hariIni, -l.hariLalu).split("-").map(Number);
    let mulai = dariWita(hariMulai[0], hariMulai[1], hariMulai[2], l.jam).getTime();
    if (mulai > now - 2 * JAM) mulai = now - 2 * JAM;
    let terakhirMasuk: string | null = null;
    let terakhirKeluar: string | null = null;
    const pesan = l.chat.map((c) => ({ ...c, waktu: iso(Math.min(mulai + c.menit * 60_000, now - 60_000)) }));
    for (const c of pesan) if (c.dari === "pembeli") terakhirMasuk = c.waktu; else terakhirKeluar = c.waktu;
    const lead = simpanLead.run(l.nama, l.username ?? null, l.telepon ?? null, carId, l.sumber, l.status, l.perluPemilik ? 1 : 0,
      l.pengingat ?? 0, terakhirMasuk, terakhirKeluar, l.catatan ?? null, pesan[0].waktu);
    const leadId = Number(lead.lastInsertRowid);
    for (const c of pesan) {
      let isi = c.isi;
      if (isi.includes("SIMULASI")) {
        const dp = Math.round(car.harga * 0.3);
        const baris = tabelSimulasi(car.harga, dp, bunga);
        isi = isi.replace("SIMULASI", tabelTeks(car, dp, bunga));
        for (const b of baris) {
          db.prepare("INSERT INTO credit_simulations(lead_id, car_id, uang_muka, tenor_bulan, bunga, cicilan_per_bulan, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .run(leadId, carId, dp, b.bulan, bunga, b.cicilan, c.waktu);
        }
      }
      if (isi === "JADWAL_BESOK") {
        const waktu = dariWita(besok[0], besok[1], besok[2], 10);
        isi = "Terima kasih, Bapak. Jadwal kunjungan sudah kami catat.\n\nMobil: Toyota Avanza 2022\nWaktu: besok, pukul 10.00 WITA\nAlamat: Jalan Perintis Kemerdekaan, Makassar\n\nSampai bertemu di showroom.";
        simpanJanji.run(leadId, carId, waktu.toISOString(), "terjadwal", c.waktu);
      }
      simpanPesan.run(leadId, c.dari === "pembeli" ? "masuk" : "keluar", isi, c.lampiran ?? null, c.dari, "terkirim", c.waktu);
    }
    if (l.status === "datang") {
      const jamDatang = Math.min(16, Math.max(8, bagianWita(now).jam - 1));
      simpanJanji.run(leadId, carId, dariWita(th, bl, tg, jamDatang).toISOString(), "datang", pesan[pesan.length - 1].waktu);
    }
  }

  const simpanAktivitas = db.prepare("INSERT INTO agent_activity(agen, aksi, ringkasan, status, mode, waktu) VALUES (?, ?, ?, 'selesai', ?, ?)");
  for (const a of AKTIVITAS_SEED) simpanAktivitas.run(a.agen, a.aksi, a.ringkasan, null, iso(now - a.jamLalu * JAM));

  // Laporan 7 hari terakhir (angka dari data contoh, dihitung kode).
  for (let i = 7; i >= 1; i--) {
    const tanggal = tambahHari(hariIni, -i);
    const data = dataLaporanDb(tanggal, db);
    const tambahan = [3, 5, 2, 6, 4, 7, 5][7 - i];
    const dataTampil = { ...data, chat_masuk: data.chat_masuk + tambahan };
    db.prepare("INSERT INTO daily_reports(tanggal, data_json, saran_teks, terkirim_telegram, mode, dibuat_pada) VALUES (?, ?, ?, 0, NULL, ?)")
      .run(tanggal, JSON.stringify(dataTampil), saranCadangan(dataTampil).join("\n"), iso(awal(tanggal) + 20 * JAM));
  }

  if (!opsi.tanpaVideo) {
    const voxy = idMobil.get("voxy")!;
    const adaKlip = db.prepare("SELECT COUNT(*) AS n FROM car_media WHERE car_id = ?").get(voxy) as { n: number };
    if (adaKlip.n > 0) {
      log("Rara membuat video iklan contoh (tegak dan mendatar). Ini memerlukan sekitar 1–2 menit...");
      const job = db.prepare("INSERT INTO jobs(jenis, payload_json, status, percobaan, dibuat_pada) VALUES ('rara', ?, 'berjalan', 1, ?)")
        .run(JSON.stringify({ car_id: voxy }), sekarangIso());
      const jobId = Number(job.lastInsertRowid);
      try {
        await jalankanRara(jobId, voxy, { tanpaCopilot: true, setujui: true }, db);
        db.prepare("UPDATE ad_assets SET status = 'disetujui' WHERE car_id = ?").run(voxy);
        db.prepare("UPDATE agent_activity SET status = 'selesai', mode = NULL, ringkasan = 'Video iklan Toyota Voxy 2019 dibuat dan disetujui pemilik' WHERE agen = 'rara' AND ref_id = ?").run(voxy);
        db.prepare("UPDATE jobs SET status = 'selesai', progres = 100, selesai_pada = ? WHERE id = ?").run(sekarangIso(), jobId);
        log("Video iklan contoh selesai.");
      } catch (error) {
        db.prepare("UPDATE jobs SET status = 'gagal', error = ? WHERE id = ?").run(String(error).slice(0, 400), jobId);
        log(`Video contoh gagal dibuat: ${error instanceof Error ? error.message : error}. Gunakan tombol "Buat ulang video" setelah memperbaiki FFmpeg.`);
      }
    }
    // Mobil contoh lain hanya punya foto: Rara membuat videonya di pekerja latar setelah demo berjalan.
    const jumlah = antrekanVideoContoh(db, [voxy]);
    if (jumlah) log(`Rara akan membuat video untuk ${jumlah} mobil contoh lain dari fotonya setelah demo berjalan.`);
  }
}

function awal(tanggal: string) {
  const [t, b, h] = tanggal.split("-").map(Number);
  return dariWita(t, b, h).getTime();
}

/** Menghapus data showroom, mobil, pembeli, dan media buatan; token bot Telegram dan tautan akun pemilik tetap disimpan. */
async function bersihkanData(db: Db) {
  hapusData(db);
  db.prepare("DELETE FROM settings WHERE key NOT LIKE 'telegram_%' AND key != 'versi_skema'").run();
  db.prepare("DELETE FROM settings WHERE key IN ('telegram_owner_balas_lead', 'telegram_owner_kirim_media')").run();
  await rm(join(MEDIA_DIR, "iklan"), { recursive: true, force: true });
  await rm(join(MEDIA_DIR, "unggahan"), { recursive: true, force: true });
  await rm(join(MEDIA_DIR, "kerja"), { recursive: true, force: true });
}

/** demo:reset — mengisi ulang data contoh (showroom Jaya Mobil, akun contoh di src/lib/merek.ts) tanpa menghapus token bot dan akun lain. */
export async function resetDemo(db: Db, opsi: { log?: (s: string) => void } = {}) {
  await bersihkanData(db);
  await isiDataContoh(db, opsi);
}

/** mulai-baru — website kosong tanpa akun: pemilik mendaftar dari awal di halaman Daftar. */
export async function mulaiBaru(db: Db) {
  await bersihkanData(db);
  db.exec("DELETE FROM sessions");
  db.exec("DELETE FROM users");
  if (!getSetting("telegram_owner_link_code", db)) setSetting("telegram_owner_link_code", kodePemilikBaru(), db);
}
