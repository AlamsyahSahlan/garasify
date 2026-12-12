import type { Showroom } from "@/lib/types";

export type Koordinat = { lat: number; lng: number };

function valid(lat: number, lng: number): Koordinat | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

/**
 * Membaca titik lokasi dari tautan Google Maps atau dari teks koordinat, misalnya:
 * "https://www.google.com/maps/place/.../@-5.1352,119.4883,17z/data=!3d-5.1351!4d119.4882" atau "-5.1352, 119.4883".
 */
export function bacaKoordinat(teks: string): Koordinat | null {
  let t = teks.trim();
  try { t = decodeURIComponent(t); } catch { /* biarkan apa adanya */ }
  const pola = [
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/, // titik tempat yang dipilih
    /[?&](?:q|query|ll|destination|center)=(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/,
    /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/, // tengah tampilan peta
    /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/,
  ];
  for (const p of pola) {
    const m = t.match(p);
    if (m) return valid(Number(m[1]), Number(m[2]));
  }
  return null;
}

/** Tautan Google Maps showroom: titik koordinat bila ada, selain itu pencarian alamat. */
export function tautanPeta(showroom: Pick<Showroom, "lat" | "lng" | "alamat" | "kota">): string {
  if (showroom.lat != null && showroom.lng != null) return `https://www.google.com/maps?q=${showroom.lat},${showroom.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${showroom.alamat}, ${showroom.kota}`)}`;
}

/** Lampiran pin lokasi Telegram ("lokasi:lat,lng"), atau null bila titik lokasi belum diatur. */
export function lampiranLokasi(showroom: Pick<Showroom, "lat" | "lng">): string | null {
  return showroom.lat != null && showroom.lng != null ? `lokasi:${showroom.lat},${showroom.lng}` : null;
}
