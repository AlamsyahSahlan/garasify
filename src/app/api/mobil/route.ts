import { NextResponse } from "next/server";
import type { LabelKlip } from "@/lib/types";
import { getDb, sekarangIso } from "@/server/db";
import { antrekanVideo, cekKuotaMobil } from "@/server/kuota";
import { dataMobilSchema, pesanGalatMobil, periksaBerkas, simpanMediaMobil, tanggalPajak } from "@/server/mobil";
import { catatAktivitas } from "@/server/repo";
import { SesiTidakValid, wajibMasukApi } from "@/server/sesi";

const KLIP_CONTOH: { path: string; label: LabelKlip }[] = [
  { path: "/demo/videos/voxy-depan.mp4", label: "depan" },
  { path: "/demo/videos/voxy-samping.mp4", label: "samping" },
  { path: "/demo/videos/voxy-interior.mp4", label: "interior" },
  { path: "/demo/videos/voxy-dasbor.mp4", label: "dasbor" },
  { path: "/demo/videos/voxy-lampu.mp4", label: "mesin" },
];

function galat(pesan: string, status = 400) {
  return NextResponse.json({ ok: false, pesan }, { status });
}

/** Tambah mobil baru: dibatasi jumlah mobil aktif paket; video Rara dibatasi kuota video paket. */
export async function POST(request: Request) {
  let sid: number;
  try {
    sid = (await wajibMasukApi()).showroom_id;
  } catch (e) {
    if (e instanceof SesiTidakValid) return galat(e.message, 401);
    throw e;
  }
  const db = getDb();
  const kuotaMobil = cekKuotaMobil(sid, db);
  if (!kuotaMobil.ok) return galat(kuotaMobil.pesan, 403);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return galat("Data formulir tidak terbaca. Pastikan setiap file berukuran maksimal 100 MB.");
  }
  const teks = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
  const data = dataMobilSchema.safeParse(teks);
  if (!data.success) return galat(pesanGalatMobil(data.error));
  const berkas = form.getAll("klip").filter((f): f is File => f instanceof File && f.size > 0);
  const label = form.getAll("label").map(String);
  const pakaiContoh = teks.pakai_contoh === "1";
  if (!berkas.length && !pakaiContoh) return galat("Unggah minimal 1 video atau foto mobil.");
  const salahBerkas = periksaBerkas(berkas);
  if (salahBerkas) return galat(salahBerkas);

  const d = data.data;
  const hasil = db.prepare(`INSERT INTO cars(showroom_id, merek, model, varian, tahun, transmisi, bahan_bakar, warna, jarak_tempuh_km, harga, pajak_berlaku_sampai,
    kondisi, kelengkapan, status, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tersedia', ?)`)
    .run(sid, d.merek, d.model, d.varian || null, d.tahun, d.transmisi, d.bahan_bakar, d.warna, d.jarak_tempuh_km, d.harga, tanggalPajak(d.pajak_berlaku_sampai),
      d.kondisi || null, d.kelengkapan || null, sekarangIso());
  const carId = Number(hasil.lastInsertRowid);
  try {
    if (berkas.length) await simpanMediaMobil(sid, carId, berkas, label, teks.tebak_otomatis === "1", db);
    else {
      const simpan = db.prepare("INSERT INTO car_media(showroom_id, car_id, jenis, label, path, durasi_detik, urutan) VALUES (?, ?, 'video', ?, ?, NULL, ?)");
      KLIP_CONTOH.forEach((k, i) => simpan.run(sid, carId, k.label, k.path, i));
    }
  } catch (error) {
    db.prepare("DELETE FROM car_media WHERE car_id = ?").run(carId);
    db.prepare("DELETE FROM cars WHERE id = ?").run(carId);
    return galat(error instanceof Error ? error.message : "Unggahan gagal.");
  }
  catatAktivitas(sid, { agen: "rara", aksi: "terima_klip", ringkasan: `Menerima ${berkas.length || KLIP_CONTOH.length} berkas untuk ${d.merek} ${d.model} ${d.tahun}`, ref_id: carId }, db);
  // Mobil tetap tersimpan walau kuota video habis; Rara hanya menolak membuat videonya.
  const video = antrekanVideo(sid, carId, {}, db);
  if (!video.ok) catatAktivitas(sid, { agen: "rara", aksi: "kuota_habis", ringkasan: video.pesan, status: "gagal", ref_id: carId }, db);
  return NextResponse.json({ ok: true, id: carId, ...(video.ok ? {} : { peringatan: video.pesan }) });
}
