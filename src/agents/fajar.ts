import { z } from "zod";
import { formatRupiah, namaMobilPendek, persen } from "@/lib/format";
import type { Car, Lead, Showroom, Tombol } from "@/lib/types";
import { copilotTeks } from "@/server/copilot";
import { getDb, sekarangIso, type Db } from "@/server/db";
import { catatAktivitas, simpanPesanKeluar, type PesanKeluar } from "@/server/repo";
import { bersihkanTeksAgen, lolosGayaFormal } from "@/agents/gaya";

export const INSTRUKSI_FAJAR = `Anda adalah Fajar, petugas simulasi kredit di showroom mobil bekas.
Tulis SATU kalimat pembuka formal dan sopan dalam Bahasa Indonesia baku untuk mengantar tabel simulasi kredit.
Sapa dengan "Bapak/Ibu". Jangan menulis angka, jangan menyebut bunga atau cicilan, jangan menjanjikan persetujuan kredit.
Tanpa emoji, tanpa bahasa gaul, tanpa singkatan. Maksimal 25 kata. Jawab hanya kalimatnya saja.`;

export const DISCLAIMER_FAJAR = "Simulasi ini merupakan perkiraan. Angka pasti ditentukan oleh perusahaan pembiayaan.";

export const TENOR_TAHUN = [1, 2, 3, 4, 5] as const;

export function bulatkanRibuan(n: number): number {
  return Math.round(n / 1000) * 1000;
}

/** Bunga flat: pokok = harga - DP; total = pokok x (1 + bunga x tenor_tahun); cicilan = total / tenor_bulan. */
export function hitungCicilan(harga: number, uangMuka: number, bungaPersenPerTahun: number, tenorBulan: number) {
  if (tenorBulan < 12 || tenorBulan > 60) throw new Error("Tenor harus 1 sampai 5 tahun.");
  if (uangMuka < 0 || uangMuka >= harga) throw new Error("Uang muka harus lebih kecil dari harga.");
  const pokok = harga - uangMuka;
  const total = pokok * (1 + (bungaPersenPerTahun / 100) * (tenorBulan / 12));
  return { pokok, total: Math.round(total), cicilan: bulatkanRibuan(total / tenorBulan) };
}

export function tabelSimulasi(harga: number, uangMuka: number, bunga: number) {
  return TENOR_TAHUN.map((tahun) => ({ tahun, bulan: tahun * 12, ...hitungCicilan(harga, uangMuka, bunga, tahun * 12) }));
}

/** Mengenali uang muka: "dp 30%", "uang muka 50 juta", "DP 100.000.000", "dp 75jt". */
export function bacaUangMuka(teks: string, harga: number): number | null {
  const t = teks.toLowerCase().replace(/,/g, ".");
  if (!/(dp|uang muka|down ?payment)/.test(t)) return null;
  const persenCocok = t.match(/(?:dp|uang muka|down ?payment)[^\d]{0,15}(\d{1,2}(?:\.\d+)?)\s*(?:%|persen)/);
  if (persenCocok) {
    const p = Number(persenCocok[1]);
    if (p > 0 && p < 100) return bulatkanRibuan((harga * p) / 100);
  }
  const angka = t.match(/(?:dp|uang muka|down ?payment)[^\d]{0,15}(\d[\d.]*)\s*(juta|jt|rb|ribu)?/);
  if (angka) {
    const satuan = angka[2];
    let n = Number(satuan ? angka[1] : angka[1].replace(/\./g, ""));
    if (satuan === "juta" || satuan === "jt") n *= 1_000_000;
    if (satuan === "rb" || satuan === "ribu") n *= 1_000;
    if (n > 0 && n < harga) return Math.round(n);
  }
  return null;
}

export function tabelTeks(car: Car, uangMuka: number, bunga: number): string {
  const baris = tabelSimulasi(car.harga, uangMuka, bunga);
  const persenDp = Math.round((uangMuka / car.harga) * 100);
  const kolom = (a: string, b: string) => `${a.padEnd(12)}${b}`;
  return [
    kolom("Harga", formatRupiah(car.harga)),
    kolom("Uang muka", `${formatRupiah(uangMuka)} (${persenDp}%)`),
    kolom("Pokok", formatRupiah(car.harga - uangMuka)),
    kolom("Bunga flat", `${persen(bunga)} per tahun`),
    "",
    kolom("Tenor", "Cicilan per bulan"),
    ...baris.map((b) => kolom(`${b.tahun} tahun`, formatRupiah(b.cicilan))),
  ].join("\n");
}

export function pembukaCadangan(car: Car): string {
  return `Baik, Bapak/Ibu. Berikut simulasi kredit untuk ${namaMobilPendek(car)} dengan bunga flat per tahun.`;
}

export function tombolUangMuka(carId: number): Tombol[] {
  return [
    { teks: "Uang muka 20%", data: `dp:${carId}:20` },
    { teks: "Uang muka 30%", data: `dp:${carId}:30` },
  ];
}

/** Pesan ketika uang muka belum disebutkan. */
export function pesanTanyaUangMuka(car: Car): PesanKeluar {
  return {
    pengirim: "fajar",
    isi: `Baik, Bapak/Ibu. Untuk simulasi kredit ${namaMobilPendek(car)} seharga ${formatRupiah(car.harga)}, silakan pilih besaran uang muka yang Bapak/Ibu rencanakan.`,
    tombol: tombolUangMuka(car.id),
  };
}

const pembukaSchema = z.string().min(5).max(240);

export async function buatSimulasi(lead: Lead, car: Car, uangMuka: number, showroom: Showroom, db: Db = getDb()) {
  const bunga = showroom.bunga_flat_per_tahun;
  let pembuka = pembukaCadangan(car);
  let mode: "copilot" | "cadangan" = "copilot";
  try {
    const teks = bersihkanTeksAgen(await copilotTeks(INSTRUKSI_FAJAR, { mobil: namaMobilPendek(car), nama_pembeli: lead.nama }));
    if (!pembukaSchema.safeParse(teks).success || !lolosGayaFormal(teks) || /\d/.test(teks)) throw new Error("Gaya tidak sesuai");
    pembuka = teks;
  } catch {
    mode = "cadangan";
  }
  const isi = `${pembuka}\n\`\`\`\n${tabelTeks(car, uangMuka, bunga)}\n\`\`\`\n${DISCLAIMER_FAJAR}`;
  const waktu = sekarangIso();
  const simpan = db.prepare(`INSERT INTO credit_simulations(lead_id, car_id, uang_muka, tenor_bulan, bunga, cicilan_per_bulan, dibuat_pada)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  for (const baris of tabelSimulasi(car.harga, uangMuka, bunga)) simpan.run(lead.id, car.id, uangMuka, baris.bulan, bunga, baris.cicilan, waktu);
  simpanPesanKeluar(lead, {
    pengirim: "fajar", isi,
    tombol: [{ teks: "Jadwalkan kunjungan", data: `j:${car.id}` }],
  }, db);
  catatAktivitas({ agen: "fajar", aksi: "simulasi_kredit", ringkasan: `Simulasi kredit ${namaMobilPendek(car)} untuk ${lead.nama}, uang muka ${formatRupiah(uangMuka)}`, mode, ref_id: lead.id }, db);
  return { mode, isi };
}
