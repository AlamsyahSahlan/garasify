import { z } from "zod";
import { formatTanggalKalender, tambahHari, tanggalLokal, ZONA_BAWAAN } from "@/lib/waktu";
import { bersihkanTeksAgen, lolosGayaFormal } from "@/agents/gaya";

export const INSTRUKSI_LIA = `Anda adalah Lia, penyusun laporan harian untuk pemilik showroom mobil bekas.
Berdasarkan angka laporan yang diberikan, tulis 2 sampai 3 saran KONKRET dan dapat langsung dikerjakan besok.
Setiap saran satu kalimat, maksimal 25 kata, Bahasa Indonesia formal, tanpa emoji, tanpa bahasa gaul.
Jangan mengubah atau mengarang angka. Sebut nama mobil bila relevan. Gunakan istilah "calon pembeli", bukan "lead".
Keluarkan JSON {"saran": ["...", "..."]}.`;

export const saranSchema = z.object({
  saran: z.array(z.string().min(10).max(220)).min(2).max(3),
});

type MobilRingkas = { id: number; nama: string; status: string; dibuat_pada?: string; terjual_pada?: string | null };

export type MasukanLaporan = {
  tanggal: string;
  /** Zona waktu showroom; batas hari dihitung menurut zona ini. */
  zona?: string;
  pesan: { lead_id: number; arah: string; waktu: string }[];
  leads: { id: number; dibuat_pada: string; car_id_diminati: number | null; perlu_pemilik: number; status: string }[];
  janji: { lead_id: number; waktu_kunjungan: string; status: string; dibuat_pada: string }[];
  simulasi: { lead_id: number | null; dibuat_pada: string }[];
  mobil: MobilRingkas[];
};

export type DataLaporan = {
  tanggal: string;
  chat_masuk: number;
  lead_baru: number;
  lead_serius: number;
  kunjungan_besok: number;
  terjual: number;
  menunggu_pemilik: number;
  paling_diminati: { car_id: number; nama: string; jumlah: number } | null;
  tidak_ditanyakan: { car_id: number; nama: string }[];
};

/** Semua angka laporan dihitung oleh kode, bukan oleh Copilot. */
export function hitungLaporan(m: MasukanLaporan): DataLaporan {
  const zona = m.zona ?? ZONA_BAWAAN;
  const tanggalDi = (w: string) => tanggalLokal(w, zona);
  const hariIni = (w: string) => tanggalDi(w) === m.tanggal;
  const besok = tambahHari(m.tanggal, 1);
  const awal7 = tambahHari(m.tanggal, -6);
  const dalam7Hari = (w: string) => { const t = tanggalDi(w); return t >= awal7 && t <= m.tanggal; };

  const masukHariIni = m.pesan.filter((p) => p.arah === "masuk" && hariIni(p.waktu));
  const serius = new Set<number>();
  for (const s of m.simulasi) if (s.lead_id != null && hariIni(s.dibuat_pada)) serius.add(s.lead_id);
  for (const j of m.janji) if (hariIni(j.dibuat_pada)) serius.add(j.lead_id);

  const minatLead = new Map(m.leads.map((l) => [l.id, l.car_id_diminati]));
  const hitung = new Map<number, Set<number>>();
  for (const p of m.pesan) {
    if (p.arah !== "masuk" || !dalam7Hari(p.waktu)) continue;
    const carId = minatLead.get(p.lead_id);
    if (carId == null) continue;
    if (!hitung.has(carId)) hitung.set(carId, new Set());
    hitung.get(carId)!.add(p.lead_id);
  }
  const namaMobil = new Map(m.mobil.map((c) => [c.id, c.nama]));
  let paling: DataLaporan["paling_diminati"] = null;
  for (const [carId, leads] of hitung) {
    if (!namaMobil.has(carId)) continue;
    if (!paling || leads.size > paling.jumlah || (leads.size === paling.jumlah && carId < paling.car_id)) {
      paling = { car_id: carId, nama: namaMobil.get(carId)!, jumlah: leads.size };
    }
  }
  const tidakDitanyakan = m.mobil
    .filter((c) => c.status === "tersedia" && !hitung.has(c.id) && (!c.dibuat_pada || tanggalDi(c.dibuat_pada) <= awal7))
    .map((c) => ({ car_id: c.id, nama: c.nama }));

  return {
    tanggal: m.tanggal,
    chat_masuk: masukHariIni.length,
    lead_baru: m.leads.filter((l) => hariIni(l.dibuat_pada)).length,
    lead_serius: serius.size,
    kunjungan_besok: m.janji.filter((j) => j.status === "terjadwal" && tanggalDi(j.waktu_kunjungan) === besok).length,
    terjual: m.mobil.filter((c) => c.status === "terjual" && c.terjual_pada && hariIni(c.terjual_pada)).length,
    menunggu_pemilik: m.leads.filter((l) => l.perlu_pemilik).length,
    paling_diminati: paling,
    tidak_ditanyakan: tidakDitanyakan,
  };
}

export function saranCadangan(d: DataLaporan): string[] {
  const saran: string[] = [];
  if (d.menunggu_pemilik > 0) saran.push(`Balas ${d.menunggu_pemilik} pertanyaan calon pembeli yang menunggu jawaban pemilik sebelum pukul 10.00.`);
  if (d.kunjungan_besok > 0) saran.push(`Siapkan unit untuk ${d.kunjungan_besok} kunjungan besok dan pastikan mobil sudah dicuci serta dokumennya lengkap.`);
  if (d.tidak_ditanyakan.length) saran.push(`Perbarui foto dan buat ulang video iklan ${d.tidak_ditanyakan[0].nama} karena belum ditanyakan selama 7 hari.`);
  if (d.paling_diminati) saran.push(`Utamakan iklan ${d.paling_diminati.nama} di Facebook Marketplace dan OLX karena paling banyak ditanyakan.`);
  saran.push("Hubungi calon pembeli yang sudah meminta simulasi kredit tetapi belum memilih jadwal kunjungan.");
  saran.push("Unggah satu mobil baru beserta video agar promosi showroom tetap aktif.");
  return saran.slice(0, 3);
}

export function saranValid(saran: string[]): string[] | null {
  const bersih = saran.map((s) => bersihkanTeksAgen(s)).filter((s) => s.length >= 10 && lolosGayaFormal(s));
  return bersih.length >= 2 ? bersih.slice(0, 3) : null;
}

export function teksLaporan(namaShowroom: string, d: DataLaporan, saran: string[]): string {
  return [
    `Laporan harian ${namaShowroom}`,
    formatTanggalKalender(d.tanggal, { hari: true }),
    "",
    `Chat masuk: ${d.chat_masuk}`,
    `Calon pembeli baru: ${d.lead_baru}`,
    `Calon pembeli serius: ${d.lead_serius}`,
    `Kunjungan besok: ${d.kunjungan_besok}`,
    `Terjual hari ini: ${d.terjual}`,
    `Menunggu jawaban pemilik: ${d.menunggu_pemilik}`,
    `Paling diminati: ${d.paling_diminati ? `${d.paling_diminati.nama} (${d.paling_diminati.jumlah} calon pembeli)` : "belum ada"}`,
    `Belum ditanyakan 7 hari: ${d.tidak_ditanyakan.length ? d.tidak_ditanyakan.map((t) => t.nama).join(", ") : "tidak ada"}`,
    "",
    "Saran:",
    ...saran.map((s, i) => `${i + 1}. ${s}`),
  ].join("\n");
}
