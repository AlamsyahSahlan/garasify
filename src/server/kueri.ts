import type { AgentActivity, Agen, Appointment, Car, DailyReport, Job, Lead, StatusLead } from "@/lib/types";
import { LABEL_STATUS_LEAD } from "@/lib/agen";
import { namaMobilPendek } from "@/lib/format";
import { awalHariWita, tambahHari, tanggalWita } from "@/lib/waktu";
import { getDb, getSetting, type Db } from "@/server/db";
import { fotoUtama } from "@/server/repo";

export function rentangHariIni() {
  const hari = tanggalWita();
  return { mulai: awalHariWita(hari).toISOString(), selesai: awalHariWita(tambahHari(hari, 1)).toISOString(), hari };
}

export function angkaDasbor() {
  const db = getDb();
  const { mulai, selesai } = rentangHariIni();
  const satu = (sql: string, ...p: (string | number)[]) => (db.prepare(sql).get(...p) as { n: number }).n;
  return {
    chatMasuk: satu("SELECT COUNT(*) AS n FROM messages WHERE arah = 'masuk' AND waktu >= ? AND waktu < ?", mulai, selesai),
    leadBaru: satu("SELECT COUNT(*) AS n FROM leads WHERE dibuat_pada >= ? AND dibuat_pada < ?", mulai, selesai),
    kunjungan: satu("SELECT COUNT(*) AS n FROM appointments WHERE waktu_kunjungan >= ? AND waktu_kunjungan < ? AND status != 'batal'", mulai, selesai),
    perluPemilik: satu("SELECT COUNT(*) AS n FROM leads WHERE perlu_pemilik = 1"),
  };
}

export type JanjiLengkap = Appointment & { nama: string; merek: string | null; model: string | null; tahun: number | null; lead_status: string; nomor_telepon: string | null };

export function janjiAntara(mulai: string, selesai: string): JanjiLengkap[] {
  return getDb().prepare(`SELECT a.*, l.nama, l.status AS lead_status, l.nomor_telepon, c.merek, c.model, c.tahun FROM appointments a
    JOIN leads l ON l.id = a.lead_id LEFT JOIN cars c ON c.id = a.car_id
    WHERE a.waktu_kunjungan >= ? AND a.waktu_kunjungan < ? ORDER BY a.waktu_kunjungan`).all(mulai, selesai) as JanjiLengkap[];
}

export function aktivitasTerbaru(batas = 20, agen?: Agen): AgentActivity[] {
  const db = getDb();
  if (agen) return db.prepare("SELECT * FROM agent_activity WHERE agen = ? ORDER BY waktu DESC, id DESC LIMIT ?").all(agen, batas) as AgentActivity[];
  return db.prepare("SELECT * FROM agent_activity ORDER BY waktu DESC, id DESC LIMIT ?").all(batas) as AgentActivity[];
}

export type LeadRingkas = Lead & { car_nama: string | null; pesan_terakhir: string | null; waktu_terakhir: string | null };

export function daftarLead(): LeadRingkas[] {
  return getDb().prepare(`SELECT l.*, (c.merek || ' ' || c.model || ' ' || c.tahun) AS car_nama,
    (SELECT isi FROM messages m WHERE m.lead_id = l.id ORDER BY m.id DESC LIMIT 1) AS pesan_terakhir,
    (SELECT waktu FROM messages m WHERE m.lead_id = l.id ORDER BY m.id DESC LIMIT 1) AS waktu_terakhir
    FROM leads l LEFT JOIN cars c ON c.id = l.car_id_diminati
    ORDER BY l.perlu_pemilik DESC, COALESCE(waktu_terakhir, l.dibuat_pada) DESC`).all() as LeadRingkas[];
}

export type StatusMeja = {
  kode: Agen; aktif: boolean; status: string; terakhir: AgentActivity | null; tugasHariIni: number; mode: "copilot" | "cadangan" | null;
  menunggu: number;
};

export function statusMeja(): StatusMeja[] {
  const db = getDb();
  const { mulai } = rentangHariIni();
  const jobs = db.prepare("SELECT * FROM jobs WHERE status IN ('antre', 'berjalan') ORDER BY id").all() as Job[];
  const hitungJob = (jenis: string[]) => jobs.filter((j) => jenis.includes(j.jenis)).length;
  const hasil: StatusMeja[] = [];
  for (const kode of ["rara", "dimas", "sinta", "fajar", "lia"] as Agen[]) {
    const terakhir = (db.prepare("SELECT * FROM agent_activity WHERE agen = ? ORDER BY waktu DESC, id DESC LIMIT 1").get(kode) as AgentActivity | undefined) ?? null;
    const berjalan = db.prepare("SELECT * FROM agent_activity WHERE agen = ? AND status = 'berjalan' ORDER BY id DESC LIMIT 1").get(kode) as AgentActivity | undefined;
    const modeRow = db.prepare("SELECT mode FROM agent_activity WHERE agen = ? AND mode IS NOT NULL ORDER BY waktu DESC, id DESC LIMIT 1").get(kode) as { mode: "copilot" | "cadangan" } | undefined;
    const tugasHariIni = (db.prepare("SELECT COUNT(*) AS n FROM agent_activity WHERE agen = ? AND waktu >= ?").get(kode, mulai) as { n: number }).n;
    const menunggu = (db.prepare("SELECT COUNT(*) AS n FROM agent_activity WHERE agen = ? AND status = 'menunggu_persetujuan'").get(kode) as { n: number }).n;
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

export function asetMenunggu(): AsetMenunggu[] {
  return getDb().prepare(`SELECT a.car_id, c.merek, c.model, c.tahun, COUNT(*) AS jumlah, MAX(a.dibuat_pada) AS dibuat_pada
    FROM ad_assets a JOIN cars c ON c.id = a.car_id WHERE a.status = 'draf' GROUP BY a.car_id ORDER BY dibuat_pada DESC`).all() as AsetMenunggu[];
}

export type MobilDaftar = Car & { foto: string | null; poster: string | null; video_status: string | null; jumlah_lead: number };

export function daftarMobilLengkap(filter: { status?: string; q?: string } = {}): MobilDaftar[] {
  const db = getDb();
  const syarat: string[] = [];
  const nilai: string[] = [];
  if (filter.status && ["tersedia", "dipesan", "terjual"].includes(filter.status)) { syarat.push("c.status = ?"); nilai.push(filter.status); }
  if (filter.q) { syarat.push("(c.merek || ' ' || c.model || ' ' || COALESCE(c.varian, '') || ' ' || c.tahun) LIKE ?"); nilai.push(`%${filter.q.slice(0, 60)}%`); }
  const rows = db.prepare(`SELECT c.*,
      (SELECT status FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' ORDER BY a.id DESC LIMIT 1) AS video_status,
      (SELECT path_atau_isi FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' AND a.status != 'ditolak' ORDER BY a.id DESC LIMIT 1) AS video_path,
      (SELECT COUNT(*) FROM leads l WHERE l.car_id_diminati = c.id) AS jumlah_lead
    FROM cars c ${syarat.length ? `WHERE ${syarat.join(" AND ")}` : ""} ORDER BY c.dibuat_pada DESC, c.id DESC`).all(...nilai) as (Car & { video_status: string | null; video_path: string | null; jumlah_lead: number })[];
  return rows.map((r) => ({ ...r, foto: fotoUtama(r.id, db), poster: r.video_path ? r.video_path.replace(/\.mp4$/, ".jpg") : null }));
}

export function jobRaraAktif(carId: number): Job | undefined {
  return getDb().prepare("SELECT * FROM jobs WHERE jenis = 'rara' AND status IN ('antre', 'berjalan') AND json_extract(payload_json, '$.car_id') = ? ORDER BY id DESC LIMIT 1").get(carId) as Job | undefined;
}

export function jobRaraTerakhir(carId: number): Job | undefined {
  return getDb().prepare("SELECT * FROM jobs WHERE jenis = 'rara' AND json_extract(payload_json, '$.car_id') = ? ORDER BY id DESC LIMIT 1").get(carId) as Job | undefined;
}

export function daftarLaporan(batas = 14): DailyReport[] {
  return getDb().prepare("SELECT * FROM daily_reports ORDER BY tanggal DESC LIMIT ?").all(batas) as DailyReport[];
}

export function statusTelegram() {
  const token = getSetting("telegram_bot_token");
  const username = getSetting("telegram_bot_username");
  const nama = getSetting("telegram_bot_nama");
  const status = getSetting("telegram_status");
  const info = status ? (JSON.parse(status) as { ok: boolean; pesan: string }) : null;
  return {
    tersambung: !!token && !!username && info?.ok !== false,
    username: token ? username : null,
    nama: token ? nama : null,
    akhiranToken: token ? token.slice(-4) : null,
    pesan: info?.pesan ?? null,
    pemilikTertaut: !!getSetting("telegram_owner_chat_id"),
    namaPemilik: getSetting("telegram_owner_nama"),
    kodePemilik: getSetting("telegram_owner_link_code"),
  };
}

export function workerHidup(): boolean {
  const detak = getSetting("worker_detak");
  return !!detak && Date.now() - Date.parse(detak) < 20_000;
}

export function tanggalHariIni() {
  return tanggalWita();
}

export type TitikTrenHarian = { tanggal: string; chat: number; lead: number };
export type TahapCorong = { status: StatusLead; label: string; jumlah: number };
export type MobilKalkulator = { id: number; nama: string; harga: number; warna: string; transmisi: string };

/** Kumpulan angka analitik langsung dari SQLite untuk Dasbor Eksekutif Showroom. */
export function ringkasanDasborEksekutif(db: Db = getDb()) {
  const hariIni = tanggalWita();
  const satu = (sql: string, ...p: (string | number)[]) => (db.prepare(sql).get(...p) as { n: number } | undefined)?.n ?? 0;

  const nilaiStok = satu("SELECT COALESCE(SUM(harga), 0) AS n FROM cars WHERE status IN ('tersedia', 'dipesan')");
  const jumlahTersedia = satu("SELECT COUNT(*) AS n FROM cars WHERE status = 'tersedia'");
  const jumlahDipesan = satu("SELECT COUNT(*) AS n FROM cars WHERE status = 'dipesan'");
  const jumlahTerjual = satu("SELECT COUNT(*) AS n FROM cars WHERE status = 'terjual'");

  const tren7Hari: TitikTrenHarian[] = Array.from({ length: 7 }, (_, i) => tambahHari(hariIni, i - 6)).map((tgl) => {
    const mulai = awalHariWita(tgl).toISOString();
    const selesai = awalHariWita(tambahHari(tgl, 1)).toISOString();
    return {
      tanggal: tgl,
      chat: satu("SELECT COUNT(*) AS n FROM messages WHERE arah = 'masuk' AND waktu >= ? AND waktu < ?", mulai, selesai),
      lead: satu("SELECT COUNT(*) AS n FROM leads WHERE dibuat_pada >= ? AND dibuat_pada < ?", mulai, selesai),
    };
  });
  const totalChat7Hari = tren7Hari.reduce((a, b) => a + b.chat, 0);
  const totalLead7Hari = tren7Hari.reduce((a, b) => a + b.lead, 0);

  const tahapUrut: StatusLead[] = ["baru", "tertarik", "dijadwalkan", "datang", "membeli"];
  const hitungStatus = new Map(
    (db.prepare("SELECT status, COUNT(*) AS n FROM leads GROUP BY status").all() as { status: string; n: number }[]).map((r) => [r.status, r.n]),
  );
  const corong: TahapCorong[] = tahapUrut.map((status) => ({
    status,
    label: LABEL_STATUS_LEAD[status],
    jumlah: hitungStatus.get(status) ?? 0,
  }));
  const totalLeadAktif = corong.reduce((a, b) => a + b.jumlah, 0);

  const mulaiHariIni = awalHariWita(hariIni).toISOString();
  const tujuhHariKedepan = awalHariWita(tambahHari(hariIni, 8)).toISOString();
  const kunjunganMendatang = db
    .prepare(
      `SELECT a.*, l.nama, l.status AS lead_status, l.nomor_telepon, c.merek, c.model, c.tahun
       FROM appointments a JOIN leads l ON l.id = a.lead_id LEFT JOIN cars c ON c.id = a.car_id
       WHERE a.waktu_kunjungan >= ? AND a.waktu_kunjungan < ? AND a.status != 'batal'
       ORDER BY a.waktu_kunjungan LIMIT 6`,
    )
    .all(mulaiHariIni, tujuhHariKedepan) as JanjiLengkap[];

  const rowsMobil = db
    .prepare(
      `SELECT c.*,
        (SELECT status FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' ORDER BY a.id DESC LIMIT 1) AS video_status,
        (SELECT path_atau_isi FROM ad_assets a WHERE a.car_id = c.id AND a.jenis = 'video_tegak' AND a.status != 'ditolak' ORDER BY a.id DESC LIMIT 1) AS video_path,
        (SELECT COUNT(*) FROM leads l WHERE l.car_id_diminati = c.id) AS jumlah_lead
       FROM cars c WHERE c.status IN ('tersedia', 'dipesan')
       ORDER BY jumlah_lead DESC, c.dibuat_pada DESC, c.id DESC`,
    )
    .all() as (Car & { video_status: string | null; video_path: string | null; jumlah_lead: number })[];

  const mobilPopuler: MobilDaftar[] = rowsMobil.slice(0, 4).map((r) => ({
    ...r,
    foto: fotoUtama(r.id, db),
    poster: r.video_path ? r.video_path.replace(/\.mp4$/, ".jpg") : null,
  }));

  const mobilKalkulator: MobilKalkulator[] = rowsMobil.map((c) => ({
    id: c.id,
    nama: namaMobilPendek(c),
    harga: c.harga,
    warna: c.warna,
    transmisi: c.transmisi,
  }));

  const iklanMenunggu = db
    .prepare(
      `SELECT a.car_id, c.merek, c.model, c.tahun, COUNT(*) AS jumlah, MAX(a.dibuat_pada) AS dibuat_pada
       FROM ad_assets a JOIN cars c ON c.id = a.car_id WHERE a.status = 'draf'
       GROUP BY a.car_id ORDER BY dibuat_pada DESC`,
    )
    .all() as AsetMenunggu[];

  const laporanTerakhir = (db.prepare("SELECT * FROM daily_reports ORDER BY tanggal DESC LIMIT 1").get() as DailyReport | undefined) ?? null;

  return {
    nilaiStok,
    jumlahTersedia,
    jumlahDipesan,
    jumlahTerjual,
    tren7Hari,
    totalChat7Hari,
    totalLead7Hari,
    corong,
    totalLeadAktif,
    kunjunganMendatang,
    mobilPopuler,
    mobilKalkulator,
    iklanMenunggu,
    laporanTerakhir,
  };
}

export type HasilCariCepat = {
  mobil: { id: number; nama: string; harga: number; status: string; warna: string }[];
  pembeli: { id: number; nama: string; status: StatusLead; perlu_pemilik: number; car_nama: string | null }[];
};

/** Pencarian cepat untuk Bilah Perintah (Ctrl+K): mencari unit mobil dan calon pembeli. */
export function cariCepat(q: string, db: Db = getDb()): HasilCariCepat {
  const bersih = q.trim().slice(0, 60);
  const pola = `%${bersih}%`;
  const mobilRows = (
    bersih
      ? db
          .prepare(
            `SELECT id, merek, model, varian, tahun, harga, status, warna FROM cars
             WHERE (merek || ' ' || model || ' ' || COALESCE(varian, '') || ' ' || tahun || ' ' || warna) LIKE ?
             ORDER BY dibuat_pada DESC LIMIT 6`,
          )
          .all(pola)
      : db.prepare("SELECT id, merek, model, varian, tahun, harga, status, warna FROM cars ORDER BY dibuat_pada DESC LIMIT 5").all()
  ) as (Pick<Car, "id" | "merek" | "model" | "varian" | "tahun" | "harga" | "status" | "warna">)[];

  const pembeli = (
    bersih
      ? db
          .prepare(
            `SELECT l.id, l.nama, l.status, l.perlu_pemilik, (c.merek || ' ' || c.model || ' ' || c.tahun) AS car_nama
             FROM leads l LEFT JOIN cars c ON c.id = l.car_id_diminati
             WHERE (l.nama || ' ' || COALESCE(l.nomor_telepon, '') || ' ' || COALESCE(l.telegram_username, '')) LIKE ?
             ORDER BY l.perlu_pemilik DESC, l.id DESC LIMIT 6`,
          )
          .all(pola)
      : db
          .prepare(
            `SELECT l.id, l.nama, l.status, l.perlu_pemilik, (c.merek || ' ' || c.model || ' ' || c.tahun) AS car_nama
             FROM leads l LEFT JOIN cars c ON c.id = l.car_id_diminati
             ORDER BY l.perlu_pemilik DESC, l.id DESC LIMIT 5`,
          )
          .all()
  ) as HasilCariCepat["pembeli"];

  return {
    mobil: mobilRows.map((c) => ({ id: c.id, nama: namaMobilPendek(c), harga: c.harga, status: c.status, warna: c.warna })),
    pembeli,
  };
}
