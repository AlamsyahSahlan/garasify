import { existsSync } from "node:fs";
import { NAMA_APLIKASI } from "@/lib/merek";
import { getDb, setSetting } from "@/server/db";
import { periksaCopilot } from "@/server/copilot";
import { jalankanProses, pathFfmpeg, pathFfprobe } from "@/server/video";

export type HasilPeriksa = { nama: string; ok: boolean; pesan: string; perbaikan?: string };

let cacheFfmpeg: { waktu: number; hasil: HasilPeriksa } | null = null;

export async function periksaFfmpeg(): Promise<HasilPeriksa> {
  if (cacheFfmpeg && Date.now() - cacheFfmpeg.waktu < 60_000) return cacheFfmpeg.hasil;
  const hasil = await periksaFfmpegLangsung();
  cacheFfmpeg = { waktu: Date.now(), hasil };
  return hasil;
}

async function periksaFfmpegLangsung(): Promise<HasilPeriksa> {
  const ff = pathFfmpeg();
  const fp = pathFfprobe();
  if (!ff || !fp || !existsSync(ff) || !existsSync(fp)) {
    return { nama: "FFmpeg", ok: false, pesan: "FFmpeg atau FFprobe tidak ditemukan.", perbaikan: "Jalankan npm install sekali lagi agar paket ffmpeg-static dan ffprobe-static terunduh lengkap." };
  }
  try {
    const { stdout } = await jalankanProses(ff, ["-version"], { batasMs: 15000 });
    return { nama: "FFmpeg", ok: true, pesan: stdout.split("\n")[0].slice(0, 80) };
  } catch {
    return { nama: "FFmpeg", ok: false, pesan: "FFmpeg tidak dapat dijalankan.", perbaikan: "Hapus folder node_modules\\ffmpeg-static lalu jalankan npm install." };
  }
}

export function periksaDatabase(): HasilPeriksa {
  try {
    const db = getDb();
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM cars").get() as { n: number };
    return { nama: "Database", ok: true, pesan: `SQLite siap (${n} mobil).` };
  } catch (error) {
    return { nama: "Database", ok: false, pesan: `Database tidak dapat dibuka: ${error instanceof Error ? error.message : "galat"}`, perbaikan: "Tutup program lain yang memakai data\\kemudi.sqlite, lalu jalankan npm run demo:reset." };
  }
}

/** Ringkasan bot Telegram semua showroom (setiap showroom memakai bot sendiri). */
export function periksaTelegram(): HasilPeriksa {
  const db = getDb();
  const bot = db.prepare(`SELECT s.nama, b.value AS username FROM showroom_settings t JOIN showroom s ON s.id = t.showroom_id
    LEFT JOIN showroom_settings b ON b.showroom_id = t.showroom_id AND b.key = 'telegram_bot_username'
    WHERE t.key = 'telegram_bot_token' AND t.value IS NOT NULL ORDER BY s.id`).all() as { nama: string; username: string | null }[];
  if (!bot.length) return { nama: "Telegram", ok: false, pesan: "Belum ada showroom yang menyambungkan bot (opsional untuk demo).", perbaikan: "Buat bot di @BotFather lalu tempel tokennya di halaman Pengaturan." };
  return { nama: "Telegram", ok: true, pesan: `${bot.length} bot showroom: ${bot.map((b) => `${b.nama}${b.username ? ` (@${b.username})` : ""}`).join(", ")}.` };
}

export async function periksaSemua(): Promise<HasilPeriksa[]> {
  const copilot = await periksaCopilot();
  const hasil: HasilPeriksa[] = [
    periksaDatabase(),
    await periksaFfmpeg(),
    {
      nama: "Copilot", ok: copilot.ok, pesan: copilot.pesan,
      perbaikan: copilot.ok ? undefined : "Agen tetap berjalan dengan mode cadangan. Untuk mengaktifkan Copilot, login ke GitHub Copilot CLI dengan akun Windows yang sama, pastikan KEMUDI_COPILOT=aktif di .env.local, lalu jalankan ulang npm run demo.",
    },
    periksaTelegram(),
  ];
  setSetting("status_sistem", JSON.stringify({ waktu: new Date().toISOString(), hasil }));
  setSetting("copilot_status", JSON.stringify({ ok: copilot.ok, pesan: copilot.pesan, waktu: new Date().toISOString() }));
  return hasil;
}

export function cetakPeriksa(hasil: HasilPeriksa[], log: (s: string) => void = console.log) {
  log(`Pemeriksaan sistem ${NAMA_APLIKASI}:`);
  for (const h of hasil) {
    log(`  [${h.ok ? "OK" : "PERLU PERHATIAN"}] ${h.nama}: ${h.pesan}`);
    if (!h.ok && h.perbaikan) log(`      Cara memperbaiki: ${h.perbaikan}`);
  }
}
