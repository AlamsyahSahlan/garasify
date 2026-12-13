import { namaMobilPendek } from "@/lib/format";
import type { Appointment, Lead } from "@/lib/types";
import { lampiranLokasi } from "@/lib/peta";
import { tanggalLokal, salamWaktu } from "@/lib/waktu";
import { pesanMobilTidakTersedia } from "@/agents/antrean";
import { sapaNama } from "@/agents/gaya";
import { hitungLaporan, INSTRUKSI_LIA, saranCadangan, saranSchema, saranValid, teksLaporan } from "@/agents/lia";
import { aksiTindakLanjut, jamTenang, pesanPengingat, pesanPengingatH1, perluPengingatH1, slotKunjungan, tautanPeta, tombolSlot } from "@/agents/sinta";
import { copilotJson } from "@/server/copilot";
import { getDb, getSetelan, sekarangIso, type Db } from "@/server/db";
import { gambarMobil } from "@/server/kolase";
import { ambilLead, ambilMobil, ambilShowroom, antrekanJob, asetTerbaru, catatAktivitas, perbaruiLead, simpanPesanKeluar } from "@/server/repo";

/** Sinta untuk satu showroom: pengingat lead diam, penonaktifan, dan pengingat H-1. paksa = tombol "Jalankan sekarang". */
export function jalankanSinta(sid: number, opsi: { paksa?: boolean; sekarang?: Date } = {}, db: Db = getDb()) {
  const sekarang = opsi.sekarang ?? new Date();
  const paksa = !!opsi.paksa;
  const showroom = ambilShowroom(sid, db);
  const zona = showroom.zona_waktu;
  if (!paksa && jamTenang(sekarang, zona)) return { pengingat: 0, h1: 0, nonaktif: 0, dilewati: true };
  const leads = db.prepare("SELECT * FROM leads WHERE showroom_id = ? AND status = 'tertarik'").all(sid) as Lead[];
  let pengingat = 0;
  let nonaktif = 0;
  for (const lead of leads) {
    const aksi = aksiTindakLanjut(lead, sekarang, showroom.batas_pengingat, paksa);
    if (aksi === "ingatkan") {
      const car = lead.car_id_diminati ? ambilMobil(lead.car_id_diminati, db) : undefined;
      if (car && car.status !== "tersedia") {
        // Pemesan/pembeli unit ini tidak perlu diingatkan; pembeli lain diberi kabar jujur beserta mobil pengganti.
        if (car.dipesan_oleh === lead.id) continue;
        const pembuka = `${salamWaktu(sekarang, zona)}, ${sapaNama(lead.nama)}. Kami dari ${showroom.nama} ingin memberi kabar terbaru.`;
        simpanPesanKeluar(lead, { ...pesanMobilTidakTersedia(car, db, { pembuka }), pengirim: "sinta" }, db);
      } else {
        // Pengingat menyertakan video iklan (atau foto) agar pembeli kembali tertarik.
        const lampiran = car ? (asetTerbaru(car.id, "video_tegak", db, true)?.path_atau_isi ?? gambarMobil(car.id, db)) : null;
        simpanPesanKeluar(lead, { pengirim: "sinta", isi: pesanPengingat(lead, car, showroom, sekarang), lampiran, tombol: tombolSlot(slotKunjungan(sekarang, showroom), zona) }, db);
      }
      const tidakTersedia = car && car.status !== "tersedia" ? ` (${car.status === "terjual" ? "sudah terjual" : "sedang dipesan"}; ditawarkan mobil pengganti)` : "";
      perbaruiLead(lead.id, { jumlah_pengingat: lead.jumlah_pengingat + 1, agen_aktif: tidakTersedia ? "dimas" : "sinta" }, db);
      catatAktivitas(sid, { agen: "sinta", aksi: "pengingat", ringkasan: `Mengirim pengingat ke-${lead.jumlah_pengingat + 1} kepada ${lead.nama}${car ? ` tentang ${namaMobilPendek(car)}${tidakTersedia}` : ""}`, ref_id: lead.id }, db);
      pengingat++;
    } else if (aksi === "nonaktifkan") {
      perbaruiLead(lead.id, { status: "tidak_aktif" }, db);
      catatAktivitas(sid, { agen: "sinta", aksi: "nonaktifkan", ringkasan: `${lead.nama} tidak merespons ${showroom.batas_pengingat} pengingat, status menjadi tidak aktif`, ref_id: lead.id }, db);
      nonaktif++;
    }
  }
  const janji = db.prepare("SELECT * FROM appointments WHERE showroom_id = ? AND status = 'terjadwal' AND pengingat_terkirim = 0").all(sid) as Appointment[];
  let h1 = 0;
  for (const a of perluPengingatH1(janji, sekarang, zona)) {
    const lead = ambilLead(a.lead_id, db);
    if (!lead) continue;
    simpanPesanKeluar(lead, {
      pengirim: "sinta", isi: pesanPengingatH1(a, showroom, sekarang, tautanPeta(showroom)),
      lampiran: lampiranLokasi(showroom),
    }, db);
    db.prepare("UPDATE appointments SET pengingat_terkirim = 1 WHERE id = ?").run(a.id);
    catatAktivitas(sid, { agen: "sinta", aksi: "pengingat_h1", ringkasan: `Mengingatkan ${lead.nama} tentang kunjungan besok`, ref_id: lead.id }, db);
    h1++;
  }
  if (paksa) {
    catatAktivitas(sid, { agen: "sinta", aksi: "jalankan_sekarang", ringkasan: `Tindak lanjut selesai: ${pengingat} pengingat, ${h1} pengingat H-1, ${nonaktif} lead tidak aktif` }, db);
  }
  return { pengingat, h1, nonaktif, dilewati: false };
}

export function dataLaporanDb(sid: number, tanggal: string, db: Db = getDb()) {
  const zona = ambilShowroom(sid, db).zona_waktu;
  const mobil = (db.prepare("SELECT id, merek, model, tahun, status, dibuat_pada, terjual_pada FROM cars WHERE showroom_id = ?").all(sid) as
    { id: number; merek: string; model: string; tahun: number; status: string; dibuat_pada: string; terjual_pada: string | null }[])
    .map((c) => ({ id: c.id, nama: namaMobilPendek(c), status: c.status, dibuat_pada: c.dibuat_pada, terjual_pada: c.terjual_pada }));
  return hitungLaporan({
    tanggal,
    zona,
    pesan: db.prepare("SELECT lead_id, arah, waktu FROM messages WHERE showroom_id = ?").all(sid) as { lead_id: number; arah: string; waktu: string }[],
    leads: db.prepare("SELECT id, dibuat_pada, car_id_diminati, perlu_pemilik, status FROM leads WHERE showroom_id = ?").all(sid) as MasukanLeads,
    janji: db.prepare("SELECT lead_id, waktu_kunjungan, status, dibuat_pada FROM appointments WHERE showroom_id = ?").all(sid) as { lead_id: number; waktu_kunjungan: string; status: string; dibuat_pada: string }[],
    simulasi: db.prepare("SELECT lead_id, dibuat_pada FROM credit_simulations WHERE showroom_id = ?").all(sid) as { lead_id: number | null; dibuat_pada: string }[],
    mobil,
  });
}
type MasukanLeads = { id: number; dibuat_pada: string; car_id_diminati: number | null; perlu_pemilik: number; status: string }[];

/** Lia untuk satu showroom: angka dihitung kode, Copilot hanya menulis saran. */
export async function jalankanLia(sid: number, opsi: { tanggal?: string; tanpaCopilot?: boolean } = {}, db: Db = getDb()) {
  const showroom = ambilShowroom(sid, db);
  const tanggal = opsi.tanggal ?? tanggalLokal(Date.now(), showroom.zona_waktu);
  const aktivitas = catatAktivitas(sid, { agen: "lia", aksi: "laporan", ringkasan: `Menyusun laporan ${tanggal}`, status: "berjalan" }, db);
  const data = dataLaporanDb(sid, tanggal, db);
  let saran = saranCadangan(data);
  let mode: "copilot" | "cadangan" = "cadangan";
  if (!opsi.tanpaCopilot) {
    try {
      const hasil = await copilotJson(INSTRUKSI_LIA, { showroom: showroom.nama, laporan: data }, saranSchema);
      const valid = saranValid(hasil.saran);
      if (valid) { saran = valid; mode = "copilot"; }
    } catch { /* cadangan */ }
  }
  db.prepare("DELETE FROM daily_reports WHERE showroom_id = ? AND tanggal = ?").run(sid, tanggal);
  const hasil = db.prepare("INSERT INTO daily_reports(showroom_id, tanggal, data_json, saran_teks, terkirim_telegram, mode, dibuat_pada) VALUES (?, ?, ?, ?, 0, ?, ?)")
    .run(sid, tanggal, JSON.stringify(data), saran.join("\n"), mode, sekarangIso());
  const laporanId = Number(hasil.lastInsertRowid);
  const tertaut = !!getSetelan(sid, "telegram_owner_chat_id", db);
  if (tertaut) antrekanJob(sid, "kirim_pemilik", { teks: teksLaporan(showroom.nama, data, saran), laporan_id: laporanId }, db);
  db.prepare("UPDATE agent_activity SET status = 'selesai', mode = ?, ringkasan = ? WHERE id = ?")
    .run(mode, `Laporan ${tanggal} selesai: ${data.chat_masuk} chat masuk, ${data.lead_baru} calon pembeli baru${tertaut ? ", dikirim ke Telegram pemilik" : ""}`, aktivitas);
  return { laporanId, data, saran, mode };
}
