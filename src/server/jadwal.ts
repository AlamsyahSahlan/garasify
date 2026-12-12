import { namaMobilPendek } from "@/lib/format";
import type { Appointment, Lead } from "@/lib/types";
import { dariLokal, formatTanggalJam, salamWaktu } from "@/lib/waktu";
import { getDb, sekarangIso, transaksi, type Db } from "@/server/db";
import { ambilLead, ambilShowroom, catatAktivitas, leadShowroom, mobilShowroom, perbaruiLead, simpanPesanKeluar } from "@/server/repo";

type Hasil = { ok: true; pesan: string; id?: number } | { ok: false; pesan: string };

const MAKS_HARI_KE_DEPAN = 90;

/** Mengubah isian tanggal "YYYY-MM-DD" dan jam "HH:MM" (waktu setempat showroom) menjadi Date. */
export function waktuDariIsian(tanggal: string, jam: string, zona: string): Date | null {
  const t = tanggal.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const j = jam.match(/^(\d{2}):(\d{2})$/);
  if (!t || !j) return null;
  const [jj, mm] = [Number(j[1]), Number(j[2])];
  if (jj > 23 || mm > 59) return null;
  const hasil = dariLokal(Number(t[1]), Number(t[2]), Number(t[3]), jj, mm, zona);
  return Number.isFinite(hasil.getTime()) ? hasil : null;
}

function periksaWaktu(waktu: Date | null, sekarang: number): string | null {
  if (!waktu) return "Tanggal atau jam kunjungan tidak valid.";
  if (waktu.getTime() <= sekarang) return "Waktu kunjungan harus setelah saat ini.";
  if (waktu.getTime() - sekarang > MAKS_HARI_KE_DEPAN * 86_400_000) return `Waktu kunjungan maksimal ${MAKS_HARI_KE_DEPAN} hari ke depan.`;
  return null;
}

export type DataJadwalManual = {
  lead_id?: number | null;
  nama?: string;
  telepon?: string;
  car_id?: number | null;
  tanggal: string;
  jam: string;
};

/** Pemilik/karyawan mencatat kunjungan sendiri: pilih calon pembeli yang ada, atau buat pembeli baru (nama + telepon). */
export function tambahJadwalManual(sid: number, d: DataJadwalManual, db: Db = getDb(), sekarang = Date.now()): Hasil {
  const showroom = ambilShowroom(sid, db);
  const waktu = waktuDariIsian(d.tanggal, d.jam, showroom.zona_waktu);
  const salah = periksaWaktu(waktu, sekarang);
  if (salah) return { ok: false, pesan: salah };
  const car = d.car_id ? mobilShowroom(sid, d.car_id, db) : undefined;
  if (d.car_id && !car) return { ok: false, pesan: "Mobil tidak ditemukan." };
  if (car?.status === "terjual") return { ok: false, pesan: "Mobil ini sudah terjual. Pilih mobil lain yang masih tersedia." };
  let lead: Lead | undefined;
  if (d.lead_id) {
    lead = leadShowroom(sid, d.lead_id, db);
    if (!lead) return { ok: false, pesan: "Calon pembeli tidak ditemukan." };
  } else {
    const nama = d.nama?.trim() ?? "";
    const telepon = d.telepon?.trim() ?? "";
    if (nama.length < 2) return { ok: false, pesan: "Isi nama calon pembeli (minimal 2 huruf) atau pilih calon pembeli yang sudah ada." };
    if (!/^[0-9+\-\s]{6,20}$/.test(telepon)) return { ok: false, pesan: "Isi nomor telepon calon pembeli dengan benar, contoh 0812-3456-7890." };
    const baru = db.prepare(`INSERT INTO leads(showroom_id, nama, nomor_telepon, car_id_diminati, sumber, status, agen_aktif, dibuat_pada)
      VALUES (?, ?, ?, ?, 'manual', 'dijadwalkan', 'sinta', ?)`).run(sid, nama.slice(0, 60), telepon, car?.id ?? null, sekarangIso());
    lead = ambilLead(Number(baru.lastInsertRowid), db)!;
  }
  // Tanpa pilihan mobil, pakai mobil yang diminati pembeli selama belum terjual.
  const diminati = !car && lead.car_id_diminati ? mobilShowroom(sid, lead.car_id_diminati, db) : undefined;
  const carId = car?.id ?? (diminati && diminati.status !== "terjual" ? diminati.id : null);
  const id = transaksi(db, () => {
    const hasil = db.prepare("INSERT INTO appointments(showroom_id, lead_id, car_id, waktu_kunjungan, status, pengingat_terkirim, dibuat_pada) VALUES (?, ?, ?, ?, 'terjadwal', 0, ?)")
      .run(sid, lead!.id, carId, waktu!.toISOString(), sekarangIso());
    perbaruiLead(lead!.id, { status: "dijadwalkan", ...(car ? { car_id_diminati: car.id } : {}) }, db);
    return Number(hasil.lastInsertRowid);
  });
  const teksWaktu = formatTanggalJam(waktu!, showroom.zona_waktu);
  catatAktivitas(sid, { agen: "sinta", aksi: "jadwal_manual", ringkasan: `Jadwal kunjungan ${lead.nama} dicatat manual: ${teksWaktu}${car ? `, ${namaMobilPendek(car)}` : ""}`, ref_id: lead.id }, db);
  return { ok: true, pesan: `Kunjungan ${lead.nama} dicatat: ${teksWaktu}. Sinta akan mengirim pengingat H-1 bila pembeli terhubung lewat Telegram.`, id };
}

/** Mengubah jam kunjungan yang masih terjadwal. Pengingat H-1 diulang dan pembeli diberi tahu bila terhubung. */
export function ubahJadwal(sid: number, id: number, tanggal: string, jam: string, db: Db = getDb(), sekarang = Date.now()): Hasil {
  const janji = db.prepare("SELECT * FROM appointments WHERE id = ? AND showroom_id = ?").get(id, sid) as Appointment | undefined;
  if (!janji) return { ok: false, pesan: "Jadwal tidak ditemukan." };
  if (janji.status !== "terjadwal") return { ok: false, pesan: "Hanya jadwal yang masih terjadwal yang bisa diubah." };
  const showroom = ambilShowroom(sid, db);
  const waktu = waktuDariIsian(tanggal, jam, showroom.zona_waktu);
  const salah = periksaWaktu(waktu, sekarang);
  if (salah) return { ok: false, pesan: salah };
  if (waktu!.toISOString() === janji.waktu_kunjungan) return { ok: false, pesan: "Waktu baru sama dengan jadwal sebelumnya." };
  db.prepare("UPDATE appointments SET waktu_kunjungan = ?, pengingat_terkirim = 0 WHERE id = ?").run(waktu!.toISOString(), id);
  const lead = ambilLead(janji.lead_id, db)!;
  const lama = formatTanggalJam(janji.waktu_kunjungan, showroom.zona_waktu);
  const baru = formatTanggalJam(waktu!, showroom.zona_waktu);
  const terhubung = !!lead.telegram_chat_id || lead.sumber === "telegram";
  if (terhubung) {
    simpanPesanKeluar(lead, {
      pengirim: "sinta",
      isi: `${salamWaktu(sekarang, showroom.zona_waktu)}, Bapak/Ibu. Jadwal kunjungan Bapak/Ibu ke ${showroom.nama} telah diubah.\n\nJadwal lama: ${lama}\nJadwal baru: ${baru}\nAlamat: ${showroom.alamat}, ${showroom.kota}\n\nSampai bertemu di showroom.`,
    }, db);
  }
  catatAktivitas(sid, { agen: "sinta", aksi: "jadwal_diubah", ringkasan: `Jadwal ${lead.nama} diubah dari ${lama} menjadi ${baru}${terhubung ? "; pembeli sudah diberi tahu" : ""}`, ref_id: lead.id }, db);
  return { ok: true, pesan: `Jadwal ${lead.nama} diubah menjadi ${baru}.${terhubung ? " Pembeli sudah diberi tahu." : ""} Pengingat H-1 akan dikirim ulang.` };
}
