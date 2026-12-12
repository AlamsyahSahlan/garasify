import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { Lead } from "@/lib/types";
import { bagianLokal, dariLokal, tambahHari, tanggalLokal, teksJamBuka } from "@/lib/waktu";
import { saranCadangan } from "@/agents/lia";
import { jalankanRara } from "@/agents/rara";
import { dataLaporanDb } from "@/agents/tugas";
import { hashSandi, slugUnik } from "@/server/auth";
import { getSetelan, migrasi, sekarangIso, SETELAN_SHOWROOM, setSetelan, setSetting, transaksi, type Db } from "@/server/db";
import { MEDIA_DIR, PUBLIC_DIR } from "@/server/media";
import { antrekanVideo } from "@/server/kuota";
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
  nama: string; sumber: "telegram" | "manual"; status: Lead["status"]; mobil: string; hariLalu: number; jam: number; telepon?: string;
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
    nama: "Siti Rahmawati", sumber: "telegram", status: "tertarik", mobil: "brio", hariLalu: 3, jam: 12,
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
    nama: "Hendra Wijaya", sumber: "telegram", status: "membeli", mobil: "fortuner", hariLalu: 6, jam: 16, telepon: "081355520002",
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
    nama: "Yusuf Hamzah", sumber: "telegram", status: "tidak_aktif", mobil: "hrv", hariLalu: 13, jam: 19, pengingat: 3,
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

/** Zona waktu data contoh: Jaya Mobil berada di Makassar (WITA). */
const ZONA_CONTOH = "Asia/Makassar";

/** Mobil contoh yang ditawarkan saat pendaftaran: 3 mobil sesuai batas Paket Gratis. */
export const MOBIL_CONTOH_DAFTAR = ["voxy", "avanza", "xpander"];

/** Menghapus SELURUH data semua showroom (mobil, pembeli, chat, laporan, pembayaran, setelan showroom). Akun tidak ikut dihapus. */
export function hapusData(db: Db) {
  for (const t of ["showroom", "cars", "car_media", "ad_assets", "leads", "messages", "appointments", "credit_simulations", "daily_reports",
    "agent_activity", "jobs", "showroom_settings", "pemakaian_video", "pembayaran", "reset_sandi", "revisi_video", "car_waitlist"]) {
    db.exec(`DELETE FROM ${t}`);
  }
}

export function sudahDiisi(db: Db) {
  const row = db.prepare("SELECT COUNT(*) AS n FROM showroom").get() as { n: number };
  return row.n > 0;
}

/**
 * Mobil contoh beserta foto/klipnya untuk satu showroom. Mengembalikan id mobil per kunci (misalnya "voxy").
 * `hanya` membatasi mobil yang ditambahkan (dipakai saat pendaftaran agar sesuai batas Paket Gratis).
 */
export function isiMobilContoh(sid: number, db: Db, now = Date.now(), hanya?: string[]): Map<string, number> {
  const idMobil = new Map<string, number>();
  const simpanMobil = db.prepare(`INSERT INTO cars(showroom_id, merek, model, varian, tahun, transmisi, bahan_bakar, warna, jarak_tempuh_km, harga,
    pajak_berlaku_sampai, kondisi, kelengkapan, status, terjual_pada, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const simpanMedia = db.prepare("INSERT INTO car_media(showroom_id, car_id, jenis, label, path, durasi_detik, urutan) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const pilihan = hanya ? MOBIL_SEED.filter((m) => hanya.includes(m.kunci)).map((m) => ({ ...m, status: "tersedia" as const })) : MOBIL_SEED;
  for (const m of [...pilihan].reverse()) {
    const dibuat = iso(now - m.hariLalu * HARI);
    const hasil = simpanMobil.run(sid, m.merek, m.model, m.varian, m.tahun, m.transmisi, m.bahan_bakar, m.warna, m.km, m.harga, m.pajak,
      m.kondisi, m.kelengkapan, m.status, m.status === "terjual" ? iso(now - 1 * HARI) : null, dibuat);
    const id = Number(hasil.lastInsertRowid);
    idMobil.set(m.kunci, id);
    if (m.foto && existsSync(join(PUBLIC_DIR, m.foto))) simpanMedia.run(sid, id, "foto", "depan", m.foto, null, 0);
    (m.video ?? []).forEach((v, i) => {
      if (existsSync(join(PUBLIC_DIR, v.file))) simpanMedia.run(sid, id, "video", v.label, v.file, null, i);
    });
  }
  return idMobil;
}

/** Rara membuat video untuk mobil contoh di pekerja latar (langsung disetujui, tanpa Copilot agar cepat). Tidak dihitung kuota. */
export function antrekanVideoContoh(sid: number, db: Db, kecuali: number[] = []): number {
  const mobil = (db.prepare(`SELECT c.id FROM cars c WHERE c.showroom_id = ? AND c.status != 'terjual'
    AND EXISTS (SELECT 1 FROM car_media m WHERE m.car_id = c.id) ORDER BY c.dibuat_pada DESC`).all(sid) as { id: number }[])
    .filter((c) => !kecuali.includes(c.id));
  for (const { id } of mobil) antrekanVideo(sid, id, { contoh: true, setujui: true, tanpaCopilot: true }, db);
  return mobil.length;
}

/**
 * Mengisi data contoh: showroom Jaya Mobil (Paket Pro aktif 30 hari agar 8 mobil contoh muat) dengan akun contoh di src/lib/merek.ts.
 * Video Rara untuk mobil demo dirender saat seed (mode cadangan, tanpa Copilot). Mengembalikan id showroom.
 */
export async function isiDataContoh(db: Db, opsi: { tanpaVideo?: boolean; log?: (s: string) => void; setelan?: Record<string, string> } = {}): Promise<number> {
  const log = opsi.log ?? (() => undefined);
  migrasi(db);
  const now = Date.now();
  const sid = Number(db.prepare(`INSERT INTO showroom(nama, slug, alamat, kota, nomor_telepon, jam_buka, jam_buka_mulai, jam_buka_selesai, warna_utama, logo_path,
    bunga_flat_per_tahun, batas_pengingat, lat, lng, zona_waktu, paket, paket_mulai, paket_berakhir, dibuat_pada)
    VALUES ('Jaya Mobil', ?, 'Jalan Perintis Kemerdekaan', 'Makassar', '0411-000-000', ?, 8, 17, '#B8914A', NULL, 5.5, 3, -5.1352, 119.4883, ?, 'pro', ?, ?, ?)`)
    .run(slugUnik("Jaya Mobil", db), teksJamBuka(8, 17, ZONA_CONTOH), ZONA_CONTOH, iso(now), iso(now + 30 * HARI), iso(now - 30 * HARI)).lastInsertRowid);
  const akun = db.prepare("SELECT id FROM users WHERE email = ?").get(AKUN_CONTOH.email) as { id: number } | undefined;
  if (akun) db.prepare("UPDATE users SET showroom_id = ?, peran = 'pemilik', status = 'aktif' WHERE id = ?").run(sid, akun.id);
  else db.prepare("INSERT INTO users(email, nama, password_hash, showroom_id, peran, status, dibuat_pada) VALUES (?, ?, ?, ?, 'pemilik', 'aktif', ?)")
    .run(AKUN_CONTOH.email, AKUN_CONTOH.nama, hashSandi(AKUN_CONTOH.sandi), sid, iso(now));
  for (const [k, v] of Object.entries(opsi.setelan ?? {})) setSetelan(sid, k, v, db);
  if (!getSetelan(sid, "telegram_owner_link_code", db)) setSetelan(sid, "telegram_owner_link_code", kodePemilikBaru(), db);
  const tokenEnv = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (tokenEnv && !getSetelan(sid, "telegram_bot_token", db)) setSetelan(sid, "telegram_bot_token", tokenEnv, db);

  const idMobil = isiMobilContoh(sid, db, now);

  const simpanLead = db.prepare(`INSERT INTO leads(showroom_id, nama, telegram_chat_id, telegram_username, nomor_telepon, car_id_diminati, sumber, status, agen_aktif,
    perlu_pemilik, jumlah_pengingat, terakhir_pesan_masuk, terakhir_dihubungi, catatan, dibuat_pada) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, 'dimas', ?, ?, ?, ?, ?, ?)`);
  const simpanPesan = db.prepare(`INSERT INTO messages(showroom_id, lead_id, arah, isi, lampiran_path, pengirim, status_kirim, waktu) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const simpanJanji = db.prepare("INSERT INTO appointments(showroom_id, lead_id, car_id, waktu_kunjungan, status, pengingat_terkirim, dibuat_pada) VALUES (?, ?, ?, ?, ?, 0, ?)");
  const hariIni = tanggalLokal(now, ZONA_CONTOH);
  const [th, bl, tg] = hariIni.split("-").map(Number);
  const besok = tambahHari(hariIni, 1).split("-").map(Number);
  const bunga = 5.5;

  for (const l of LEAD_SEED) {
    const carId = idMobil.get(l.mobil)!;
    const car = MOBIL_SEED.find((m) => m.kunci === l.mobil)!;
    // Percakapan dimulai pada jam yang sesuai salam pada hari tersebut (paling lambat 2 jam lalu).
    const hariMulai = tambahHari(hariIni, -l.hariLalu).split("-").map(Number);
    let mulai = dariLokal(hariMulai[0], hariMulai[1], hariMulai[2], l.jam, 0, ZONA_CONTOH).getTime();
    if (mulai > now - 2 * JAM) mulai = now - 2 * JAM;
    let terakhirMasuk: string | null = null;
    let terakhirKeluar: string | null = null;
    const pesan = l.chat.map((c) => ({ ...c, waktu: iso(Math.min(mulai + c.menit * 60_000, now - 60_000)) }));
    for (const c of pesan) if (c.dari === "pembeli") terakhirMasuk = c.waktu; else terakhirKeluar = c.waktu;
    const lead = simpanLead.run(sid, l.nama, l.username ?? null, l.telepon ?? null, carId, l.sumber, l.status, l.perluPemilik ? 1 : 0,
      l.pengingat ?? 0, terakhirMasuk, terakhirKeluar, l.catatan ?? null, pesan[0].waktu);
    const leadId = Number(lead.lastInsertRowid);
    for (const c of pesan) {
      let isi = c.isi;
      if (isi.includes("SIMULASI")) {
        const dp = Math.round(car.harga * 0.3);
        const baris = tabelSimulasi(car.harga, dp, bunga);
        isi = isi.replace("SIMULASI", tabelTeks(car, dp, bunga));
        for (const b of baris) {
          db.prepare("INSERT INTO credit_simulations(showroom_id, lead_id, car_id, uang_muka, tenor_bulan, bunga, cicilan_per_bulan, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .run(sid, leadId, carId, dp, b.bulan, bunga, b.cicilan, c.waktu);
        }
      }
      if (isi === "JADWAL_BESOK") {
        const waktu = dariLokal(besok[0], besok[1], besok[2], 10, 0, ZONA_CONTOH);
        isi = "Terima kasih, Bapak. Jadwal kunjungan sudah kami catat.\n\nMobil: Toyota Avanza 2022\nWaktu: besok, pukul 10.00 WITA\nAlamat: Jalan Perintis Kemerdekaan, Makassar\n\nSampai bertemu di showroom.";
        simpanJanji.run(sid, leadId, carId, waktu.toISOString(), "terjadwal", c.waktu);
      }
      simpanPesan.run(sid, leadId, c.dari === "pembeli" ? "masuk" : "keluar", isi, c.lampiran ?? null, c.dari, "terkirim", c.waktu);
    }
    if (l.status === "datang") {
      const jamDatang = Math.min(16, Math.max(8, bagianLokal(now, ZONA_CONTOH).jam - 1));
      simpanJanji.run(sid, leadId, carId, dariLokal(th, bl, tg, jamDatang, 0, ZONA_CONTOH).toISOString(), "datang", pesan[pesan.length - 1].waktu);
    }
  }

  const simpanAktivitas = db.prepare("INSERT INTO agent_activity(showroom_id, agen, aksi, ringkasan, status, mode, waktu) VALUES (?, ?, ?, ?, 'selesai', ?, ?)");
  for (const a of AKTIVITAS_SEED) simpanAktivitas.run(sid, a.agen, a.aksi, a.ringkasan, null, iso(now - a.jamLalu * JAM));

  // Laporan 7 hari terakhir (angka dari data contoh, dihitung kode).
  for (let i = 7; i >= 1; i--) {
    const tanggal = tambahHari(hariIni, -i);
    const data = dataLaporanDb(sid, tanggal, db);
    const tambahan = [3, 5, 2, 6, 4, 7, 5][7 - i];
    const dataTampil = { ...data, chat_masuk: data.chat_masuk + tambahan };
    db.prepare("INSERT INTO daily_reports(showroom_id, tanggal, data_json, saran_teks, terkirim_telegram, mode, dibuat_pada) VALUES (?, ?, ?, ?, 0, NULL, ?)")
      .run(sid, tanggal, JSON.stringify(dataTampil), saranCadangan(dataTampil).join("\n"), iso(dariLokal(...tanggal.split("-").map(Number) as [number, number, number], 20, 0, ZONA_CONTOH).getTime()));
  }

  if (!opsi.tanpaVideo) {
    const voxy = idMobil.get("voxy")!;
    const adaKlip = db.prepare("SELECT COUNT(*) AS n FROM car_media WHERE car_id = ?").get(voxy) as { n: number };
    if (adaKlip.n > 0) {
      log("Rara membuat video iklan contoh (tegak dan mendatar). Ini memerlukan sekitar 1–2 menit...");
      const job = db.prepare("INSERT INTO jobs(showroom_id, jenis, payload_json, status, percobaan, dibuat_pada) VALUES (?, 'rara', ?, 'berjalan', 1, ?)")
        .run(sid, JSON.stringify({ car_id: voxy }), sekarangIso());
      const jobId = Number(job.lastInsertRowid);
      try {
        await jalankanRara(jobId, voxy, { tanpaCopilot: true, setujui: true }, db);
        db.prepare("UPDATE ad_assets SET status = 'disetujui' WHERE car_id = ?").run(voxy);
        db.prepare("UPDATE agent_activity SET status = 'selesai', mode = NULL, ringkasan = 'Video iklan Toyota Voxy 2019 dibuat dan disetujui pemilik' WHERE agen = 'rara' AND ref_id = ? AND showroom_id = ?").run(voxy, sid);
        db.prepare("UPDATE jobs SET status = 'selesai', progres = 100, selesai_pada = ? WHERE id = ?").run(sekarangIso(), jobId);
        log("Video iklan contoh selesai.");
      } catch (error) {
        db.prepare("UPDATE jobs SET status = 'gagal', error = ? WHERE id = ?").run(String(error).slice(0, 400), jobId);
        log(`Video contoh gagal dibuat: ${error instanceof Error ? error.message : error}. Gunakan tombol "Buat ulang video" setelah memperbaiki FFmpeg.`);
      }
    }
    // Mobil contoh lain hanya punya foto: Rara membuat videonya di pekerja latar setelah demo berjalan.
    const jumlah = antrekanVideoContoh(sid, db, [voxy]);
    if (jumlah) log(`Rara akan membuat video untuk ${jumlah} mobil contoh lain dari fotonya setelah demo berjalan.`);
  }
  return sid;
}

/** Setelan Telegram showroom pertama (token bot dan akun pemilik) agar tetap tersimpan setelah data diatur ulang. */
function setelanTelegramPertama(db: Db): Record<string, string> {
  const pertama = db.prepare("SELECT id FROM showroom ORDER BY id LIMIT 1").get() as { id: number } | undefined;
  if (!pertama) {
    // Sudah dikosongkan sebelumnya: setelan lama tersimpan global.
    const tanda = SETELAN_SHOWROOM.map(() => "?").join(",");
    return Object.fromEntries((db.prepare(`SELECT key, value FROM settings WHERE key IN (${tanda}) AND key LIKE 'telegram_%'`).all(...SETELAN_SHOWROOM) as
      { key: string; value: string }[]).map((r) => [r.key, r.value]));
  }
  return Object.fromEntries((db.prepare("SELECT key, value FROM showroom_settings WHERE showroom_id = ? AND key LIKE 'telegram_%' AND value IS NOT NULL").all(pertama.id) as
    { key: string; value: string }[]).map((r) => [r.key, r.value]));
}

const SETELAN_SEMENTARA = ["telegram_owner_balas_lead", "telegram_owner_kirim_media", "telegram_status"];

/** Menghapus data semua showroom dan media buatan. Mengembalikan setelan Telegram showroom pertama. */
async function bersihkanData(db: Db): Promise<Record<string, string>> {
  const telegram = Object.fromEntries(Object.entries(setelanTelegramPertama(db)).filter(([k]) => !SETELAN_SEMENTARA.includes(k)));
  transaksi(db, () => {
    hapusData(db);
    db.prepare("DELETE FROM settings WHERE key NOT IN ('versi_skema')").run();
  });
  await rm(join(MEDIA_DIR, "iklan"), { recursive: true, force: true });
  await rm(join(MEDIA_DIR, "unggahan"), { recursive: true, force: true });
  await rm(join(MEDIA_DIR, "kerja"), { recursive: true, force: true });
  await rm(join(MEDIA_DIR, "bukti"), { recursive: true, force: true });
  return telegram;
}

/** demo:reset — mengisi ulang data contoh Jaya Mobil. Token bot Telegram dan tautan akun pemilik showroom pertama tetap dipakai. */
export async function resetDemo(db: Db, opsi: { log?: (s: string) => void } = {}) {
  const telegram = await bersihkanData(db);
  db.exec("DELETE FROM sessions");
  db.prepare("DELETE FROM users WHERE email != ?").run(AKUN_CONTOH.email);
  return isiDataContoh(db, { ...opsi, setelan: telegram });
}

/**
 * mulai-baru — website kosong tanpa akun: pemilik mendaftar dari awal di halaman Daftar.
 * Token bot Telegram showroom pertama disimpan sementara dan otomatis dipakai showroom pertama yang mendaftar.
 */
export async function mulaiBaru(db: Db) {
  const telegram = await bersihkanData(db);
  db.exec("DELETE FROM sessions");
  db.exec("DELETE FROM users");
  for (const [k, v] of Object.entries(telegram)) setSetting(k, v, db);
  if (!telegram.telegram_owner_link_code) setSetting("telegram_owner_link_code", kodePemilikBaru(), db);
}