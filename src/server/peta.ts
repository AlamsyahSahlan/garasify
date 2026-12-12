import { bacaKoordinat, type Koordinat } from "@/lib/peta";

const TAUTAN_MAPS = /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)/i;

/**
 * Titik lokasi dari isian Pengaturan. Tautan pendek Google Maps (maps.app.goo.gl) diikuti alihannya
 * untuk mengambil koordinat. Mengembalikan null bila kosong, "salah" bila koordinat tidak ditemukan.
 */
export async function koordinatDariIsian(isian: string): Promise<Koordinat | null | "salah"> {
  const teks = isian.trim();
  if (!teks) return null;
  const langsung = bacaKoordinat(teks);
  if (langsung) return langsung;
  if (!TAUTAN_MAPS.test(teks)) return "salah";
  let url = teks;
  try {
    for (let i = 0; i < 5; i++) {
      const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
      const lokasi = res.headers.get("location");
      if (!lokasi) break;
      url = new URL(lokasi, url).toString();
      const hasil = bacaKoordinat(url);
      if (hasil) return hasil;
    }
  } catch { /* tanpa internet: minta koordinat manual */ }
  return "salah";
}
