import { formatRupiah, LABEL_TRANSMISI, namaMobilPendek } from "@/lib/format";
import type { Appointment, Car, Lead, Showroom, Tombol } from "@/lib/types";
import { formatTanggalJam, salamWaktu } from "@/lib/waktu";
import { detailMobil, TOMBOL_MOBIL_LAIN, tombolMobil } from "@/agents/dimas";
import { getDb, sekarangIso, transaksi, type Db } from "@/server/db";
import { gambarMobil, labelMobil } from "@/server/kolase";
import {
  ambilMobil, ambilShowroom, catatAktivitas, jadwalPeminatLain, leadShowroom, mobilPengganti, mobilShowroom, perbaruiLead, simpanPesanKeluar, type PesanKeluar,
} from "@/server/repo";

type StatusMobil = Car["status"];

export const TOMBOL_KONTAK: Tombol = { teks: "Bagikan nomor telepon", data: "__kontak" };

export function tombolIngatkan(carId: number): Tombol {
  return { teks: "Ingatkan jika batal dipesan", data: `wt:${carId}` };
}

/** Pembeli yang bisa menerima pesan bot (sama seperti pemberitahuan ubah jadwal). */
function terhubung(lead: Lead) {
  return !!lead.telegram_chat_id || lead.sumber === "telegram";
}

/** Jumlah dan waktu kunjungan calon pembeli lain (tanpa identitas mereka). Hanya untuk mobil yang masih tersedia. */
export function infoPeminatLain(car: Car, kecualiLeadId: number | null, zona: string, db: Db = getDb(), sekarang = new Date()) {
  if (car.status !== "tersedia") return null;
  const waktu = jadwalPeminatLain(car.showroom_id, car.id, kecualiLeadId, sekarang, db);
  return waktu.length ? { jumlah: waktu.length, waktu: waktu.map((w) => formatTanggalJam(w, zona)) } : null;
}

/** Catatan sopan untuk pembeli bila unit yang masih tersedia sudah dijadwalkan dilihat calon pembeli lain. */
export function catatanPeminatLain(car: Car, kecualiLeadId: number | null, zona: string, db: Db = getDb(), sekarang = new Date()): string | null {
  const info = infoPeminatLain(car, kecualiLeadId, zona, db, sekarang);
  if (!info) return null;
  const siapa = info.jumlah > 1
    ? `${info.jumlah} calon pembeli lain yang dijadwalkan melihat unitnya, paling dekat pada ${info.waktu[0]}`
    : `calon pembeli lain yang dijadwalkan melihat unitnya pada ${info.waktu[0]}`;
  return `Catatan: unit ini masih tersedia, tetapi sudah ada ${siapa}. ` +
    "Unit tetap dapat Bapak/Ibu lihat, dan prioritas diberikan kepada pembeli yang lebih dulu memberikan tanda jadi.";
}

function daftarPengganti(pengganti: Car[]): string {
  return pengganti.map((c, i) => `${i + 1}. ${labelMobil(c)} · ${LABEL_TRANSMISI[c.transmisi] ?? c.transmisi}`).join("\n");
}

/** Kalimat dan tombol mobil pengganti. Bila stok kosong, pembeli diminta membagikan nomor telepon. */
function bagianPengganti(carId: number, status: StatusMobil, pengganti: Car[]): { teks: string; tombol: Tombol[] } {
  const ingatkan = status === "dipesan"
    ? "\n\nBila pemesanan unit ini batal, tekan Ingatkan jika batal dipesan. Sinta akan langsung mengabari Bapak/Ibu melalui chat ini."
    : "";
  const tombolTunggu = status === "dipesan" ? [tombolIngatkan(carId)] : [];
  if (!pengganti.length) {
    return {
      teks: "Saat ini belum ada mobil lain yang tersedia di showroom kami. Bapak/Ibu dapat membagikan nomor telepon agar pemilik showroom menghubungi saat ada unit baru." + ingatkan,
      tombol: [...tombolTunggu, TOMBOL_KONTAK],
    };
  }
  return {
    teks: `Berikut ${pengganti.length} mobil lain yang mirip dan masih tersedia:\n${daftarPengganti(pengganti)}\n\nSilakan pilih mobil melalui tombol di bawah untuk melihat rinciannya.${ingatkan}`,
    tombol: [...pengganti.map((m) => ({ teks: labelMobil(m), data: `m:${m.id}` })), ...tombolTunggu, TOMBOL_MOBIL_LAIN],
  };
}

/** Balasan Dimas untuk mobil yang sedang dipesan atau sudah terjual: status jujur lalu 2–3 mobil pengganti yang tersedia. */
export function pesanMobilTidakTersedia(car: Car, db: Db = getDb(), opsi: { pembuka?: string; foto?: boolean } = {}): PesanKeluar {
  const status = car.status === "terjual"
    ? `Mohon maaf, Bapak/Ibu, ${namaMobilPendek(car)} sudah terjual.`
    : `Mohon maaf, Bapak/Ibu, ${namaMobilPendek(car)} saat ini sedang dipesan oleh pembeli lain.`;
  const bagian = bagianPengganti(car.id, car.status, mobilPengganti(car.showroom_id, car, db));
  return {
    pengirim: "dimas",
    isi: [opsi.pembuka, status, bagian.teks].filter(Boolean).join("\n\n"),
    lampiran: opsi.foto ? gambarMobil(car.id, db) : null,
    tombol: bagian.tombol,
  };
}

/** Pembeli menekan "Ingatkan jika batal dipesan": simpan ke daftar tunggu mobil (hanya mobil di showroom pembeli). */
export function daftarkanTunggu(lead: Lead, carId: number, db: Db = getDb()) {
  const car = ambilMobil(carId, db);
  if (!car || car.showroom_id !== lead.showroom_id) return;
  if (car.status === "tersedia") {
    simpanPesanKeluar(lead, {
      pengirim: "sinta", tombol: tombolMobil(car),
      isi: `Kabar baik, Bapak/Ibu. ${namaMobilPendek(car)} saat ini sudah tersedia kembali dengan harga ${formatRupiah(car.harga)}. Bila ingin melihat langsung, silakan tekan Jadwalkan kunjungan.`,
    }, db);
    return;
  }
  if (car.status === "terjual") {
    simpanPesanKeluar(lead, pesanMobilTidakTersedia(car, db), db);
    return;
  }
  db.prepare(`INSERT INTO car_waitlist(showroom_id, car_id, lead_id, dibuat_pada) VALUES (?, ?, ?, ?)
    ON CONFLICT(car_id, lead_id) DO UPDATE SET diberitahu_pada = NULL, dibuat_pada = excluded.dibuat_pada`).run(lead.showroom_id, car.id, lead.id, sekarangIso());
  simpanPesanKeluar(lead, {
    pengirim: "sinta", tombol: [TOMBOL_MOBIL_LAIN],
    isi: `Baik, Bapak/Ibu. Permintaan Bapak/Ibu sudah kami catat. Bila pemesanan ${namaMobilPendek(car)} batal dan mobilnya kembali tersedia, Sinta akan langsung mengabari Bapak/Ibu melalui chat ini.\n\nSambil menunggu, Bapak/Ibu dapat melihat mobil lain yang tersedia.`,
  }, db);
  catatAktivitas(lead.showroom_id, { agen: "sinta", aksi: "daftar_tunggu", ringkasan: `${lead.nama} masuk daftar tunggu ${namaMobilPendek(car)} (sedang dipesan)`, ref_id: lead.id }, db);
}

function pesanJadwalDibatalkan(car: Car, status: "dipesan" | "terjual", waktuLama: string, showroom: Showroom, pengganti: Car[], sekarang: Date): PesanKeluar {
  const sebab = status === "terjual"
    ? `${namaMobilPendek(car)} yang akan Bapak/Ibu lihat sudah terjual`
    : `${namaMobilPendek(car)} yang akan Bapak/Ibu lihat baru saja dipesan oleh pembeli lain`;
  const bagian = bagianPengganti(car.id, status, pengganti);
  return {
    pengirim: "sinta",
    isi: `${salamWaktu(sekarang, showroom.zona_waktu)}, Bapak/Ibu. Mohon maaf, ${sebab}. ` +
      `Karena itu, jadwal kunjungan Bapak/Ibu pada ${formatTanggalJam(waktuLama, showroom.zona_waktu)} kami batalkan agar Bapak/Ibu tidak telanjur datang ke showroom.\n\n${bagian.teks}`,
    tombol: bagian.tombol,
  };
}

function pesanTungguTerjual(car: Car, showroom: Showroom, pengganti: Car[], sekarang: Date): PesanKeluar {
  const bagian = bagianPengganti(car.id, "terjual", pengganti);
  return {
    pengirim: "sinta",
    isi: `${salamWaktu(sekarang, showroom.zona_waktu)}, Bapak/Ibu. Mohon maaf, ${namaMobilPendek(car)} yang Bapak/Ibu tunggu sudah terjual.\n\n${bagian.teks}`,
    tombol: bagian.tombol,
  };
}

function pesanKembaliTersedia(car: Car, showroom: Showroom, sekarang: Date, db: Db): PesanKeluar {
  return {
    pengirim: "sinta",
    isi: `${salamWaktu(sekarang, showroom.zona_waktu)}, Bapak/Ibu. Kabar baik, ${namaMobilPendek(car)} yang Bapak/Ibu tunggu kini kembali tersedia dengan harga ${formatRupiah(car.harga)}.\n\n` +
      `${detailMobil(car)}\n\nBila ingin melihat langsung, silakan tekan Jadwalkan kunjungan.`,
    lampiran: gambarMobil(car.id, db),
    tombol: tombolMobil(car),
  };
}

export type HasilStatusMobil =
  | { ok: true; berubah: boolean; jadwalDibatalkan: number; pembeliDikabari: number; perluDitelepon: number; daftarTungguDikabari: number }
  | { ok: false; pesan: string };

/**
 * Satu-satunya tempat mengubah status mobil. Saat mobil menjadi "dipesan"/"terjual", jadwal kunjungan aktif pembeli lain dibatalkan
 * dan Sinta mengabari mereka beserta mobil pengganti. Saat kembali "tersedia", Sinta mengabari pembeli di daftar tunggu.
 */
export function perbaruiStatusMobil(
  sid: number, carId: number, statusBaru: StatusMobil, opsi: { kecualiLeadId?: number | null; sekarang?: Date } = {}, db: Db = getDb(),
): HasilStatusMobil {
  const car = mobilShowroom(sid, carId, db);
  if (!car) return { ok: false, pesan: "Mobil tidak ditemukan." };
  const hasil = { ok: true as const, berubah: car.status !== statusBaru, jadwalDibatalkan: 0, pembeliDikabari: 0, perluDitelepon: 0, daftarTungguDikabari: 0 };
  if (!hasil.berubah) return hasil;
  const sekarang = opsi.sekarang ?? new Date();
  const showroom = ambilShowroom(sid, db);
  // Pemesan sebelumnya tetap dikecualikan saat unit yang dipesannya menjadi terjual.
  const kecualiLeadId = opsi.kecualiLeadId ?? (statusBaru === "terjual" ? car.dipesan_oleh ?? null : null);
  const kini: Car = { ...car, status: statusBaru, dipesan_oleh: statusBaru === "tersedia" ? null : kecualiLeadId };
  const nama = namaMobilPendek(car);

  transaksi(db, () => {
    db.prepare("UPDATE cars SET status = ?, terjual_pada = ?, dipesan_oleh = ? WHERE id = ? AND showroom_id = ?")
      .run(statusBaru, statusBaru === "terjual" ? sekarangIso() : null, kini.dipesan_oleh ?? null, carId, sid);

    if (statusBaru === "tersedia") {
      const tunggu = db.prepare("SELECT id, lead_id FROM car_waitlist WHERE showroom_id = ? AND car_id = ? AND diberitahu_pada IS NULL ORDER BY id")
        .all(sid, carId) as { id: number; lead_id: number }[];
      for (const t of tunggu) {
        db.prepare("UPDATE car_waitlist SET diberitahu_pada = ? WHERE id = ?").run(sekarangIso(), t.id);
        const lead = leadShowroom(sid, t.lead_id, db);
        if (!lead || !terhubung(lead)) continue;
        simpanPesanKeluar(lead, pesanKembaliTersedia(kini, showroom, sekarang, db), db);
        perbaruiLead(lead.id, { car_id_diminati: carId, agen_aktif: "dimas", ...(lead.status === "baru" || lead.status === "tidak_aktif" ? { status: "tertarik" as const } : {}) }, db);
        hasil.daftarTungguDikabari++;
      }
      if (hasil.daftarTungguDikabari) {
        catatAktivitas(sid, { agen: "sinta", aksi: "daftar_tunggu_dikabari", ringkasan: `${nama} kembali tersedia; Sinta otomatis mengabari ${hasil.daftarTungguDikabari} calon pembeli di daftar tunggu` }, db);
      }
      return;
    }

    const jadwal = db.prepare(`SELECT * FROM appointments WHERE showroom_id = ? AND car_id = ? AND status = 'terjadwal' AND waktu_kunjungan > ? AND lead_id != ?
      ORDER BY waktu_kunjungan`).all(sid, carId, sekarang.toISOString(), kecualiLeadId ?? -1) as Appointment[];
    const pengganti = mobilPengganti(sid, car, db);
    const sudahDikabari = new Set<number>();
    for (const appt of jadwal) {
      db.prepare("UPDATE appointments SET status = 'batal' WHERE id = ? AND showroom_id = ?").run(appt.id, sid);
      hasil.jadwalDibatalkan++;
      if (sudahDikabari.has(appt.lead_id)) continue;
      sudahDikabari.add(appt.lead_id);
      const lead = leadShowroom(sid, appt.lead_id, db);
      if (!lead) continue;
      const masihAda = db.prepare("SELECT 1 FROM appointments WHERE lead_id = ? AND showroom_id = ? AND status = 'terjadwal' AND waktu_kunjungan > ? LIMIT 1")
        .get(lead.id, sid, sekarang.toISOString());
      const statusLead = lead.status === "dijadwalkan" && !masihAda ? { status: "tertarik" as const } : {};
      if (!terhubung(lead)) {
        perbaruiLead(lead.id, statusLead, db);
        hasil.perluDitelepon++;
        continue;
      }
      simpanPesanKeluar(lead, pesanJadwalDibatalkan(car, statusBaru, appt.waktu_kunjungan, showroom, pengganti, sekarang), db);
      perbaruiLead(lead.id, { ...statusLead, agen_aktif: "dimas" }, db);
      hasil.pembeliDikabari++;
    }

    // Mobil terjual: pembeli di daftar tunggu juga diberi kabar agar tidak menunggu tanpa kepastian.
    if (statusBaru === "terjual") {
      const tunggu = db.prepare("SELECT id, lead_id FROM car_waitlist WHERE showroom_id = ? AND car_id = ? AND diberitahu_pada IS NULL ORDER BY id")
        .all(sid, carId) as { id: number; lead_id: number }[];
      for (const t of tunggu) {
        db.prepare("UPDATE car_waitlist SET diberitahu_pada = ? WHERE id = ?").run(sekarangIso(), t.id);
        if (sudahDikabari.has(t.lead_id) || t.lead_id === kecualiLeadId) continue;
        const lead = leadShowroom(sid, t.lead_id, db);
        if (!lead || !terhubung(lead)) continue;
        simpanPesanKeluar(lead, pesanTungguTerjual(car, showroom, pengganti, sekarang), db);
        hasil.daftarTungguDikabari++;
      }
    }

    if (hasil.jadwalDibatalkan || hasil.daftarTungguDikabari) {
      const bagian = [
        hasil.jadwalDibatalkan ? `${hasil.jadwalDibatalkan} jadwal kunjungan pembeli lain dibatalkan` : "",
        hasil.pembeliDikabari ? `${hasil.pembeliDikabari} pembeli sudah dikabari otomatis beserta mobil pengganti` : "",
        hasil.perluDitelepon ? `${hasil.perluDitelepon} pembeli tanpa Telegram perlu dihubungi lewat telepon` : "",
        hasil.daftarTungguDikabari ? `${hasil.daftarTungguDikabari} pembeli di daftar tunggu dikabari` : "",
      ].filter(Boolean);
      catatAktivitas(sid, {
        agen: "sinta", aksi: "antrean_peminat",
        ringkasan: `${nama} ${statusBaru === "terjual" ? "terjual" : "dipesan"}: ${bagian.join("; ")}`,
      }, db);
    }
  });
  return hasil;
}
