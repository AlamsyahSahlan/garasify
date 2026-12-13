import { NextResponse } from "next/server";
import { kirimLampiranChat } from "@/server/lampiran-chat";
import { SesiTidakValid, wajibMasukApi } from "@/server/sesi";

/** Batas badan permintaan: satu berkas maksimal 50 MB ditambah teks keterangan. */
const BATAS_BADAN = 51 * 1024 * 1024;

function galat(pesan: string, status = 400) {
  return NextResponse.json({ ok: false, pesan }, { status });
}

/** Mengirim satu foto, video, atau dokumen ke calon pembeli dari kolom balasan chat (pemilik dan karyawan). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let sid: number;
  try {
    sid = (await wajibMasukApi()).showroom_id;
  } catch (e) {
    if (e instanceof SesiTidakValid) return galat(e.message, 401);
    throw e;
  }
  const leadId = Number((await params).id);
  if (!Number.isInteger(leadId) || leadId <= 0) return galat("Calon pembeli tidak ditemukan.", 404);
  if (Number(request.headers.get("content-length") ?? 0) > BATAS_BADAN) return galat("Berkas terlalu besar. Maksimal 50 MB per berkas.", 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return galat("Berkas tidak terbaca. Pastikan ukurannya maksimal 50 MB.");
  }
  const berkas = form.get("berkas");
  if (!(berkas instanceof File) || !berkas.size) return galat("Pilih foto, video, atau dokumen.");
  const isi = String(form.get("isi") ?? "");
  const hasil = await kirimLampiranChat(sid, leadId, { nama: berkas.name, data: new Uint8Array(await berkas.arrayBuffer()) }, isi);
  if (!hasil.ok) return galat(hasil.pesan, hasil.pesan === "Calon pembeli tidak ditemukan." ? 404 : 400);
  return NextResponse.json(hasil);
}
