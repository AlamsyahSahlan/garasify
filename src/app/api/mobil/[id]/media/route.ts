import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { periksaBerkas, simpanMediaMobil } from "@/server/mobil";
import { catatAktivitas, mobilShowroom } from "@/server/repo";
import { SesiTidakValid, wajibMasukApi } from "@/server/sesi";

function galat(pesan: string, status = 400) {
  return NextResponse.json({ ok: false, pesan }, { status });
}

/** Menambah foto/video pada mobil yang sudah ada (misalnya memperbaiki media sebelum "Buat ulang video"). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let sid: number;
  try {
    sid = (await wajibMasukApi()).showroom_id;
  } catch (e) {
    if (e instanceof SesiTidakValid) return galat(e.message, 401);
    throw e;
  }
  const { id } = await params;
  const db = getDb();
  const car = mobilShowroom(sid, Number(id), db);
  if (!car) return galat("Mobil tidak ditemukan.", 404);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return galat("Data formulir tidak terbaca. Pastikan setiap file berukuran maksimal 100 MB.");
  }
  const berkas = form.getAll("klip").filter((f): f is File => f instanceof File && f.size > 0);
  if (!berkas.length) return galat("Pilih minimal 1 foto atau video.");
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM car_media WHERE car_id = ?").get(car.id) as { n: number };
  if (n + berkas.length > 12) return galat(`Satu mobil maksimal 12 foto/video. Saat ini sudah ${n}; hapus yang tidak dipakai dahulu.`);
  const salah = periksaBerkas(berkas);
  if (salah) return galat(salah);
  try {
    const jumlah = await simpanMediaMobil(sid, car.id, berkas, form.getAll("label").map(String), false, db);
    catatAktivitas(sid, { agen: "rara", aksi: "terima_klip", ringkasan: `Menerima ${jumlah} berkas tambahan untuk ${car.merek} ${car.model} ${car.tahun}`, ref_id: car.id }, db);
    return NextResponse.json({ ok: true, jumlah });
  } catch (error) {
    return galat(error instanceof Error ? error.message : "Unggahan gagal.");
  }
}
