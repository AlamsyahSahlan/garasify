import { existsSync } from "node:fs";
import { NAMA_APLIKASI } from "@/lib/merek";
import { getDb, getSetting, setSetting } from "@/server/db";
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

export function periksaTelegram(): HasilPeriksa {
  const token = getSetting("telegram_bot_token");
  const username = getSetting("telegram_bot_username");
  if (!token) return { nama: "Telegram", ok: false, pesan: "Belum tersambung (opsional untuk demo).", perbaikan: "Buat bot di @BotFather lalu tempel tokennya di halaman Pengaturan." };
  const status = getSetting("telegram_status");
  const data = status ? (JSON.parse(status) as { ok: boolean; pesan: string }) : null;
  if (data && !data.ok) return { nama: "Telegram", ok: false, pesan: data.pesan, perbaikan: "Periksa token di halaman Pengaturan dan koneksi internet." };
  return { nama: "Telegram", ok: true, pesan: username ? `Tersambung sebagai @${username}.` : "Token tersimpan, menunggu pekerja latar." };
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
