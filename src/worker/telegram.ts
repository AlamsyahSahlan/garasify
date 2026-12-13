import { statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { Bot, GrammyError, InlineKeyboard, InputFile, Keyboard } from "grammy";
import type { Message, Tombol } from "@/lib/types";
import { jenisLampiran, namaBerkasLampiran } from "@/lib/lampiran";
import { deskripsiBot, keHtmlTelegram, saringUpdate, type UpdateRingkas } from "@/lib/telegram-aturan";
import { getSetelan, setSetelan, type Db } from "@/server/db";
import { pathDisk } from "@/server/media";
import { ambilShowroom } from "@/server/repo";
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
 * jadi pilihannya terlihat di percakapan. Tombol pendek yang berpasangan (mis. pilihan DP atau navigasi halaman)
 * disusun 2 kolom agar lebih ringkas di HP. Pemilik ("Balas pembeli ini", "Setujui video", "Kirim foto/video"): tombol inline di pesan.
 */
function keyboard(tombol: Tombol[] | null) {
  if (!tombol?.length) return undefined;
  if (tombol.some((t) => /^(pb|sv|km):/.test(t.data))) {
    const kb = new InlineKeyboard();
    tombol.forEach((t, i) => { kb.text(t.teks.slice(0, 60), t.data); if (i < tombol.length - 1) kb.row(); });
    return kb;
  }
  const kb = new Keyboard();
  const pendek = (t: Tombol) => t.data !== "__kontak" && !t.data.startsWith("m:") && !t.data.startsWith("s:") && t.teks.length <= 24;
  for (let i = 0; i < tombol.length; i++) {
    const t = tombol[i];
    if (t.data === "__kontak") {
      kb.requestContact(t.teks);
    } else {
      kb.text(t.teks);
      const berikut = tombol[i + 1];
      if (berikut && pendek(t) && pendek(berikut)) {
        kb.text(berikut.teks);
        i++;
      }
    }
    if (i < tombol.length - 1) kb.row();
  }
  return kb.resized();
}

/** Satu bot Telegram milik satu showroom. */
export class PengelolaTelegram {
  bot: Bot | null = null;
  token: string | null = null;
  siap = false;

  constructor(readonly sid: number, private db: Db, private log: (pesan: string) => void) {}

  private setelan(key: string, value: string | null) {
    setSetelan(this.sid, key, value, this.db);
  }

  /** Membaca token showroom dari database; memulai ulang long polling bila token berubah (tanpa restart proses). */
  async sinkron() {
    const token = getSetelan(this.sid, "telegram_bot_token", this.db);
    if (token === this.token) return;
    await this.berhenti();
    this.token = token;
    if (!token) {
      this.setelan("telegram_status", JSON.stringify({ ok: false, pesan: "Telegram belum tersambung. Tempel token bot di halaman Pengaturan." }));
      return;
    }
    const bot = new Bot(token);
    try {
      await bot.init();
    } catch (error) {
      const pesan = error instanceof GrammyError && error.error_code === 401 ? "Token bot ditolak Telegram. Buat token baru di @BotFather." : "Tidak dapat menghubungi Telegram. Periksa koneksi internet.";
      this.setelan("telegram_status", JSON.stringify({ ok: false, pesan }));
      this.log(`Telegram showroom #${this.sid}: ${pesan}`);
      if (!(error instanceof GrammyError)) this.token = null; // coba lagi pada sinkron berikutnya
      return;
    }
    this.setelan("telegram_bot_username", bot.botInfo.username ?? null);
    this.setelan("telegram_bot_nama", bot.botInfo.first_name);
    // Tombol "Menu" di samping kolom ketik Telegram: pembeli bisa kembali ke menu awal kapan saja.
    await bot.api.setMyCommands([{ command: "start", description: "Menu awal: lihat daftar mobil" }])
      .catch((error: unknown) => this.log(`Telegram: menu gagal dipasang: ${error instanceof Error ? error.message.slice(0, 120) : "galat"}`));
    await this.pasangDeskripsi(bot)
      .catch((error: unknown) => this.log(`Telegram: deskripsi bot gagal dipasang: ${error instanceof Error ? error.message.slice(0, 120) : "galat"}`));
    bot.on(["message", "callback_query"], async (ctx) => {
      const masukan = saringUpdate(ctx.update as unknown as UpdateRingkas);
      if (!masukan) return;
      if (masukan.jenis === "tombol") await ctx.answerCallbackQuery().catch(() => undefined);
      await prosesMasukan(this.sid, masukan, this.db, (chatId, teks, tombol) => this.kirimTeks(chatId, teks, tombol ?? null).then(() => undefined),
        { unduh: (fileId, tujuan) => this.unduhBerkas(fileId, tujuan) });
    });
    bot.catch((err) => this.log(`Telegram: galat saat memproses pesan: ${err.message.slice(0, 200)}`));
    this.bot = bot;
    this.siap = true;
    this.setelan("telegram_status", JSON.stringify({ ok: true, pesan: `Tersambung sebagai @${bot.botInfo.username}` }));
    this.log(`Telegram showroom #${this.sid} tersambung sebagai @${bot.botInfo.username} (long polling).`);
    bot.start({ allowed_updates: ["message", "callback_query"], drop_pending_updates: false }).catch((error: unknown) => {
      const pesan = error instanceof GrammyError && error.error_code === 409
        ? "Bot sedang dipakai proses lain (konflik long polling). Hentikan proses lain lalu tunggu sebentar."
        : `Long polling berhenti: ${error instanceof Error ? error.message.slice(0, 160) : "galat"}`;
      this.setelan("telegram_status", JSON.stringify({ ok: false, pesan }));
      this.log(`Telegram showroom #${this.sid}: ${pesan}`);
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

  /** Mengisi deskripsi bot (layar chat kosong sebelum Mulai) hanya bila masih kosong, agar isian pemilik di @BotFather tidak tertimpa. */
  private async pasangDeskripsi(bot: Bot) {
    const teks = deskripsiBot(ambilShowroom(this.sid, this.db));
    const [panjang, singkat] = await Promise.all([bot.api.getMyDescription(), bot.api.getMyShortDescription()]);
    if (!panjang.description.trim()) await bot.api.setMyDescription(teks.panjang);
    if (!singkat.short_description.trim()) await bot.api.setMyShortDescription(teks.singkat);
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

  /** Status "sedang mengetik" diulang tiap 4 detik selama agen menyiapkan jawaban (misalnya menunggu Copilot), agar pembeli tahu chatnya sedang dibalas. */
  ketikSelama(chatId: string): () => void {
    if (!this.bot) return () => undefined;
    const bot = this.bot;
    const ketik = () => { void bot.api.sendChatAction(chatId, "typing").catch(() => undefined); };
    ketik();
    const timer = setInterval(ketik, 4000);
    return () => clearInterval(timer);
  }

  async kirimTeks(chatId: string, isi: string, tombol: Tombol[] | null) {
    if (!this.bot) throw new Error("Bot belum tersambung.");
    const bot = this.bot;
    return denganRetry(() => bot.api.sendMessage(chatId, keHtmlTelegram(isi).slice(0, 4000) || ".", { parse_mode: "HTML", reply_markup: keyboard(tombol) }));
  }

  /** Mengirim satu pesan antrean: kirim status mengetik lalu langsung kirim teks/foto/video/dokumen/lokasi tanpa jeda buatan. */
  async kirimPesan(pesan: Message, chatId: string): Promise<string> {
    if (!this.bot) throw new Error("Bot belum tersambung.");
    const bot = this.bot;
    const tombol = pesan.tombol_json ? (JSON.parse(pesan.tombol_json) as Tombol[]) : null;
    const media = pesan.lampiran_path && !pesan.lampiran_path.startsWith("lokasi:") ? pesan.lampiran_path : null;
    const jenis = jenisLampiran(media);
    const foto = jenis === "foto";
    const suara = jenis === "suara";
    // Telegram hanya memutar MP4/MOV sebagai video; WEBM dan berkas kantor dikirim sebagai dokumen dengan nama aslinya.
    const dokumen = jenis === "dokumen" || (jenis === "video" && !/\.(mp4|mov|m4v)$/i.test(media!));
    await bot.api.sendChatAction(chatId, media ? (foto ? "upload_photo" : suara ? "upload_voice" : dokumen ? "upload_document" : "upload_video") : "typing").catch(() => undefined);
    if (media && suara) {
      // Pesan suara pembeli yang diteruskan ke pemilik.
      const file = pathDisk(media);
      if (statSync(file).size < BATAS_VIDEO) {
        const caption = keHtmlTelegram(pesan.isi).slice(0, 1000);
        const opsi = { caption, parse_mode: "HTML" as const, reply_markup: keyboard(tombol) };
        const hasil = await denganRetry<{ message_id: number }>(() => (/\.(ogg|oga|opus)$/i.test(media)
          ? bot.api.sendVoice(chatId, new InputFile(file), opsi)
          : bot.api.sendAudio(chatId, new InputFile(file), opsi)));
        return String(hasil.message_id);
      }
    }
    if (media && !suara) {
      const file = pathDisk(media);
      const ukuran = statSync(file).size;
      if (ukuran < (foto ? BATAS_FOTO : BATAS_VIDEO)) {
        const caption = keHtmlTelegram(pesan.isi);
        const muatCaption = caption.length <= 1000;
        const opsi = { caption: muatCaption && caption ? caption : undefined, parse_mode: "HTML" as const, reply_markup: muatCaption ? keyboard(tombol) : undefined };
        const simpanan = getSetelan(this.sid, `tg_file:${media}`, this.db);
        const kirim = async (sumber: string | InputFile) => {
          if (foto) {
            const hasil = await bot.api.sendPhoto(chatId, sumber, opsi);
            return { id: hasil.message_id, fileId: hasil.photo.at(-1)?.file_id };
          }
          if (dokumen) {
            const hasil = await bot.api.sendDocument(chatId, typeof sumber === "string" ? sumber : new InputFile(file, namaBerkasLampiran(media)), opsi);
            return { id: hasil.message_id, fileId: hasil.document?.file_id };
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
        if (hasil.fileId) this.setelan(`tg_file:${media}`, hasil.fileId);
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

/**
 * Semua bot Telegram yang berjalan bersamaan: satu bot per showroom yang menyambungkan tokennya.
 * Token yang sama tidak boleh dipakai dua showroom (Telegram menolak dua long polling untuk satu bot).
 */
export class ArmadaTelegram {
  private bot = new Map<number, PengelolaTelegram>();

  constructor(private db: Db, private log: (pesan: string) => void) {}

  ambil(sid: number): PengelolaTelegram | undefined {
    return this.bot.get(sid);
  }

  async sinkron() {
    const baris = this.db.prepare(`SELECT showroom_id, value FROM showroom_settings
      WHERE key = 'telegram_bot_token' AND value IS NOT NULL AND showroom_id IN (SELECT id FROM showroom) ORDER BY showroom_id`).all() as { showroom_id: number; value: string }[];
    const dipakai = new Map<string, number>();
    const aktif = new Set<number>();
    for (const b of baris) {
      const pemakai = dipakai.get(b.value);
      if (pemakai !== undefined) {
        setSetelan(b.showroom_id, "telegram_status", JSON.stringify({ ok: false, pesan: "Token bot ini sudah dipakai showroom lain. Buat bot baru di @BotFather." }), this.db);
        continue;
      }
      dipakai.set(b.value, b.showroom_id);
      aktif.add(b.showroom_id);
      let pengelola = this.bot.get(b.showroom_id);
      if (!pengelola) {
        pengelola = new PengelolaTelegram(b.showroom_id, this.db, this.log);
        this.bot.set(b.showroom_id, pengelola);
      }
      try {
        await pengelola.sinkron();
      } catch (error) {
        this.log(`Telegram showroom #${b.showroom_id}: ${error instanceof Error ? error.message : error}`);
      }
    }
    for (const [sid, pengelola] of this.bot) {
      if (aktif.has(sid)) continue;
      await pengelola.berhenti();
      this.bot.delete(sid);
    }
  }

  async berhenti() {
    await Promise.all([...this.bot.values()].map((b) => b.berhenti()));
    this.bot.clear();
  }

  get jumlahSiap() {
    return [...this.bot.values()].filter((b) => b.siap).length;
  }
}