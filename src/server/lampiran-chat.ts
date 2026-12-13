import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { BATAS_LAMPIRAN_MB, ekstensi, jenisUnggahan, namaBerkasLampiran, type JenisUnggahan } from "@/lib/lampiran";
import { getDb, sekarangIso, type Db } from "@/server/db";
import { pathDisk, pathRelatifMedia } from "@/server/media";
import { catatAktivitas, leadShowroom, perbaruiLead, simpanPesanKeluar } from "@/server/repo";

export type BerkasChat = { nama: string; data: Uint8Array };
export type HasilLampiranChat = { ok: true; pesanId: number; jenis: JenisUnggahan; nama: string } | { ok: false; pesan: string };
type Tulis = (rel: string, data: Uint8Array) => Promise<void>;

const LABEL: Record<JenisUnggahan, string> = { foto: "foto", video: "video", dokumen: "dokumen" };

async function tulisDisk(rel: string, data: Uint8Array) {
  const disk = pathDisk(rel);
  await mkdir(dirname(disk), { recursive: true });
  await writeFile(disk, data);
}

/** Nama berkas aman untuk disk dan tautan: huruf, angka, spasi, titik, garis, dan kurung saja; ekstensi asli dipertahankan. */
export function namaBerkasAman(nama: string): string {
  const ext = ekstensi(nama);
  const dasar = nama.slice(0, ext ? -(ext.length + 1) : undefined)
    .normalize("NFKC").replace(/[^\p{L}\p{N} ._()-]+/gu, "-").replace(/\s+/g, " ").replace(/-{2,}/g, "-")
    .replace(/^[\s.-]+|[\s.-]+$/g, "").slice(0, 80) || "berkas";
  return ext ? `${dasar}.${ext}` : dasar;
}

/** Isi berkas harus cocok dengan ekstensinya, agar berkas palsu atau berbahaya yang diganti namanya ditolak. */
export function isiCocok(ext: string, d: Uint8Array): boolean {
  const teks = (s: string, o = 0) => d.length >= o + s.length && [...s].every((c, i) => d[o + i] === c.charCodeAt(0));
  const bita = (b: number[]) => d.length >= b.length && b.every((x, i) => d[i] === x);
  switch (ext) {
    case "jpg": case "jpeg": return bita([0xff, 0xd8, 0xff]);
    case "png": return bita([0x89, 0x50, 0x4e, 0x47]);
    case "webp": return teks("RIFF") && teks("WEBP", 8);
    case "mp4": case "mov": case "m4v": return ["ftyp", "moov", "mdat", "wide", "free"].some((k) => teks(k, 4));
    case "webm": return bita([0x1a, 0x45, 0xdf, 0xa3]);
    case "pdf": return teks("%PDF-");
    case "docx": case "xlsx": case "pptx": return bita([0x50, 0x4b, 0x03, 0x04]);
    case "doc": case "xls": case "ppt": return bita([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    case "txt": case "csv": return !d.subarray(0, 8192).includes(0);
    default: return false;
  }
}

/**
 * Pemilik/karyawan mengirim foto, video, atau dokumen ke calon pembeli dari kolom balasan chat web.
 * Berkas disimpan di media/unggahan/pemilik/<showroom>, lalu masuk antrean kirim Telegram seperti balasan biasa.
 */
export async function kirimLampiranChat(sid: number, leadId: number, berkas: BerkasChat, isi: string, db: Db = getDb(), tulis: Tulis = tulisDisk): Promise<HasilLampiranChat> {
  const lead = leadShowroom(sid, leadId, db);
  if (!lead) return { ok: false, pesan: "Calon pembeli tidak ditemukan." };
  const jenis = jenisUnggahan(berkas.nama);
  if (!jenis) return { ok: false, pesan: `${berkas.nama}: format belum didukung. Kirim foto (JPG, PNG, WEBP), video (MP4, MOV, WEBM), atau dokumen (PDF, Word, Excel, PowerPoint, TXT, CSV).` };
  if (!berkas.data.length) return { ok: false, pesan: `${berkas.nama} kosong.` };
  const batas = BATAS_LAMPIRAN_MB[jenis];
  if (berkas.data.length > batas * 1024 * 1024) return { ok: false, pesan: `${berkas.nama} melebihi ${batas} MB (batas Telegram untuk ${LABEL[jenis]}).` };
  if (!isiCocok(ekstensi(berkas.nama), berkas.data)) return { ok: false, pesan: `${berkas.nama} rusak atau isinya tidak sesuai dengan jenis berkasnya.` };
  const rel = pathRelatifMedia("unggahan", "pemilik", String(sid), `web-${Date.now()}-${randomBytes(3).toString("hex")}--${namaBerkasAman(berkas.nama)}`);
  await tulis(rel, berkas.data);
  const pesanId = simpanPesanKeluar(lead, { pengirim: "pemilik", isi: isi.trim().slice(0, 2000), lampiran: rel }, db);
  perbaruiLead(lead.id, { perlu_pemilik: 0, dibaca_pada: sekarangIso() }, db);
  const nama = namaBerkasLampiran(rel);
  catatAktivitas(sid, { agen: "dimas", aksi: "media_pemilik", ringkasan: `Pemilik mengirim ${LABEL[jenis]}${jenis === "dokumen" ? ` ${nama}` : ""} kepada ${lead.nama} dari chat web`, ref_id: lead.id }, db);
  return { ok: true, pesanId, jenis, nama };
}
