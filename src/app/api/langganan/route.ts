import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { kodePaketValid } from "@/lib/paket";
import { getDb } from "@/server/db";
import { ajukanPembayaran } from "@/server/langganan";
import { MEDIA_DIR, pathRelatifMedia } from "@/server/media";
import { AksesDitolak, SesiTidakValid, wajibPemilikApi } from "@/server/sesi";

const JENIS_BUKTI: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const BATAS_BUKTI = 5 * 1024 * 1024;

function galat(pesan: string, status = 400) {
  return NextResponse.json({ ok: false, pesan }, { status });
}

/** Pemilik mengunggah bukti bayar paket Starter/Pro; dicatat sebagai "menunggu_konfirmasi" untuk pengelola. */
export async function POST(request: Request) {
  let pengguna;
  try {
    pengguna = await wajibPemilikApi();
  } catch (e) {
    if (e instanceof SesiTidakValid) return galat(e.message, 401);
    if (e instanceof AksesDitolak) return galat(e.message, 403);
    throw e;
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return galat("Data formulir tidak terbaca.");
  }
  const paket = form.get("paket");
  if (!kodePaketValid(paket) || paket === "gratis") return galat("Pilih paket Starter atau Pro.");
  const bukti = form.get("bukti");
  if (!(bukti instanceof File) || !bukti.size) return galat("Unggah foto bukti bayar (JPG, PNG, atau WEBP).");
  const ext = JENIS_BUKTI[bukti.type];
  if (!ext) return galat("Bukti bayar harus berupa gambar JPG, PNG, atau WEBP.");
  if (bukti.size > BATAS_BUKTI) return galat("Ukuran bukti bayar maksimal 5 MB.");
  const catatan = String(form.get("catatan") ?? "").trim().slice(0, 300) || null;
  const sid = pengguna.showroom_id;
  if (getDb().prepare("SELECT 1 FROM pembayaran WHERE showroom_id = ? AND status = 'menunggu_konfirmasi'").get(sid)) {
    return galat("Masih ada bukti bayar yang menunggu konfirmasi. Tunggu hasilnya sebelum mengirim lagi.");
  }
  const nama = `${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`;
  const folder = join(MEDIA_DIR, "bukti", String(sid));
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, nama), Buffer.from(await bukti.arrayBuffer()));
  const hasil = ajukanPembayaran(sid, pengguna.id, paket, pathRelatifMedia("bukti", String(sid), nama), catatan, getDb());
  return NextResponse.json(hasil, { status: hasil.ok ? 200 : 400 });
}
