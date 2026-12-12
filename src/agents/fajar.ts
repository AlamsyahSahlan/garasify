import { z } from "zod";
import { formatRupiah, namaMobilPendek, persen } from "@/lib/format";
import { bulatkanRibuan, hitungCicilan, tabelSimulasi, TENOR_TAHUN } from "@/lib/kredit";
import type { Car, Lead, Showroom, Tombol } from "@/lib/types";
import { copilotTeks } from "@/server/copilot";
import { getDb, sekarangIso, type Db } from "@/server/db";
import { catatAktivitas, simpanPesanKeluar, type PesanKeluar } from "@/server/repo";
import { bersihkanTeksAgen, lolosGayaFormal } from "@/agents/gaya";
import { TOMBOL_MOBIL_LAIN } from "@/agents/dimas";

export { bulatkanRibuan, hitungCicilan, tabelSimulasi, TENOR_TAHUN };

export const INSTRUKSI_FAJAR = `Anda adalah Fajar, petugas simulasi kredit di showroom mobil bekas.
Tulis SATU kalimat pembuka formal, sopan, dan singkat dalam Bahasa Indonesia baku untuk mengantar rincian simulasi kredit (jangan menyebut kata "tabel").
Sapa dengan "Bapak/Ibu". Jangan menulis angka, jangan menyebut bunga atau cicilan, jangan menjanjikan persetujuan kredit.
Tanpa emoji, tanpa bahasa gaul, tanpa singkatan. Maksimal 25 kata. Jawab hanya kalimatnya saja.`;

export const DISCLAIMER_FAJAR = "Simulasi ini merupakan perkiraan. Angka pasti ditentukan oleh perusahaan pembiayaan.";

/**
 * Mengenali uang muka: "dp 30%", "uang muka 50 juta", "DP 100.000.000", "dp 75jt".
 * Bila `wajibKataKunci` false (pembeli baru saja ditanya Fajar soal uang muka), angka/persen langsung seperti "35%" atau "50 juta" juga dikenali.
 */
export function bacaUangMuka(teks: string, harga: number, wajibKataKunci = true): number | null {
  const t = teks.toLowerCase().replace(/,/g, ".");
  const adaKataKunci = /(dp|uang muka|down ?payment)/.test(t);
  if (wajibKataKunci && !adaKataKunci) return null;
  const awalan = adaKataKunci ? "(?:dp|uang muka|down ?payment)[^\\d]{0,15}" : "(?:^|\\s|rp\\.?\\s*)";
  const persenCocok = t.match(new RegExp(`${awalan}(\\d{1,2}(?:\\.\\d+)?)\\s*(?:%|persen)`));
  if (persenCocok) {
    const p = Number(persenCocok[1]);
    if (p > 0 && p < 100) return bulatkanRibuan((harga * p) / 100);
  }
  const angka = t.match(new RegExp(`${awalan}(\\d[\\d.]*)\\s*(juta|jt|rb|ribu)?`));
  if (angka) {
    const satuan = angka[2];
    if (!adaKataKunci && !satuan && !/rp/i.test(t)) return null;
    let n = Number(satuan ? angka[1] : angka[1].replace(/\./g, ""));
    if (satuan === "juta" || satuan === "jt") n *= 1_000_000;
    if (satuan === "rb" || satuan === "ribu") n *= 1_000;
    if (n > 0 && n < harga) return Math.round(n);
  }
  return null;
}

/** Rincian simulasi per baris (tanpa blok kode) agar mudah dibaca di Telegram. */
export function tabelTeks(car: Pick<Car, "harga">, uangMuka: number, bunga: number): string {
  const baris = tabelSimulasi(car.harga, uangMuka, bunga);
  const persenDp = Math.round((uangMuka / car.harga) * 100);
  return [
    `Harga mobil: ${formatRupiah(car.harga)}`,
    `Uang muka (${persenDp}%): ${formatRupiah(uangMuka)}`,
    `Sisa pinjaman: ${formatRupiah(car.harga - uangMuka)}`,
    `Bunga: ${persen(bunga)} per tahun (flat)`,
    "",
    "Cicilan per bulan:",
    ...baris.map((b) => `• ${b.tahun} tahun (${b.bulan} kali): ${formatRupiah(b.cicilan)}`),
  ].join("\n");
}

export function pembukaCadangan(car: Car): string {
  return `Baik, Bapak/Ibu. Berikut simulasi kredit untuk ${namaMobilPendek(car)}.`;
}

export function tombolUangMuka(carId: number): Tombol[] {
  return [
    { teks: "Uang muka 15%", data: `dp:${carId}:15` },
    { teks: "Uang muka 20%", data: `dp:${carId}:20` },
    { teks: "Uang muka 25%", data: `dp:${carId}:25` },
    { teks: "Uang muka 30%", data: `dp:${carId}:30` },
    TOMBOL_MOBIL_LAIN,
  ];
}

/** Pesan ketika uang muka belum disebutkan. */
export function pesanTanyaUangMuka(car: Car): PesanKeluar {
  return {
    pengirim: "fajar",
    isi: `Baik, Bapak/Ibu. Kami akan menghitung simulasi kredit ${namaMobilPendek(car)} seharga ${formatRupiah(car.harga)}.\n\nSilakan pilih besar uang muka melalui tombol di bawah, atau ketik langsung sesuai keinginan Bapak/Ibu (misalnya DP 50 juta atau uang muka 35%).`,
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
    // Angka pada nama mobil (tahun) boleh; angka lain (cicilan, bunga) tidak.
    const tanpaNama = teks.replaceAll(namaMobilPendek(car), "").replaceAll(String(car.tahun), "");
    if (!pembukaSchema.safeParse(teks).success || !lolosGayaFormal(teks) || /\d/.test(tanpaNama)) throw new Error("Gaya tidak sesuai");
    pembuka = teks;
  } catch {
    mode = "cadangan";
  }
  const isi = `${pembuka}\n\n${tabelTeks(car, uangMuka, bunga)}\n\n${DISCLAIMER_FAJAR}`;
  const waktu = sekarangIso();
  const simpan = db.prepare(`INSERT INTO credit_simulations(showroom_id, lead_id, car_id, uang_muka, tenor_bulan, bunga, cicilan_per_bulan, dibuat_pada)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const baris of tabelSimulasi(car.harga, uangMuka, bunga)) simpan.run(lead.showroom_id, lead.id, car.id, uangMuka, baris.bulan, bunga, baris.cicilan, waktu);
  simpanPesanKeluar(lead, {
    pengirim: "fajar", isi,
    tombol: [{ teks: "Jadwalkan kunjungan", data: `j:${car.id}` }, TOMBOL_MOBIL_LAIN],
  }, db);
  catatAktivitas(lead.showroom_id, { agen: "fajar", aksi: "simulasi_kredit", ringkasan: `Simulasi kredit ${namaMobilPendek(car)} untuk ${lead.nama}, uang muka ${formatRupiah(uangMuka)}`, mode, ref_id: lead.id }, db);
  return { mode, isi };
}
