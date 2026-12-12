export function formatRupiah(n: number): string {
  const bulat = Math.round(n);
  const teks = Math.abs(bulat).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${bulat < 0 ? "-" : ""}Rp ${teks}`;
}

export function formatAngka(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** "Rp 195 juta" / "Rp 1,2 miliar" untuk teks singkat di video. */
export function rupiahSingkat(n: number): string {
  if (n >= 1_000_000_000) {
    const m = Math.round(n / 100_000_000) / 10;
    return `Rp ${m.toString().replace(".", ",")} miliar`;
  }
  if (n >= 1_000_000) {
    const j = Math.round(n / 100_000) / 10;
    return `Rp ${j.toString().replace(".", ",")} juta`;
  }
  return formatRupiah(n);
}

export function persen(n: number): string {
  return `${n.toString().replace(".", ",")}%`;
}

export const LABEL_TRANSMISI: Record<string, string> = { otomatis: "Matic", manual: "Manual" };

export function namaMobil(car: { merek: string; model: string; varian?: string | null; tahun: number }): string {
  return `${car.merek} ${car.model}${car.varian ? ` ${car.varian}` : ""} ${car.tahun}`;
}

/** Huruf pertama dijadikan kapital: "mesin halus" → "Mesin halus". */
export function kapitalAwal(teks: string | null | undefined): string {
  const t = (teks ?? "").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

/** Baris keterangan singkat, mis. "1.5 G · Matic · 45.000 km · Silver". Bagian yang kosong dilewati agar tidak ada titik berlebih. */
export function keteranganMobil(car: { varian?: string | null; transmisi: string; jarak_tempuh_km: number; warna: string }): string {
  return [
    car.varian?.trim(),
    LABEL_TRANSMISI[car.transmisi] ?? car.transmisi,
    `${formatAngka(car.jarak_tempuh_km)} km`,
    kapitalAwal(car.warna),
  ].filter(Boolean).join(" · ");
}

export function namaMobilPendek(car: { merek: string; model: string; tahun: number }): string {
  return `${car.merek} ${car.model} ${car.tahun}`;
}
