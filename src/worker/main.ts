import { namaMobilPendek, formatRupiah } from "@/lib/format";
import type { Agen, Job, Message, Tombol } from "@/lib/types";
import { bagianWita, tanggalWita } from "@/lib/waktu";
import { NAMA_APLIKASI } from "@/lib/merek";
import { balasPesan, jalankanAksi } from "@/agents/percakapan";
import { jalankanRara } from "@/agents/rara";
import { jalankanLia, jalankanSinta } from "@/agents/tugas";
import { bacaUangMuka, tabelTeks } from "@/agents/fajar";
import { getDb, getSetting, sekarangIso, setSetting, type Db } from "@/server/db";
import { adaShowroom, antrekanJob, ambilShowroom, catatAktivitas, cariMobilDariTeks, daftarMobil } from "@/server/repo";
import { cetakPeriksa, periksaSemua } from "@/server/periksa";
import { PengelolaTelegram } from "@/worker/telegram";

const JALUR_MEDIA = ["rara"];
const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (pesan: string) => console.log(`[worker ${new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Makassar" })}] ${pesan}`);

export function ambilJobBerikut(db: Db, jalurMedia: boolean): Job | undefined {
  const tanda = JALUR_MEDIA.map(() => "?").join(",");
  const sql = `UPDATE jobs SET status = 'berjalan', percobaan = percobaan + 1
    WHERE id = (SELECT id FROM jobs WHERE status = 'antre' AND jenis ${jalurMedia ? "IN" : "NOT IN"} (${tanda}) ORDER BY id LIMIT 1)
    RETURNING *`;
  return db.prepare(sql).get(...JALUR_MEDIA) as Job | undefined;
}

function selesai(db: Db, job: Job, error?: unknown) {
  if (error) {
    const pesan = error instanceof Error ? error.message.slice(0, 500) : String(error);
    db.prepare("UPDATE jobs SET status = 'gagal', error = ?, selesai_pada = ? WHERE id = ?").run(pesan, sekarangIso(), job.id);
    log(`Pekerjaan ${job.jenis} #${job.id} gagal: ${pesan}`);
  } else {
    db.prepare("UPDATE jobs SET status = 'selesai', progres = 100, selesai_pada = ? WHERE id = ?").run(sekarangIso(), job.id);
  }
}

async function perintah(agen: Agen, teks: string, db: Db) {
  const t = teks.toLowerCase();
  const mobil = daftarMobil(db);
  const car = cariMobilDariTeks(teks, mobil);
  catatAktivitas({ agen, aksi: "perintah_pemilik", ringkasan: `Perintah pemilik: ${teks.slice(0, 200)}` }, db);
  if (agen === "rara") {
    if (car) { antrekanJob("rara", { car_id: car.id }, db); catatAktivitas({ agen, aksi: "perintah_diterima", ringkasan: `Membuat ulang video ${namaMobilPendek(car)}` }, db); }
    else catatAktivitas({ agen, aksi: "perintah_diterima", ringkasan: "Sebutkan nama model mobil, misalnya: buat ulang video Avanza.", status: "gagal" }, db);
    return;
  }
  if (agen === "sinta") { jalankanSinta({ paksa: /sekarang|jalankan|kirim/.test(t) }, db); return; }
  if (agen === "lia") { await jalankanLia({}, db); return; }
  if (agen === "fajar") {
    if (!car) { catatAktivitas({ agen, aksi: "perintah_diterima", ringkasan: "Sebutkan model mobil dan uang muka, misalnya: simulasi Avanza dp 30%.", status: "gagal" }, db); return; }
    const showroom = ambilShowroom(db);
    const dp = bacaUangMuka(teks, car.harga) ?? Math.round(car.harga * 0.2);
    catatAktivitas({ agen, aksi: "simulasi_internal", ringkasan: `Simulasi ${namaMobilPendek(car)} uang muka ${formatRupiah(dp)}:\n${tabelTeks(car, dp, showroom.bunga_flat_per_tahun)}` }, db);
    return;
  }
  // Dimas: perintah disimpan sebagai catatan tambahan dari pemilik.
  setSetting("dimas_catatan", teks.slice(0, 500), db);
  catatAktivitas({ agen, aksi: "perintah_diterima", ringkasan: `Catatan baru untuk Dimas disimpan: ${teks.slice(0, 160)}` }, db);
}

async function prosesJob(job: Job, db: Db, telegram: PengelolaTelegram) {
  const p = JSON.parse(job.payload_json || "{}") as Record<string, unknown>;
  switch (job.jenis) {
    case "rara": await jalankanRara(job.id, Number(p.car_id), { setujui: !!p.setujui, tanpaCopilot: !!p.tanpaCopilot }, db); break;
    case "balas_pesan": await balasPesan(Number(p.lead_id), db); break;
    case "aksi": await jalankanAksi(Number(p.lead_id), String(p.data), db); break;
    case "sinta": jalankanSinta({ paksa: !!p.paksa }, db); break;
    case "lia": await jalankanLia({}, db); break;
    case "perintah": await perintah(p.agen as Agen, String(p.teks ?? ""), db); break;
    case "kirim_pemilik": {
      const pemilik = getSetting("telegram_owner_chat_id", db);
      if (!pemilik || !telegram.siap) {
        db.prepare("UPDATE jobs SET keterangan = ? WHERE id = ?").run(pemilik ? "Bot belum tersambung" : "Akun pemilik belum tertaut", job.id);
        break;
      }
      const tombol = (p.tombol as Tombol[] | undefined) ?? null;
      if (typeof p.lampiran === "string") {
        // Pesan pemilik dengan video atau foto (misalnya video baru dari Rara untuk disetujui).
        await telegram.kirimPesan({ isi: String(p.teks ?? ""), lampiran_path: p.lampiran, tombol_json: tombol ? JSON.stringify(tombol) : null } as Message, pemilik);
      } else {
        await telegram.kirimTeks(pemilik, String(p.teks ?? ""), tombol);
      }
      if (p.laporan_id) db.prepare("UPDATE daily_reports SET terkirim_telegram = 1 WHERE id = ?").run(Number(p.laporan_id));
      break;
    }
    default: throw new Error(`Jenis pekerjaan tidak dikenal: ${job.jenis}`);
  }
}

async function jalurPekerjaan(db: Db, jalurMedia: boolean, telegram: PengelolaTelegram, berhenti: () => boolean) {
  while (!berhenti()) {
    const job = ambilJobBerikut(db, jalurMedia);
    if (!job) { await tidur(700); continue; }
    try {
      await prosesJob(job, db, telegram);
      selesai(db, job);
    } catch (error) {
      selesai(db, job, error);
    }
  }
}

/** Mengirim pesan antrean ke Telegram; tanpa bot, pesan ditandai "demo". */
async function kotakKeluar(db: Db, telegram: PengelolaTelegram, berhenti: () => boolean) {
  while (!berhenti()) {
    const pesan = db.prepare(`SELECT m.*, l.telegram_chat_id AS chat_id FROM messages m JOIN leads l ON l.id = m.lead_id
      WHERE m.status_kirim = 'antre' ORDER BY m.id LIMIT 1`).get() as (Message & { chat_id: string | null }) | undefined;
    if (!pesan) { await tidur(800); continue; }
    const token = getSetting("telegram_bot_token", db);
    if (!pesan.chat_id || !token) {
      db.prepare("UPDATE messages SET status_kirim = 'demo' WHERE id = ?").run(pesan.id);
      continue;
    }
    if (!telegram.siap) {
      if (Date.now() - Date.parse(pesan.waktu) > 60_000) db.prepare("UPDATE messages SET status_kirim = 'gagal' WHERE id = ?").run(pesan.id);
      else await tidur(1000);
      continue;
    }
    try {
      const id = await telegram.kirimPesan(pesan, pesan.chat_id);
      db.prepare("UPDATE messages SET status_kirim = 'terkirim', telegram_message_id = ? WHERE id = ?").run(id, pesan.id);
    } catch (error) {
      db.prepare("UPDATE messages SET status_kirim = 'gagal' WHERE id = ?").run(pesan.id);
      log(`Gagal mengirim pesan #${pesan.id}: ${error instanceof Error ? error.message.slice(0, 160) : "galat"}`);
    }
  }
}

function adaJobAntre(db: Db, jenis: string) {
  return !!db.prepare("SELECT 1 FROM jobs WHERE jenis = ? AND status IN ('antre', 'berjalan') LIMIT 1").get(jenis);
}

/** Penjadwal tiap menit: Sinta otomatis dan laporan Lia pukul 20.00 WITA. */
export function tikPenjadwal(db: Db, sekarang = new Date()) {
  if (!adaShowroom(db)) return; // belum ada pemilik yang mendaftar
  if (!adaJobAntre(db, "sinta")) {
    const leads = db.prepare("SELECT COUNT(*) AS n FROM leads WHERE status = 'tertarik'").get() as { n: number };
    const janji = db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE status = 'terjadwal' AND pengingat_terkirim = 0").get() as { n: number };
    if (leads.n + janji.n > 0) antrekanJob("sinta", { paksa: false }, db);
  }
  const b = bagianWita(sekarang);
  if (b.jam >= 20 && !adaJobAntre(db, "lia")) {
    const ada = db.prepare("SELECT 1 FROM daily_reports WHERE tanggal = ?").get(tanggalWita(sekarang));
    if (!ada) antrekanJob("lia", {}, db);
  }
}

export async function mulaiWorker() {
  const db = getDb();
  const hentikan = { nilai: false };
  const berhenti = () => hentikan.nilai;
  db.prepare("UPDATE jobs SET status = CASE WHEN percobaan >= 3 THEN 'gagal' ELSE 'antre' END WHERE status = 'berjalan'").run();
  db.prepare("UPDATE agent_activity SET status = 'gagal', ringkasan = ringkasan || ' (terhenti)' WHERE status = 'berjalan'").run();
  log(`Pekerja latar ${NAMA_APLIKASI} berjalan: antrean, Telegram, penjadwal.`);
  setSetting("worker_detak", sekarangIso(), db);

  const telegram = new PengelolaTelegram(db, log);
  void periksaSemua().then((hasil) => cetakPeriksa(hasil, (s) => console.log(s))).catch((e) => log(`Pemeriksaan gagal: ${e}`));

  const detak = setInterval(() => { try { setSetting("worker_detak", sekarangIso(), db); } catch { /* abaikan */ } }, 3000);
  const sinkronTelegram = async () => { try { await telegram.sinkron(); } catch (e) { log(`Telegram: ${e instanceof Error ? e.message : e}`); } };
  await sinkronTelegram();
  const tg = setInterval(sinkronTelegram, 5000);
  const jadwal = setInterval(() => { try { tikPenjadwal(db); } catch (e) { log(`Penjadwal: ${e}`); } }, 60_000);

  const tutup = async () => {
    if (hentikan.nilai) return;
    hentikan.nilai = true;
    clearInterval(detak); clearInterval(tg); clearInterval(jadwal);
    await telegram.berhenti();
    log("Pekerja latar berhenti.");
    process.exit(0);
  };
  process.on("SIGINT", tutup);
  process.on("SIGTERM", tutup);

  await Promise.all([
    jalurPekerjaan(db, false, telegram, berhenti),
    jalurPekerjaan(db, true, telegram, berhenti),
    kotakKeluar(db, telegram, berhenti),
  ]);
}

