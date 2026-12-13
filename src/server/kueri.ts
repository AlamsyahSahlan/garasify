import type { AgentActivity, Agen, Appointment, Car, DailyReport, Job, Lead, StatusLead } from "@/lib/types";
import { LABEL_STATUS_LEAD } from "@/lib/agen";
import { namaMobilPendek } from "@/lib/format";
import { awalHariLokal, tambahHari, tanggalLokal } from "@/lib/waktu";
import { getDb, getSetelan, getSetting, type Db } from "@/server/db";
import { ambilShowroom, fotoUtama } from "@/server/repo";

function zonaShowroom(sid: number, db: Db) {
  return ambilShowroom(sid, db).zona_waktu;
}

export function rentangHariIni(zona: string) {
  const hari = tanggalLokal(Date.now(), zona);
  return { mulai: awalHariLokal(hari, zona).toISOString(), selesai: awalHariLokal(tambahHari(hari, 1), zona).toISOString(), hari };
}

export function angkaDasbor(sid: number, db: Db = getDb()) {
  const { mulai, selesai } = rentangHariIni(zonaShowroom(sid, db));
  const satu = (sql: string, ...p: (string | number)[]) => (db.prepare(sql).get(...p) as { n: number }).n;
  return {
    chatMasuk: satu("SELECT COUNT(*) AS n FROM messages WHERE showroom_id = ? AND arah = 'masuk' AND waktu >= ? AND waktu < ?", sid, mulai, selesai),
    leadBaru: satu("SELECT COUNT(*) AS n FROM leads WHERE showroom_id = ? AND dibuat_pada >= ? AND dibuat_pada < ?", sid, mulai, selesai),
    kunjungan: satu("SELECT COUNT(*) AS n FROM appointments WHERE showroom_id = ? AND waktu_kunjungan >= ? AND waktu_kunjungan < ? AND status != 'batal'", sid, mulai, selesai),
    perluPemilik: satu("SELECT COUNT(*) AS n FROM leads WHERE showroom_id = ? AND perlu_pemilik = 1", sid),
  };
}

export type JanjiLengkap = Appointment & { nama: string; merek: string | null; model: string | null; tahun: number | null; lead_status: string; nomor_telepon: string | null };

export function janjiAntara(sid: number, mulai: string, selesai: string, db: Db = getDb()): JanjiLengkap[] {
  return db.prepare(`SELECT a.*, l.nama, l.status AS lead_status, l.nomor_telepon, c.merek, c.model, c.tahun FROM appointments a
    JOIN leads l ON l.id = a.lead_id LEFT JOIN cars c ON c.id = a.car_id
    WHERE a.showroom_id = ? AND a.waktu_kunjungan >= ? AND a.waktu_kunjungan < ? ORDER BY a.waktu_kunjungan`).all(sid, mulai, selesai) as JanjiLengkap[];
}

export function aktivitasTerbaru(sid: number, batas = 20, agen?: Agen, db: Db = getDb()): AgentActivity[] {
  if (agen) return db.prepare("SELECT * FROM agent_activity WHERE showroom_id = ? AND agen = ? ORDER BY waktu DESC, id DESC LIMIT ?").all(sid, agen, batas) as AgentActivity[];
  return db.prepare("SELECT * FROM agent_activity WHERE showroom_id = ? ORDER BY waktu DESC, id DESC LIMIT ?").all(sid, batas) as AgentActivity[];
}

export type LeadRingkas = Lead & { car_nama: string | null; pesan_terakhir: string | null; lampiran_terakhir: string | null; waktu_terakhir: string | null; belum_dibaca: number };

const SQL_BELUM_DIBACA = "(l.terakhir_pesan_masuk IS NOT NULL AND l.terakhir_pesan_masuk > COALESCE(l.dibaca_pada, ''))";

/** Jumlah pembeli yang mengirim chat baru sejak terakhir dibuka di web. */
export function jumlahChatBelumDibaca(sid: number, db: Db = getDb()): number {
  return (db.prepare(`SELECT COUNT(*) AS n FROM leads l WHERE l.showroom_id = ? AND ${SQL_BELUM_DIBACA}`).get(sid) as { n: number }).n;
}

export function tandaiChatDibaca(sid: number, leadId: number, db: Db = getDb()) {
  db.prepare("UPDATE leads SET dibaca_pada = ? WHERE id = ? AND showroom_id = ?").run(new Date().toISOString(), leadId, sid);
}

/** Penyaring halaman Pembeli. status bisa status lead, "perlu_pemilik", atau "diambil_alih". */
export type FilterLead = { q?: string; status?: string; sumber?: string };

export const FILTER_STATUS_KHUSUS = { belum_dibaca: "Chat baru", perlu_pemilik: "Perlu dijawab pemilik", diambil_alih: "Dibalas pemilik" } as const;

export function daftarLead(sid: number, filter: FilterLead = {}, db: Db = getDb()): LeadRingkas[] {
  const syarat = ["l.showroom_id = ?"];
  const nilai: (string | number)[] = [sid];
  const q = filter.q?.trim().slice(0, 60);
  if (q) {
    syarat.push("(l.nama || ' ' || COALESCE(l.nomor_telepon, '') || ' ' || COALESCE(l.telegram_username, '')) LIKE ?");
    nilai.push(`%${q.replace(/^@/, "")}%`);
  }
  if (filter.status === "perlu_pemilik") syarat.push("l.perlu_pemilik = 1");
  else if (filter.status === "diambil_alih") syarat.push("l.agen_aktif = 'pemilik'");
  else if (filter.status === "belum_dibaca") syarat.push(SQL_BELUM_DIBACA);
  else if (filter.status && filter.status in LABEL_STATUS_LEAD) { syarat.push("l.status = ?"); nilai.push(filter.status); }
  if (filter.sumber === "telegram" || filter.sumber === "manual") { syarat.push("l.sumber = ?"); nilai.push(filter.sumber); }
  return db.prepare(`SELECT l.*, (c.merek || ' ' || c.model || ' ' || c.tahun) AS car_nama, ${SQL_BELUM_DIBACA} AS belum_dibaca,
    (SELECT isi FROM messages m WHERE m.lead_id = l.id ORDER BY m.id DESC LIMIT 1) AS pesan_terakhir,
    (SELECT lampiran_path FROM messages m WHERE m.lead_id = l.id ORDER BY m.id DESC LIMIT 1) AS lampiran_terakhir,
    (SELECT waktu FROM messages m WHERE m.lead_id = l.id ORDER BY m.id DESC LIMIT 1) AS waktu_terakhir
    FROM leads l LEFT JOIN cars c ON c.id = l.car_id_diminati
    WHERE ${syarat.join(" AND ")}
    ORDER BY l.perlu_pemilik DESC, COALESCE(waktu_terakhir, l.dibuat_pada) DESC`).all(...nilai) as LeadRingkas[];
}

export type StatusMeja = {
  kode: Agen; aktif: boolean; status: string; terakhir: AgentActivity | null; tugasHariIni: number; mode: "copilot" | "cadangan" | null;
  menunggu: number;
};

export function statusMeja(sid: number, db: Db = getDb()): StatusMeja[] {
  const { mulai } = rentangHariIni(zonaShowroom(sid, db));
  const jobs = db.prepare("SELECT * FROM jobs WHERE showroom_id = ? AND status IN ('antre', 'berjalan') ORDER BY id").all(sid) as Job[];
  const hitungJob = (jenis: string[]) => jobs.filter((j) => jenis.includes(j.jenis)).length;
  const hasil: StatusMeja[] = [];
  for (const kode of ["rara", "dimas", "fajar", "sinta", "lia"] as Agen[]) {
    const terakhir = (db.prepare("SELECT * FROM agent_activity WHERE showroom_id = ? AND agen = ? ORDER BY waktu DESC, id DESC LIMIT 1").get(sid, kode) as AgentActivity | undefined) ?? null;
    const berjalan = db.prepare("SELECT * FROM agent_activity WHERE showroom_id = ? AND agen = ? AND status = 'berjalan' ORDER BY id DESC LIMIT 1").get(sid, kode) as AgentActivity | undefined;
    const modeRow = db.prepare("SELECT mode FROM agent_activity WHERE showroom_id = ? AND agen = ? AND mode IS NOT NULL ORDER BY waktu DESC, id DESC LIMIT 1").get(sid, kode) as { mode: "copilot" | "cadangan" } | undefined;
    const tugasHariIni = (db.prepare("SELECT COUNT(*) AS n FROM agent_activity WHERE showroom_id = ? AND agen = ? AND waktu >= ?").get(sid, kode, mulai) as { n: number }).n;
    const menunggu = (db.prepare("SELECT COUNT(*) AS n FROM agent_activity WHERE showroom_id = ? AND agen = ? AND status = 'menunggu_persetujuan'").get(sid, kode) as { n: number }).n;
    let aktif = false;
    let status = "Menunggu";
    if (kode === "rara") {
      const job = jobs.find((j) => j.jenis === "rara" && j.status === "berjalan");
      const antre = hitungJob(["rara"]);
      if (job) { aktif = true; status = `${job.keterangan ?? "Membuat video"} (${job.progres}%)`; }
      else if (antre) { aktif = true; status = `${antre} video dalam antrean`; }
    } else if (kode === "dimas") {
      const n = jobs.filter((j) => j.jenis === "balas_pesan" || (j.jenis === "aksi" && !/"data":"(dp|k|s|j|sl)/.test(j.payload_json))).length;
      if (n) { aktif = true; status = `Membalas ${n} chat`; }
    } else if (kode === "fajar") {
      const n = jobs.filter((j) => j.jenis === "aksi" && /"data":"(dp|k)/.test(j.payload_json)).length;
      if (n) { aktif = true; status = `Menghitung ${n} simulasi`; }
    } else if (kode === "sinta") {
      const n = jobs.filter((j) => j.jenis === "sinta" && j.status === "berjalan").length + jobs.filter((j) => j.jenis === "aksi" && /"data":"(s|j|sl)/.test(j.payload_json)).length;
      if (n) { aktif = true; status = "Menindaklanjuti calon pembeli"; }
    } else if (kode === "lia") {
      if (hitungJob(["lia"])) { aktif = true; status = "Menyusun laporan"; }
    }
    if (!aktif && berjalan) { aktif = true; status = berjalan.ringkasan; }
    hasil.push({ kode, aktif, status, terakhir, tugasHariIni, mode: modeRow?.mode ?? null, menunggu });
  }
  return hasil;
}

export type AsetMenunggu = { car_id: number; merek: string; model: string; tahun: number; jumlah: number; dibuat_pada: string };

export function asetMenunggu(sid: number, db: Db = getDb()): AsetMenunggu[] {
  return db.prepare(`SELECT a.car_id, c.merek, c.model, c.tahun, COUNT(*) AS jumlah, MAX(a.dibuat_pada) AS dibuat_pada
    FROM ad_assets a JOIN cars c ON c.id = a.car_id WHERE c.showroom_id = ? AND a.status = 'draf' GROUP BY a.car_id ORDER BY dibuat_pada DESC`).all(sid) as AsetMenunggu[];
}

/**
 * `video_status`/`poster`: video terbaru (termasuk draf) untuk halaman penjual.
 * `poster_publik`/`ada_video`: hanya video yang sudah disetujui.
 */
export type MobilDaftar = Car & { foto: string | null; poster: string | null; poster_publik: string | null; ada_video: boolean; video_status: string | null; jumlah_lead: number };

/** Penyaring daftar mobil untuk halaman Mobil penjual. */
export type FilterMobil = { status?: string; q?: string; transmisi?: string; hargaMaks?: number; urut?: string; tanpaTerjual?: boolean };

export const URUTAN_MOBIL = { terbaru: "Terbaru", termurah: "Harga termurah", termahal: "Harga termahal" } as const;

export function daftarMobilLengkap(sid: number, filter: FilterMobil = {}, db: Db = getDb()): MobilDaftar[] {
  const syarat: string[] = ["c.showroom_id = ?"];
  const nilai: (string | number)[] = [sid];
  if (filter.status && ["tersedia", "dipesan", "terjual"].includes(filter.status)) { syarat.push("c.status = ?"); nilai.push(filter.status); }
  if (filter.tanpaTerjual) syarat.push("c.status != 'terjual'");
  const q = filter.q?.trim().slice(0, 60);
  if (q) {
    // Setiap kata harus cocok, jadi "avanza 2022" atau "toyota 2019" tetap ketemu.
    for (const kata of q.split(/\s+/).slice(0, 5)) {
      syarat.push("(c.merek || ' ' || c.model || ' ' || COALESCE(c.varian, '') || ' ' || c.tahun || ' ' || c.warna) LIKE ?");
      nilai.push(`%${kata}%`);
    }
  }
  if (filter.transmisi === "otomatis" || filter.transmisi === "manual") { syarat.push("c.transmisi = ?"); nilai.push(filter.transmisi); }
  if (filter.hargaMaks && Number.isFinite(filter.hargaMaks) && filter.hargaMaks > 0) { syarat.push("c.harga <= ?"); nilai.push(Math.round(filter.hargaMaks)); }
  const urut = filter.urut === "termurah" ? "c.harga ASC, c.id DESC" : filter.urut === "termahal" ? "c.harga DESC, c.id DESC" : "c.dibuat_pada DESC, c.id DESC";
  const rows = db.prepare(`SELECT c.*,
      (SELECT status FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' ORDER BY a.id DESC LIMIT 1) AS video_status,
      (SELECT path_atau_isi FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' AND a.status != 'ditolak' ORDER BY a.id DESC LIMIT 1) AS video_path,
      (SELECT path_atau_isi FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' AND a.status = 'disetujui' ORDER BY a.id DESC LIMIT 1) AS video_publik,
      (SELECT COUNT(*) FROM leads l WHERE l.car_id_diminati = c.id) AS jumlah_lead
    FROM cars c WHERE ${syarat.join(" AND ")} ORDER BY ${urut}`).all(...nilai) as (Car & { video_status: string | null; video_path: string | null; video_publik: string | null; jumlah_lead: number })[];
  const poster = (p: string | null) => (p ? p.replace(/\.mp4$/, ".jpg") : null);
  return rows.map(({ video_publik, ...r }) => ({
    ...r, foto: fotoUtama(r.id, db), poster: poster(r.video_path), poster_publik: poster(video_publik), ada_video: !!video_publik,
  }));
}

export function jobRaraAktif(carId: number, db: Db = getDb()): Job | undefined {
  return db.prepare("SELECT * FROM jobs WHERE jenis = 'rara' AND status IN ('antre', 'berjalan') AND json_extract(payload_json, '$.car_id') = ? ORDER BY id DESC LIMIT 1").get(carId) as Job | undefined;
}

export function jobRaraTerakhir(carId: number, db: Db = getDb()): Job | undefined {
  return db.prepare("SELECT * FROM jobs WHERE jenis = 'rara' AND json_extract(payload_json, '$.car_id') = ? ORDER BY id DESC LIMIT 1").get(carId) as Job | undefined;
}

/** Calon pembeli dengan jadwal kunjungan aktif untuk mobil ini, dan jumlah pembeli di daftar tunggu yang belum dikabari. */
export function antreanMobil(sid: number, carId: number, db: Db = getDb()) {
  const jadwal = db.prepare(`SELECT l.id AS lead_id, l.nama, MIN(a.waktu_kunjungan) AS waktu FROM appointments a JOIN leads l ON l.id = a.lead_id
    WHERE a.showroom_id = ? AND a.car_id = ? AND a.status = 'terjadwal' AND a.waktu_kunjungan > ? GROUP BY l.id ORDER BY waktu`)
    .all(sid, carId, new Date().toISOString()) as { lead_id: number; nama: string; waktu: string }[];
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM car_waitlist WHERE showroom_id = ? AND car_id = ? AND diberitahu_pada IS NULL").get(sid, carId) as { n: number };
  return { jadwal, daftarTunggu: n };
}

export function daftarLaporan(sid: number, batas = 14, db: Db = getDb()): DailyReport[] {
  return db.prepare("SELECT * FROM daily_reports WHERE showroom_id = ? ORDER BY tanggal DESC LIMIT ?").all(sid, batas) as DailyReport[];
}

export function statusTelegram(sid: number, db: Db = getDb()) {
  const ambil = (k: string) => getSetelan(sid, k, db);
  const token = ambil("telegram_bot_token");
  const username = ambil("telegram_bot_username");
  const status = ambil("telegram_status");
  const info = status ? (JSON.parse(status) as { ok: boolean; pesan: string }) : null;
  return {
    tersambung: !!token && !!username && info?.ok !== false,
    username: token ? username : null,
    nama: token ? ambil("telegram_bot_nama") : null,
    akhiranToken: token ? token.slice(-4) : null,
    pesan: info?.pesan ?? null,
    pemilikTertaut: !!ambil("telegram_owner_chat_id"),
    namaPemilik: ambil("telegram_owner_nama"),
    kodePemilik: ambil("telegram_owner_link_code"),
  };
}

/** Username bot Telegram showroom (hanya bila token tersimpan). */
export function botShowroom(sid: number, db: Db = getDb()): string | null {
  return getSetelan(sid, "telegram_bot_token", db) ? getSetelan(sid, "telegram_bot_username", db) : null;
}

export function workerHidup(db: Db = getDb()): boolean {
  const detak = getSetting("worker_detak", db);
  return !!detak && Date.now() - Date.parse(detak) < 20_000;
}

export type TitikTrenHarian = { tanggal: string; chat: number; lead: number };
export type TahapCorong = { status: StatusLead; label: string; jumlah: number };
export type MobilKalkulator = { id: number; nama: string; harga: number; warna: string; transmisi: string };

/** Chat masuk dan calon pembeli baru per hari (zona showroom), dihitung langsung dari data. Dipakai Dasbor dan Laporan. */
export function trenHarian(sid: number, hari = 7, db: Db = getDb()): TitikTrenHarian[] {
  const zona = zonaShowroom(sid, db);
  const hariIni = tanggalLokal(Date.now(), zona);
  const satu = (sql: string, ...p: (string | number)[]) => (db.prepare(sql).get(...p) as { n: number } | undefined)?.n ?? 0;
  return Array.from({ length: hari }, (_, i) => tambahHari(hariIni, i - (hari - 1))).map((tgl) => {
    const mulai = awalHariLokal(tgl, zona).toISOString();
    const selesai = awalHariLokal(tambahHari(tgl, 1), zona).toISOString();
    return {
      tanggal: tgl,
      chat: satu("SELECT COUNT(*) AS n FROM messages WHERE showroom_id = ? AND arah = 'masuk' AND waktu >= ? AND waktu < ?", sid, mulai, selesai),
      lead: satu("SELECT COUNT(*) AS n FROM leads WHERE showroom_id = ? AND dibuat_pada >= ? AND dibuat_pada < ?", sid, mulai, selesai),
    };
  });
}

/** Kumpulan angka analitik langsung dari SQLite untuk Dasbor showroom. */
export function ringkasanDasborEksekutif(sid: number, db: Db = getDb()) {
  const zona = zonaShowroom(sid, db);
  const hariIni = tanggalLokal(Date.now(), zona);
  const satu = (sql: string, ...p: (string | number)[]) => (db.prepare(sql).get(...p) as { n: number } | undefined)?.n ?? 0;

  const nilaiStok = satu("SELECT COALESCE(SUM(harga), 0) AS n FROM cars WHERE showroom_id = ? AND status IN ('tersedia', 'dipesan')", sid);
  const jumlahTersedia = satu("SELECT COUNT(*) AS n FROM cars WHERE showroom_id = ? AND status = 'tersedia'", sid);
  const jumlahDipesan = satu("SELECT COUNT(*) AS n FROM cars WHERE showroom_id = ? AND status = 'dipesan'", sid);
  const jumlahTerjual = satu("SELECT COUNT(*) AS n FROM cars WHERE showroom_id = ? AND status = 'terjual'", sid);

  const tren7Hari = trenHarian(sid, 7, db);
  const totalChat7Hari = tren7Hari.reduce((a, b) => a + b.chat, 0);
  const totalLead7Hari = tren7Hari.reduce((a, b) => a + b.lead, 0);

  const tahapUrut: StatusLead[] = ["baru", "tertarik", "dijadwalkan", "datang", "membeli"];
  const hitungStatus = new Map(
    (db.prepare("SELECT status, COUNT(*) AS n FROM leads WHERE showroom_id = ? GROUP BY status").all(sid) as { status: string; n: number }[]).map((r) => [r.status, r.n]),
  );
  const corong: TahapCorong[] = tahapUrut.map((status) => ({ status, label: LABEL_STATUS_LEAD[status], jumlah: hitungStatus.get(status) ?? 0 }));
  const totalLeadAktif = corong.reduce((a, b) => a + b.jumlah, 0);

  const mulaiHariIni = awalHariLokal(hariIni, zona).toISOString();
  const tujuhHariKedepan = awalHariLokal(tambahHari(hariIni, 8), zona).toISOString();
  const kunjunganMendatang = db.prepare(`SELECT a.*, l.nama, l.status AS lead_status, l.nomor_telepon, c.merek, c.model, c.tahun
       FROM appointments a JOIN leads l ON l.id = a.lead_id LEFT JOIN cars c ON c.id = a.car_id
       WHERE a.showroom_id = ? AND a.waktu_kunjungan >= ? AND a.waktu_kunjungan < ? AND a.status != 'batal'
       ORDER BY a.waktu_kunjungan LIMIT 6`).all(sid, mulaiHariIni, tujuhHariKedepan) as JanjiLengkap[];

  const rowsMobil = db.prepare(`SELECT c.*,
        (SELECT status FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' ORDER BY a.id DESC LIMIT 1) AS video_status,
        (SELECT path_atau_isi FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' AND a.status != 'ditolak' ORDER BY a.id DESC LIMIT 1) AS video_path,
      (SELECT path_atau_isi FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' AND a.status = 'disetujui' ORDER BY a.id DESC LIMIT 1) AS video_publik,
        (SELECT COUNT(*) FROM leads l WHERE l.car_id_diminati = c.id) AS jumlah_lead
       FROM cars c WHERE c.showroom_id = ? AND c.status IN ('tersedia', 'dipesan')
       ORDER BY jumlah_lead DESC, c.dibuat_pada DESC, c.id DESC`).all(sid) as (Car & { video_status: string | null; video_path: string | null; jumlah_lead: number })[];

  const mobilPopuler: Omit<MobilDaftar, "poster_publik" | "ada_video">[] = rowsMobil.slice(0, 4).map((r) => ({
    ...r, foto: fotoUtama(r.id, db), poster: r.video_path ? r.video_path.replace(/\.mp4$/, ".jpg") : null,
  }));
  const mobilKalkulator: MobilKalkulator[] = rowsMobil.map((c) => ({ id: c.id, nama: namaMobilPendek(c), harga: c.harga, warna: c.warna, transmisi: c.transmisi }));
  const iklanMenunggu = asetMenunggu(sid, db);
  const laporanTerakhir = (db.prepare("SELECT * FROM daily_reports WHERE showroom_id = ? ORDER BY tanggal DESC LIMIT 1").get(sid) as DailyReport | undefined) ?? null;

  return {
    zona, nilaiStok, jumlahTersedia, jumlahDipesan, jumlahTerjual, tren7Hari, totalChat7Hari, totalLead7Hari, corong, totalLeadAktif,
    kunjunganMendatang, mobilPopuler, mobilKalkulator, iklanMenunggu, laporanTerakhir,
  };
}

export type HasilCariCepat = {
  mobil: { id: number; nama: string; harga: number; status: string; warna: string }[];
  pembeli: { id: number; nama: string; status: StatusLead; perlu_pemilik: number; car_nama: string | null }[];
};

/** Pencarian cepat untuk Bilah Perintah (Ctrl+K): hanya mobil dan calon pembeli milik showroom pengguna. */
export function cariCepat(sid: number, q: string, db: Db = getDb()): HasilCariCepat {
  const bersih = q.trim().slice(0, 60);
  const pola = `%${bersih}%`;
  const mobilRows = (bersih
    ? db.prepare(`SELECT id, merek, model, varian, tahun, harga, status, warna FROM cars
        WHERE showroom_id = ? AND (merek || ' ' || model || ' ' || COALESCE(varian, '') || ' ' || tahun || ' ' || warna) LIKE ?
        ORDER BY dibuat_pada DESC LIMIT 6`).all(sid, pola)
    : db.prepare("SELECT id, merek, model, varian, tahun, harga, status, warna FROM cars WHERE showroom_id = ? ORDER BY dibuat_pada DESC LIMIT 5").all(sid)
  ) as (Pick<Car, "id" | "merek" | "model" | "varian" | "tahun" | "harga" | "status" | "warna">)[];

  const kolom = `SELECT l.id, l.nama, l.status, l.perlu_pemilik, (c.merek || ' ' || c.model || ' ' || c.tahun) AS car_nama
    FROM leads l LEFT JOIN cars c ON c.id = l.car_id_diminati WHERE l.showroom_id = ?`;
  const pembeli = (bersih
    ? db.prepare(`${kolom} AND (l.nama || ' ' || COALESCE(l.nomor_telepon, '') || ' ' || COALESCE(l.telegram_username, '')) LIKE ?
        ORDER BY l.perlu_pemilik DESC, l.id DESC LIMIT 6`).all(sid, pola)
    : db.prepare(`${kolom} ORDER BY l.perlu_pemilik DESC, l.id DESC LIMIT 5`).all(sid)
  ) as HasilCariCepat["pembeli"];

  return {
    mobil: mobilRows.map((c) => ({ id: c.id, nama: namaMobilPendek(c), harga: c.harga, status: c.status, warna: c.warna })),
    pembeli: pembeli.map((p) => ({ ...p })),
  };
}
