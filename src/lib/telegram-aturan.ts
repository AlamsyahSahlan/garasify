/** Aturan Telegram yang dapat diuji tanpa jaringan. */

export type UpdateRingkas = {
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    from?: { id: number; is_bot: boolean; first_name?: string; last_name?: string; username?: string };
    text?: string;
    caption?: string;
    contact?: { phone_number: string; user_id?: number };
    photo?: { file_id: string; file_size?: number; width: number; height: number }[];
    video?: { file_id: string; file_size?: number; mime_type?: string; duration?: number };
    video_note?: { file_id: string; file_size?: number; duration?: number };
    voice?: { file_id: string; file_size?: number; mime_type?: string; duration?: number };
    audio?: { file_id: string; file_size?: number; mime_type?: string; file_name?: string; duration?: number };
    document?: { file_id: string; file_size?: number; mime_type?: string; file_name?: string };
    sticker?: { file_id: string; file_size?: number; emoji?: string; is_animated?: boolean; is_video?: boolean };
  };
  edited_message?: unknown;
  channel_post?: unknown;
  edited_channel_post?: unknown;
  callback_query?: {
    id: string;
    from: { id: number; is_bot: boolean; first_name?: string; last_name?: string; username?: string };
    message?: { chat: { id: number; type: string } };
    data?: string;
  };
};

export type TipeMediaTelegram = "foto" | "video" | "suara" | "dokumen" | "stiker";

export type MasukanTelegram =
  | { jenis: "pesan"; chatId: string; nama: string; username: string | null; teks: string; messageId: number }
  | { jenis: "kontak"; chatId: string; nama: string; username: string | null; telepon: string }
  | { jenis: "tombol"; chatId: string; nama: string; username: string | null; data: string; callbackId: string }
  | {
      jenis: "media"; chatId: string; nama: string; username: string | null;
      fileId: string; tipe: TipeMediaTelegram; ekstensi: string; ukuran: number | null;
      caption: string | null; namaBerkas: string | null; durasi: number | null; messageId: number;
    };

const EKSTENSI: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
  "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/wav": "wav",
  "application/pdf": "pdf",
};

function ekstensiDokumen(nama?: string, mime?: string): string {
  if (mime && EKSTENSI[mime]) return EKSTENSI[mime];
  const m = nama?.match(/\.([a-zA-Z0-9]{1,8})$/);
  return m ? m[1].toLowerCase() : "bin";
}

/** Foto, video, pesan suara/audio, dokumen, atau stiker dalam satu pesan. */
function bacaMedia(m: NonNullable<UpdateRingkas["message"]>): {
  fileId: string; tipe: TipeMediaTelegram; ekstensi: string; ukuran: number | null; namaBerkas: string | null; durasi: number | null;
} | null {
  if (m.photo?.length) {
    const besar = m.photo[m.photo.length - 1];
    return { fileId: besar.file_id, tipe: "foto", ekstensi: "jpg", ukuran: besar.file_size ?? null, namaBerkas: null, durasi: null };
  }
  if (m.video) {
    return { fileId: m.video.file_id, tipe: "video", ekstensi: EKSTENSI[m.video.mime_type ?? ""] ?? "mp4", ukuran: m.video.file_size ?? null, namaBerkas: null, durasi: m.video.duration ?? null };
  }
  if (m.video_note) {
    return { fileId: m.video_note.file_id, tipe: "video", ekstensi: "mp4", ukuran: m.video_note.file_size ?? null, namaBerkas: null, durasi: m.video_note.duration ?? null };
  }
  if (m.voice) {
    return { fileId: m.voice.file_id, tipe: "suara", ekstensi: EKSTENSI[m.voice.mime_type ?? ""] ?? "ogg", ukuran: m.voice.file_size ?? null, namaBerkas: null, durasi: m.voice.duration ?? null };
  }
  if (m.audio) {
    return { fileId: m.audio.file_id, tipe: "suara", ekstensi: EKSTENSI[m.audio.mime_type ?? ""] ?? "mp3", ukuran: m.audio.file_size ?? null, namaBerkas: m.audio.file_name?.slice(0, 120) ?? null, durasi: m.audio.duration ?? null };
  }
  if (m.sticker) {
    return { fileId: m.sticker.file_id, tipe: "stiker", ekstensi: m.sticker.is_video ? "webm" : "webp", ukuran: m.sticker.file_size ?? null, namaBerkas: null, durasi: null };
  }
  const d = m.document;
  if (d) {
    const mime = d.mime_type ?? "";
    const namaBerkas = d.file_name?.slice(0, 120) ?? null;
    if (EKSTENSI[mime] && mime.startsWith("image/")) {
      return { fileId: d.file_id, tipe: "foto", ekstensi: EKSTENSI[mime], ukuran: d.file_size ?? null, namaBerkas, durasi: null };
    }
    if (EKSTENSI[mime] && mime.startsWith("video/")) {
      return { fileId: d.file_id, tipe: "video", ekstensi: EKSTENSI[mime], ukuran: d.file_size ?? null, namaBerkas, durasi: null };
    }
    return { fileId: d.file_id, tipe: "dokumen", ekstensi: ekstensiDokumen(d.file_name, d.mime_type), ukuran: d.file_size ?? null, namaBerkas, durasi: null };
  }
  return null;
}

function namaDari(from?: { first_name?: string; last_name?: string; username?: string }) {
  const nama = [from?.first_name, from?.last_name].filter(Boolean).join(" ").trim();
  return (nama || from?.username || "Pembeli Telegram").slice(0, 80);
}

/** Hanya chat pribadi dari manusia. Grup, channel, bot, dan pesan diedit diabaikan. */
export function saringUpdate(u: UpdateRingkas): MasukanTelegram | null {
  if (u.edited_message || u.channel_post || u.edited_channel_post) return null;
  if (u.callback_query) {
    const q = u.callback_query;
    if (q.from.is_bot || !q.data) return null;
    if (q.message && q.message.chat.type !== "private") return null;
    return { jenis: "tombol", chatId: String(q.from.id), nama: namaDari(q.from), username: q.from.username ?? null, data: q.data.slice(0, 64), callbackId: q.id };
  }
  const m = u.message;
  if (!m || m.chat.type !== "private" || !m.from || m.from.is_bot) return null;
  if (m.contact) {
    if (m.contact.user_id && m.contact.user_id !== m.from.id) return null;
    return { jenis: "kontak", chatId: String(m.chat.id), nama: namaDari(m.from), username: m.from.username ?? null, telepon: m.contact.phone_number.slice(0, 30) };
  }
  const media = bacaMedia(m);
  if (media) {
    return { jenis: "media", chatId: String(m.chat.id), nama: namaDari(m.from), username: m.from.username ?? null, ...media, caption: m.caption?.trim().slice(0, 1000) || null, messageId: m.message_id };
  }
  if (typeof m.text !== "string" || !m.text.trim()) return null;
  return { jenis: "pesan", chatId: String(m.chat.id), nama: namaDari(m.from), username: m.from.username ?? null, teks: m.text.slice(0, 2000), messageId: m.message_id };
}

/** "/start" atau "/start mobil_12" (juga "/start@NamaBot mobil_12"). */
export function bacaStart(teks: string): { start: boolean; carId: number | null } {
  const m = teks.trim().match(/^\/start(?:@\w+)?(?:\s+(\S+))?$/i);
  if (!m) return { start: false, carId: null };
  const payload = m[1]?.match(/^mobil_(\d{1,9})$/);
  return { start: true, carId: payload ? Number(payload[1]) : null };
}

/** "/pemilik 123456" atau tautan sekali ketuk t.me/bot?start=pemilik_123456 → "123456". */
export function bacaPemilik(teks: string): string | null {
  const m = teks.trim().match(/^\/pemilik(?:@\w+)?\s+(\d{6})$/i) ?? teks.trim().match(/^\/start(?:@\w+)?\s+pemilik_(\d{6})$/i);
  return m ? m[1] : null;
}

export function escapeHtml(teks: string): string {
  return teks.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Blok ``` menjadi <pre> (monospace) untuk parse_mode HTML. */
export function keHtmlTelegram(isi: string): string {
  return isi.split(/```/).map((bagian, i) => (i % 2 === 1 ? `<pre>${escapeHtml(bagian.replace(/^\n|\n$/g, ""))}</pre>` : escapeHtml(bagian))).join("").trim();
}

export function formatTokenValid(token: string): boolean {
  return /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(token.trim());
}

export function tautanBot(username: string, carId?: number): string {
  return `https://t.me/${username}${carId ? `?start=mobil_${carId}` : ""}`;
}

/** Deskripsi bot yang tampil di layar chat kosong sebelum pembeli menekan Mulai (maks. 512 huruf) dan di profil bot (maks. 120 huruf). */
export function deskripsiBot(showroom: { nama: string; kota: string }): { panjang: string; singkat: string } {
  const nama = showroom.nama.toLowerCase().includes(showroom.kota.toLowerCase()) ? showroom.nama : `${showroom.nama}, ${showroom.kota}`;
  return {
    panjang: (`Selamat datang di ${nama}.\n\nTekan Mulai untuk melihat stok mobil, harga, video, simulasi kredit, dan jadwal kunjungan. ` +
      "Pertanyaan dibalas otomatis 24 jam; tawar-menawar dibantu langsung oleh pemilik showroom.").slice(0, 512),
    singkat: `Stok mobil ${nama}: harga, video, simulasi kredit, dan jadwal kunjungan 24 jam.`.slice(0, 120),
  };
}

export function kodePemilikBaru(): string {
  const angka = new Uint32Array(1);
  globalThis.crypto.getRandomValues(angka);
  return String(100000 + (angka[0] % 900000));
}
