import { namaMobilPendek, formatRupiah } from "@/lib/format";
import type { Agen, Job, Message, Tombol } from "@/lib/types";
import { bagianLokal, tanggalLokal } from "@/lib/waktu";
import { NAMA_APLIKASI } from "@/lib/merek";
import { balasPesan, jalankanAksi } from "@/agents/percakapan";
import { jalankanRara } from "@/agents/rara";
import { jalankanLia, jalankanSinta } from "@/agents/tugas";
import { bacaUangMuka, tabelTeks } from "@/agents/fajar";
import { getDb, getSetelan, sekarangIso, setSetelan, setSetting, type Db } from "@/server/db";
import { antrekanVideo } from "@/server/kuota";
import { ambilLead, ambilMobil, ambilShowroom, antrekanJob, catatAktivitas, cariMobilDariTeks, daftarMobil, daftarShowroom } from "@/server/repo";
import { cetakPeriksa, periksaSemua } from "@/server/periksa";
import { ArmadaTelegram } from "@/worker/telegram";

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

/** Showroom pemilik pekerjaan. Pekerjaan lama tanpa showroom_id ditelusuri dari mobil atau pembelinya. */
export function showroomJob(job: Job, db: Db): number {
  if (job.showroom_id) return job.showroom_id;
  const p = JSON.parse(job.payload_json || "{}") as Record<string, unknown>;
  const dariMobil = p.car_id ? ambilMobil(Number(p.car_id), db)?.showroom_id : undefined;
  const dariLead = p.lead_id ? ambilLead(Number(p.lead_id), db)?.showroom_id : undefined;
  const sid = dariMobil ?? dariLead ?? daftarShowroom(db)[0]?.id;
  if (!sid) throw new Error("Showroom untuk pekerjaan ini tidak ditemukan.");
  return sid;
}

export async function perintah(sid: number, agen: Agen, teks: string, db: Db) {
  const t = teks.toLowerCase();
  const mobil = daftarMobil(sid, db);
  const car = cariMobilDariTeks(teks, mobil);
  catatAktivitas(sid, { agen, aksi: "perintah_pemilik", ringkasan: `Perintah pemilik: ${teks.slice(0, 200)}` }, db);
  if (agen === "rara") {
    if (!car) {
      catatAktivitas(sid, { agen, aksi: "perintah_diterima", ringkasan: "Sebutkan nama model mobil, misalnya: buat ulang video Avanza.", status: "gagal" }, db);
      return;
    }
    const hasil = antrekanVideo(sid, car.id, {}, db);
    catatAktivitas(sid, hasil.ok
      ? { agen, aksi: "perintah_diterima", ringkasan: `Membuat ulang video ${namaMobilPendek(car)}` }
      : { agen, aksi: "kuota_habis", ringkasan: hasil.pesan, status: "gagal" }, db);
    return;
  }
  if (agen === "sinta") { jalankanSinta(sid, { paksa: /sekarang|jalankan|kirim/.test(t) }, db); return; }
  if (agen === "lia") { await jalankanLia(sid, {}, db); return; }
  if (agen === "fajar") {
    if (!car) { catatAktivitas(sid, { agen, aksi: "perintah_diterima", ringkasan: "Sebutkan model mobil dan uang muka, misalnya: simulasi Avanza dp 30%.", status: "gagal" }, db); return; }
    const showroom = ambilShowroom(sid, db);
    const dp = bacaUangMuka(teks, car.harga) ?? Math.round(car.harga * 0.2);
    catatAktivitas(sid, { agen, aksi: "simulasi_internal", ringkasan: `Simulasi ${namaMobilPendek(car)} uang muka ${formatRupiah(dp)}:\n${tabelTeks(car, dp, showroom.bunga_flat_per_tahun)}` }, db);
    return;
  }
  // Dimas: perintah disimpan sebagai catatan tambahan dari pemilik showroom ini.
  setSetelan(sid, "dimas_catatan", teks.slice(0, 500), db);
  catatAktivitas(sid, { agen, aksi: "perintah_diterima", ringkasan: `Catatan baru untuk Dimas disimpan: ${teks.slice(0, 160)}` }, db);
}

async function prosesJob(job: Job, db: Db, armada: ArmadaTelegram) {
  const p = JSON.parse(job.payload_json || "{}") as Record<string, unknown>;
  const sid = showroomJob(job, db);
  switch (job.jenis) {
    case "rara": await jalankanRara(job.id, Number(p.car_id), { setujui: !!p.setujui, tanpaCopilot: !!p.tanpaCopilot, revisiId: p.revisi_id ? Number(p.revisi_id) : undefined }, db); break;
    case "balas_pesan": {
      const chat = (db.prepare("SELECT telegram_chat_id FROM leads WHERE id = ?").get(Number(p.lead_id)) as { telegram_chat_id: string | null } | undefined)?.telegram_chat_id;
      const telegram = armada.ambil(sid);
      const berhenti = chat && telegram?.siap ? telegram.ketikSelama(chat) : undefined;
      try {
        await balasPesan(Number(p.lead_id), db, { paksa: !!p.paksa });
      } finally {
        berhenti?.();
      }
      break;
    }
    case "aksi": await jalankanAksi(Number(p.lead_id), String(p.data), db); break;
    case "sinta": jalankanSinta(sid, { paksa: !!p.paksa }, db); break;
    case "lia": await jalankanLia(sid, {}, db); break;
    case "perintah": await perintah(sid, p.agen as Agen, String(p.teks ?? ""), db); break;
    case "kirim_pemilik": {
      const pemilik = getSetelan(sid, "telegram_owner_chat_id", db);
      const telegram = armada.ambil(sid);
      if (!pemilik || !telegram?.siap) {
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
      if (p.laporan_id) db.prepare("UPDATE daily_reports SET terkirim_telegram = 1 WHERE id = ? AND showroom_id = ?").run(Number(p.laporan_id), sid);
      break;
    }
    default: throw new Error(`Jenis pekerjaan tidak dikenal: ${job.jenis}`);
  }
}

async function jalurPekerjaan(db: Db, jalurMedia: boolean, armada: ArmadaTelegram, berhenti: () => boolean) {
  while (!berhenti()) {
    const job = ambilJobBerikut(db, jalurMedia);
    if (!job) { await tidur(jalurMedia ? 700 : 250); continue; }
    try {
      await prosesJob(job, db, armada);
      selesai(db, job);
    } catch (error) {
      selesai(db, job, error);
    }
  }
}

/** Mengirim pesan antrean lewat bot showroom masing-masing; tanpa bot, pesan ditandai "demo". */
async function kotakKeluar(db: Db, armada: ArmadaTelegram, berhenti: () => boolean) {
  while (!berhenti()) {
    const pesan = db.prepare(`SELECT m.*, l.telegram_chat_id AS chat_id, l.showroom_id AS sid FROM messages m JOIN leads l ON l.id = m.lead_id
      WHERE m.status_kirim = 'antre' ORDER BY m.id LIMIT 1`).get() as (Message & { chat_id: string | null; sid: number }) | undefined;
    if (!pesan) { await tidur(250); continue; }
    const token = getSetelan(pesan.sid, "telegram_bot_token", db);
    if (!pesan.chat_id || !token) {
      db.prepare("UPDATE messages SET status_kirim = 'demo' WHERE id = ?").run(pesan.id);
      continue;
    }
    const telegram = armada.ambil(pesan.sid);
    if (!telegram?.siap) {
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

function adaJobAntre(db: Db, sid: number, jenis: string) {
  return !!db.prepare("SELECT 1 FROM jobs WHERE showroom_id = ? AND jenis = ? AND status IN ('antre', 'berjalan') LIMIT 1").get(sid, jenis);
}

/** Penjadwal tiap menit untuk setiap showroom: Sinta otomatis dan laporan Lia pukul 20.00 waktu setempat showroom. */
export function tikPenjadwal(db: Db, sekarang = new Date()) {
  for (const showroom of daftarShowroom(db)) {
    const sid = showroom.id;
    if (!adaJobAntre(db, sid, "sinta")) {
      const leads = db.prepare("SELECT COUNT(*) AS n FROM leads WHERE showroom_id = ? AND status = 'tertarik'").get(sid) as { n: number };
      const janji = db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE showroom_id = ? AND status = 'terjadwal' AND pengingat_terkirim = 0").get(sid) as { n: number };
      if (leads.n + janji.n > 0) antrekanJob(sid, "sinta", { paksa: false }, db);
    }
    const zona = showroom.zona_waktu;
    if (bagianLokal(sekarang, zona).jam >= 20 && !adaJobAntre(db, sid, "lia")) {
      const ada = db.prepare("SELECT 1 FROM daily_reports WHERE showroom_id = ? AND tanggal = ?").get(sid, tanggalLokal(sekarang, zona));
      if (!ada) antrekanJob(sid, "lia", {}, db);
    }
  }
}

export async function mulaiWorker() {
  const db = getDb();
  const hentikan = { nilai: false };
  const berhenti = () => hentikan.nilai;
  db.prepare("UPDATE jobs SET status = CASE WHEN percobaan >= 3 THEN 'gagal' ELSE 'antre' END WHERE status = 'berjalan'").run();
  db.prepare("UPDATE agent_activity SET status = 'gagal', ringkasan = ringkasan || ' (terhenti)' WHERE status = 'berjalan'").run();
  log(`Pekerja latar ${NAMA_APLIKASI} berjalan: antrean, Telegram semua showroom, penjadwal.`);
  setSetting("worker_detak", sekarangIso(), db);

  const armada = new ArmadaTelegram(db, log);
  void periksaSemua().then((hasil) => cetakPeriksa(hasil, (s) => console.log(s))).catch((e) => log(`Pemeriksaan gagal: ${e}`));

  const detak = setInterval(() => { try { setSetting("worker_detak", sekarangIso(), db); } catch { /* abaikan */ } }, 3000);
  const sinkronTelegram = async () => { try { await armada.sinkron(); } catch (e) { log(`Telegram: ${e instanceof Error ? e.message : e}`); } };
  await sinkronTelegram();
  const tg = setInterval(sinkronTelegram, 5000);
  const jadwal = setInterval(() => { try { tikPenjadwal(db); } catch (e) { log(`Penjadwal: ${e}`); } }, 60_000);

  const tutup = async () => {
    if (hentikan.nilai) return;
    hentikan.nilai = true;
    clearInterval(detak); clearInterval(tg); clearInterval(jadwal);
    await armada.berhenti();
    log("Pekerja latar berhenti.");
    process.exit(0);
  };
  process.on("SIGINT", tutup);
  process.on("SIGTERM", tutup);

  await Promise.all([
    jalurPekerjaan(db, false, armada, berhenti),
    jalurPekerjaan(db, true, armada, berhenti),
    kotakKeluar(db, armada, berhenti),
  ]);
}
