import { awalPeriodeVideo, PAKET, paketBerlaku, sisaHari, type AturanPaket, type KodePaket } from "@/lib/paket";
import { getDb, sekarangIso, transaksi, type Db } from "@/server/db";
import { ambilShowroom } from "@/server/repo";

export type InfoPaket = {
  kode: KodePaket;
  aturan: AturanPaket;
  /** Paket berbayar yang masa aktifnya sudah habis (kembali ke batas Gratis). */
  kedaluwarsa: boolean;
  paketTersimpan: string;
  berakhir: string | null;
  sisaHari: number;
  mobilAktif: number;
  video: number;
  karyawan: number;
};

function hitung(db: Db, sql: string, ...p: (string | number)[]) {
  return (db.prepare(sql).get(...p) as { n: number }).n;
}

/** Video iklan yang terpakai pada periode paket. Pekerjaan video yang gagal tidak dihitung. */
export function hitungVideo(sid: number, kode: KodePaket, zona: string, db: Db = getDb(), sekarang = Date.now()): number {
  const awal = awalPeriodeVideo(kode, sekarang, zona);
  const dasar = `SELECT COUNT(*) AS n FROM pemakaian_video p LEFT JOIN jobs j ON j.id = p.job_id
    WHERE p.showroom_id = ? AND (j.id IS NULL OR j.status != 'gagal')`;
  return awal ? hitung(db, `${dasar} AND p.waktu >= ?`, sid, awal) : hitung(db, dasar, sid);
}

export function infoPaket(sid: number, db: Db = getDb(), sekarang = Date.now()): InfoPaket {
  const s = ambilShowroom(sid, db);
  const kode = paketBerlaku(s, sekarang);
  return {
    kode,
    aturan: PAKET[kode],
    kedaluwarsa: s.paket !== "gratis" && kode === "gratis",
    paketTersimpan: s.paket,
    berakhir: s.paket_berakhir,
    sisaHari: kode === "gratis" ? 0 : sisaHari(s.paket_berakhir, sekarang),
    mobilAktif: hitung(db, "SELECT COUNT(*) AS n FROM cars WHERE showroom_id = ? AND status != 'terjual'", sid),
    video: hitungVideo(sid, kode, s.zona_waktu, db, sekarang),
    karyawan: hitung(db, "SELECT COUNT(*) AS n FROM users WHERE showroom_id = ? AND peran = 'karyawan'", sid),
  };
}

export type HasilKuota = { ok: true } | { ok: false; pesan: string };

export function cekKuotaMobil(sid: number, db: Db = getDb(), sekarang = Date.now()): HasilKuota {
  const info = infoPaket(sid, db, sekarang);
  const maks = info.aturan.maksMobil;
  if (maks === null || info.mobilAktif < maks) return { ok: true };
  return {
    ok: false,
    pesan: `Batas Paket ${info.aturan.nama} sudah tercapai: maksimal ${maks} mobil aktif (sekarang ${info.mobilAktif}). ` +
      "Tandai mobil yang sudah terjual, hapus mobil lama, atau naikkan paket di menu Langganan.",
  };
}

export function cekKuotaVideo(sid: number, db: Db = getDb(), sekarang = Date.now()): HasilKuota {
  const info = infoPaket(sid, db, sekarang);
  const { maksVideo, nama, videoPer } = info.aturan;
  if (info.video < maksVideo) return { ok: true };
  return {
    ok: false,
    pesan: videoPer === "total"
      ? `Kuota video iklan Paket ${nama} sudah habis (${info.video} dari ${maksVideo} video). Naikkan ke Starter atau Pro di menu Langganan agar Rara bisa membuat video lagi.`
      : `Kuota video iklan Paket ${nama} bulan ini sudah habis (${info.video} dari ${maksVideo} video). Kuota terisi lagi tanggal 1 bulan depan, atau naikkan paket di menu Langganan.`,
  };
}

export function batasKaryawan(sid: number, db: Db = getDb(), sekarang = Date.now()) {
  const info = infoPaket(sid, db, sekarang);
  return { maks: info.aturan.maksKaryawan, terpakai: info.karyawan, namaPaket: info.aturan.nama };
}

export function jobVideoAktif(carId: number, db: Db = getDb()): number | null {
  const row = db.prepare("SELECT id FROM jobs WHERE jenis = 'rara' AND status IN ('antre','berjalan') AND json_extract(payload_json, '$.car_id') = ? LIMIT 1")
    .get(carId) as { id: number } | undefined;
  return row?.id ?? null;
}

/**
 * Satu-satunya pintu untuk meminta Rara membuat video: memeriksa kuota paket lalu mencatat pemakaiannya.
 * Video mobil contoh saat pendaftaran (contoh: true) tidak dihitung kuota.
 */
export function antrekanVideo(sid: number, carId: number, opsi: { contoh?: boolean; setujui?: boolean; tanpaCopilot?: boolean } = {}, db: Db = getDb()):
  { ok: true; jobId: number } | { ok: false; pesan: string } {
  return transaksi(db, () => {
    const ada = jobVideoAktif(carId, db);
    if (ada) return { ok: true as const, jobId: ada };
    if (!opsi.contoh) {
      const kuota = cekKuotaVideo(sid, db);
      if (!kuota.ok) return kuota;
    }
    const payload = { car_id: carId, ...(opsi.setujui ? { setujui: true } : {}), ...(opsi.tanpaCopilot ? { tanpaCopilot: true } : {}) };
    const job = db.prepare("INSERT INTO jobs(showroom_id, jenis, payload_json, dibuat_pada) VALUES (?, 'rara', ?, ?)").run(sid, JSON.stringify(payload), sekarangIso());
    const jobId = Number(job.lastInsertRowid);
    if (!opsi.contoh) db.prepare("INSERT INTO pemakaian_video(showroom_id, car_id, job_id, waktu) VALUES (?, ?, ?, ?)").run(sid, carId, jobId, sekarangIso());
    return { ok: true as const, jobId };
  });
}
