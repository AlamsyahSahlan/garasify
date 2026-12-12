import { statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { Bot, GrammyError, InlineKeyboard, InputFile, Keyboard } from "grammy";
import type { Message, Tombol } from "@/lib/types";
import { keHtmlTelegram, saringUpdate, type UpdateRingkas } from "@/lib/telegram-aturan";
import { getSetting, setSetting, type Db } from "@/server/db";
import { pathDisk } from "@/server/media";
import { prosesMasukan } from "@/server/telegram-masuk";

const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
const BATAS_VIDEO = 50 * 1024 * 1024;
const BATAS_FOTO = 10 * 1024 * 1024;

/** Maksimal 2 kali coba ulang; menghormati retry_after dari Telegram. */
export async function denganRetry<T>(fn: () => Promise<T>, tunggu: (ms: number) => Promise<unknown> = tidur): Promise<T> {
  for (let percobaan = 0; ; percobaan++) {
    try {
      return await fn();
    } catch (error) {
      if (percobaan >= 2) throw error;
      if (error instanceof GrammyError) {
        const retryAfter = error.parameters?.retry_after;
        if (retryAfter) { await tunggu(retryAfter * 1000); continue; }
        if (error.error_code < 500) throw error;
      }
      await tunggu(1000 * (percobaan + 1));
    }
  }
}

/**
 * Pembeli: tombol keyboard di bawah layar. Saat ditekan, teksnya terkirim sebagai pesan pembeli,
 * jadi pilihannya terlihat di percakapan. Pemilik ("Balas pembeli ini", "Setujui video", "Kirim foto/video"): tombol inline di pesan.
 */
function keyboard(tombol: Tombol[] | null) {
  if (!tombol?.length) return undefined;
  if (tombol.some((t) => /^(pb|sv|km):/.test(t.data))) {
    const kb = new InlineKeyboard();
    tombol.forEach((t, i) => { kb.text(t.teks.slice(0, 60), t.data); if (i < tombol.length - 1) kb.row(); });
    return kb;
  }
  const kb = new Keyboard();
  tombol.forEach((t, i) => {
    if (t.data === "__kontak") kb.requestContact(t.teks);
    else kb.text(t.teks);
    if (i < tombol.length - 1) kb.row();
  });
  return kb.resized();
}

export class PengelolaTelegram {
  bot: Bot | null = null;
  token: string | null = null;
  siap = false;

  constructor(private db: Db, private log: (pesan: string) => void) {}

  /** Membaca token dari database; memulai ulang long polling bila token berubah (tanpa restart proses). */
  async sinkron() {
    const token = getSetting("telegram_bot_token", this.db);
    if (token === this.token) return;
    await this.berhenti();
    this.token = token;
    if (!token) {
      setSetting("telegram_status", JSON.stringify({ ok: false, pesan: "Telegram belum tersambung. Tempel token bot di halaman Pengaturan." }), this.db);
      return;
    }
    const bot = new Bot(token);
    try {
      await bot.init();
    } catch (error) {
      const pesan = error instanceof GrammyError && error.error_code === 401 ? "Token bot ditolak Telegram. Buat token baru di @BotFather." : "Tidak dapat menghubungi Telegram. Periksa koneksi internet.";
      setSetting("telegram_status", JSON.stringify({ ok: false, pesan }), this.db);
      this.log(`Telegram: ${pesan}`);
      if (!(error instanceof GrammyError)) this.token = null; // coba lagi pada sinkron berikutnya
      return;
    }
    setSetting("telegram_bot_username", bot.botInfo.username ?? null, this.db);
    setSetting("telegram_bot_nama", bot.botInfo.first_name, this.db);
    // Tombol "Menu" di samping kolom ketik Telegram: pembeli bisa kembali ke menu awal kapan saja.
    await bot.api.setMyCommands([{ command: "start", description: "Menu awal: lihat daftar mobil" }])
      .catch((error: unknown) => this.log(`Telegram: menu bot gagal dipasang: ${error instanceof Error ? error.message.slice(0, 120) : "galat"}`));
    bot.on(["message", "callback_query"], async (ctx) => {
      const masukan = saringUpdate(ctx.update as unknown as UpdateRingkas);
      if (!masukan) return;
      if (masukan.jenis === "tombol") await ctx.answerCallbackQuery().catch(() => undefined);
      await prosesMasukan(masukan, this.db, (chatId, teks, tombol) => this.kirimTeks(chatId, teks, tombol ?? null).then(() => undefined),
        { unduh: (fileId, tujuan) => this.unduhBerkas(fileId, tujuan) });
    });
    bot.catch((err) => this.log(`Telegram: galat saat memproses pesan: ${err.message.slice(0, 200)}`));
    this.bot = bot;
    this.siap = true;
    setSetting("telegram_status", JSON.stringify({ ok: true, pesan: `Tersambung sebagai @${bot.botInfo.username}` }), this.db);
    this.log(`Telegram tersambung sebagai @${bot.botInfo.username} (long polling).`);
    bot.start({ allowed_updates: ["message", "callback_query"], drop_pending_updates: false }).catch((error: unknown) => {
      const pesan = error instanceof GrammyError && error.error_code === 409
        ? "Bot sedang dipakai proses lain (konflik long polling). Hentikan proses lain lalu tunggu sebentar."
        : `Long polling berhenti: ${error instanceof Error ? error.message.slice(0, 160) : "galat"}`;
      setSetting("telegram_status", JSON.stringify({ ok: false, pesan }), this.db);
      this.log(`Telegram: ${pesan}`);
      this.siap = false;
      this.bot = null;
      this.token = null;
    });
  }

  async berhenti() {
    const bot = this.bot;
    this.bot = null;
    this.siap = false;
    if (bot) await bot.stop().catch(() => undefined);
  }

  /** Mengunduh berkas yang dikirim ke bot (maksimal 20 MB, batas Bot API). */
  async unduhBerkas(fileId: string, tujuan: string) {
    if (!this.bot || !this.token) throw new Error("Bot belum tersambung.");
    const berkas = await this.bot.api.getFile(fileId);
    if (!berkas.file_path) throw new Error("Berkas tidak tersedia.");
    const res = await fetch(`https://api.telegram.org/file/bot${this.token}/${berkas.file_path}`, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`Unduhan gagal (${res.status}).`);
    await writeFile(tujuan, Buffer.from(await res.arrayBuffer()));
  }

  async kirimTeks(chatId: string, isi: string, tombol: Tombol[] | null) {
    if (!this.bot) throw new Error("Bot belum tersambung.");
    const bot = this.bot;
    return denganRetry(() => bot.api.sendMessage(chatId, keHtmlTelegram(isi).slice(0, 4000) || ".", { parse_mode: "HTML", reply_markup: keyboard(tombol) }));
  }

  /** Mengirim satu pesan antrean: aksi mengetik, jeda 1–3 detik, lalu teks/foto/video/lokasi. */
  async kirimPesan(pesan: Message, chatId: string): Promise<string> {
    if (!this.bot) throw new Error("Bot belum tersambung.");
    const bot = this.bot;
    const tombol = pesan.tombol_json ? (JSON.parse(pesan.tombol_json) as Tombol[]) : null;
    const media = pesan.lampiran_path && !pesan.lampiran_path.startsWith("lokasi:") ? pesan.lampiran_path : null;
    const foto = !!media && /\.(jpe?g|png|webp)$/i.test(media);
    await bot.api.sendChatAction(chatId, media ? (foto ? "upload_photo" : "upload_video") : "typing").catch(() => undefined);
    await tidur(1000 + Math.floor(Math.random() * 2000));
    if (media) {
      const file = pathDisk(media);
      const ukuran = statSync(file).size;
      if (ukuran < (foto ? BATAS_FOTO : BATAS_VIDEO)) {
        const caption = keHtmlTelegram(pesan.isi);
        const muatCaption = caption.length <= 1000;
        const opsi = { caption: muatCaption ? caption : undefined, parse_mode: "HTML" as const, reply_markup: muatCaption ? keyboard(tombol) : undefined };
        const simpanan = getSetting(`tg_file:${media}`, this.db);
        const kirim = async (sumber: string | InputFile) => {
          if (foto) {
            const hasil = await bot.api.sendPhoto(chatId, sumber, opsi);
            return { id: hasil.message_id, fileId: hasil.photo.at(-1)?.file_id };
          }
          const hasil = await bot.api.sendVideo(chatId, sumber, { ...opsi, supports_streaming: true });
          return { id: hasil.message_id, fileId: hasil.video?.file_id };
        };
        let hasil;
        try {
          hasil = await denganRetry(() => kirim(simpanan ?? new InputFile(file)));
        } catch (error) {
          if (!simpanan) throw error;
          hasil = await denganRetry(() => kirim(new InputFile(file)));
        }
        if (hasil.fileId) setSetting(`tg_file:${media}`, hasil.fileId, this.db);
        if (!muatCaption) {
          const teks = await this.kirimTeks(chatId, pesan.isi, tombol);
          return String(teks.message_id);
        }
        return String(hasil.id);
      }
    }
    const hasil = await this.kirimTeks(chatId, pesan.isi, tombol);
    if (pesan.lampiran_path?.startsWith("lokasi:")) {
      const [lat, lng] = pesan.lampiran_path.slice(7).split(",").map(Number);
      if (Number.isFinite(lat) && Number.isFinite(lng)) await denganRetry(() => bot.api.sendLocation(chatId, lat, lng)).catch(() => undefined);
    }
    return String(hasil.message_id);
  }
}
