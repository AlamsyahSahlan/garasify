import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { LABEL_KLIP, type LabelKlip } from "@/lib/types";
import { BATAS_DURASI_KLIP, BATAS_UKURAN_FILE, tebakLabel } from "@/agents/rara-logika";
import { getDb, sekarangIso } from "@/server/db";
import { MEDIA_DIR, pathRelatifMedia } from "@/server/media";
import { antrekanJob, catatAktivitas } from "@/server/repo";
import { SesiTidakValid, wajibMasukApi } from "@/server/sesi";
import { durasiMedia } from "@/server/video";

const tahunIni = new Date().getFullYear();

const mobilSchema = z.object({
  merek: z.string().trim().min(2).max(40),
  model: z.string().trim().min(1).max(40),
  varian: z.string().trim().max(60).optional().default(""),
  tahun: z.coerce.number().int().min(1980).max(tahunIni + 1),
  transmisi: z.enum(["otomatis", "manual"]),
  bahan_bakar: z.enum(["Bensin", "Diesel", "Hibrida", "Listrik"]),
  warna: z.string().trim().min(2).max(40),
  jarak_tempuh_km: z.coerce.number().int().min(0).max(2_000_000),
  harga: z.coerce.number().int().min(1_000_000).max(50_000_000_000),
  pajak_berlaku_sampai: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/).optional().or(z.literal("")),
  kondisi: z.string().trim().max(400).optional().default(""),
  kelengkapan: z.string().trim().max(300).optional().default(""),
  tebak_otomatis: z.string().optional(),
  pakai_contoh: z.string().optional(),
});

const JENIS_VIDEO: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov" };
const JENIS_FOTO: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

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

export async function POST(request: Request) {
  try {
    await wajibMasukApi();
  } catch (e) {
    if (e instanceof SesiTidakValid) return galat(e.message, 401);
    throw e;
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return galat("Data formulir tidak terbaca. Pastikan setiap file berukuran maksimal 100 MB.");
  }
  const data = mobilSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!data.success) return galat(`Periksa isian: ${data.error.issues.map((i) => i.path.join(".")).join(", ")}.`);
  const berkas = form.getAll("klip").filter((f): f is File => f instanceof File && f.size > 0);
  const label = form.getAll("label").map(String);
  const pakaiContoh = data.data.pakai_contoh === "1";
  if (!berkas.length && !pakaiContoh) return galat("Unggah minimal 1 video atau foto mobil.");
  if (berkas.length > 6) return galat("Maksimal 6 berkas (hingga 5 video dan foto).");
  if (berkas.filter((f) => JENIS_VIDEO[f.type]).length > 5) return galat("Maksimal 5 video.");
  for (const f of berkas) {
    if (f.size > BATAS_UKURAN_FILE) return galat(`${f.name} melebihi 100 MB.`);
    if (!JENIS_VIDEO[f.type] && !JENIS_FOTO[f.type]) return galat(`${f.name}: format harus MP4, MOV, JPG, PNG, atau WEBP.`);
  }

  const db = getDb();
  const d = data.data;
  const pajak = d.pajak_berlaku_sampai ? (d.pajak_berlaku_sampai.length === 7 ? `${d.pajak_berlaku_sampai}-01` : d.pajak_berlaku_sampai) : null;
  const hasil = db.prepare(`INSERT INTO cars(merek, model, varian, tahun, transmisi, bahan_bakar, warna, jarak_tempuh_km, harga, pajak_berlaku_sampai,
    kondisi, kelengkapan, status, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tersedia', ?)`)
    .run(d.merek, d.model, d.varian || null, d.tahun, d.transmisi, d.bahan_bakar, d.warna, d.jarak_tempuh_km, d.harga, pajak,
      d.kondisi || null, d.kelengkapan || null, sekarangIso());
  const carId = Number(hasil.lastInsertRowid);
  const folder = join(MEDIA_DIR, "unggahan", String(carId));
  try {
    await mkdir(folder, { recursive: true });
    const simpan = db.prepare("INSERT INTO car_media(car_id, jenis, label, path, durasi_detik, urutan) VALUES (?, ?, ?, ?, ?, ?)");
    const tebak = d.tebak_otomatis === "1";
    for (let i = 0; i < berkas.length; i++) {
      const f = berkas[i];
      const video = !!JENIS_VIDEO[f.type];
      const ext = video ? JENIS_VIDEO[f.type] : JENIS_FOTO[f.type];
      const nama = `${i + 1}-${randomBytes(4).toString("hex")}.${ext}`;
      const lokasi = join(folder, nama);
      await writeFile(lokasi, Buffer.from(await f.arrayBuffer()));
      let durasi: number | null = null;
      if (video) {
        try {
          durasi = await durasiMedia(lokasi);
        } catch {
          throw new Error(`${f.name} tidak dapat dibaca sebagai video.`);
        }
        if (durasi > BATAS_DURASI_KLIP + 0.5) throw new Error(`${f.name} berdurasi ${Math.round(durasi)} detik. Maksimal 60 detik per klip.`);
      }
      const pilihan = label[i] as LabelKlip;
      const lbl = tebak || !LABEL_KLIP.includes(pilihan) ? tebakLabel(i) : pilihan;
      simpan.run(carId, video ? "video" : "foto", lbl, pathRelatifMedia("unggahan", String(carId), nama), durasi, i);
    }
    if (!berkas.length && pakaiContoh) {
      KLIP_CONTOH.forEach((k, i) => simpan.run(carId, "video", k.label, k.path, null, i));
    }
  } catch (error) {
    db.prepare("DELETE FROM car_media WHERE car_id = ?").run(carId);
    db.prepare("DELETE FROM cars WHERE id = ?").run(carId);
    await rm(folder, { recursive: true, force: true }).catch(() => undefined);
    return galat(error instanceof Error ? error.message : "Unggahan gagal.");
  }
  catatAktivitas({ agen: "rara", aksi: "terima_klip", ringkasan: `Menerima ${berkas.length || KLIP_CONTOH.length} berkas untuk ${d.merek} ${d.model} ${d.tahun}`, ref_id: carId });
  antrekanJob("rara", { car_id: carId });
  return NextResponse.json({ ok: true, id: carId });
}
