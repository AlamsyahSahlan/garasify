const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;
const GAUL = /\b(gan|agan|sis|sist|bro|bos|yg|dgn|tdk|gk|ga|gak|nggak|udah|udh|aja|dong|deh|sih|kak|kakak|min|mimin|banget|bgt|lho|loh|nih|tuh|oke|ok|cuy|guys)\b/i;

/** Membersihkan teks agen: hapus emoji, markdown tebal, spasi berlebih. */
export function bersihkanTeksAgen(teks: string): string {
  return teks
    .replace(EMOJI, "")
    .replace(/\*\*|__/g, "")
    .replace(/^["'\s]+|["'\s]+$/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function adaEmoji(teks: string): boolean {
  return new RegExp(EMOJI.source, "u").test(teks);
}

/** Lulus bila tidak ada emoji dan tidak ada kata gaul/singkatan chat. */
export function lolosGayaFormal(teks: string): boolean {
  return !adaEmoji(teks) && !GAUL.test(teks);
}

/** Memotong ke maksimal n kalimat. */
export function batasiKalimat(teks: string, n = 3): string {
  const kalimat = teks.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/);
  return kalimat.slice(0, n).join(" ").trim();
}
