import { createReadStream, statSync } from "node:fs";
import { extname } from "node:path";
import { Readable } from "node:stream";
import { adminMasuk } from "@/server/admin";
import { bolehAksesMedia } from "@/server/akses-media";
import { pathDisk } from "@/server/media";
import { penggunaSaatIni } from "@/server/sesi";

const JENIS: Record<string, string> = {
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".ogg": "audio/ogg", ".oga": "audio/ogg", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav",
  ".pdf": "application/pdf", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8", ".m4v": "video/mp4",
  ".doc": "application/msword", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint", ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** Menyajikan media dari ./data/media dengan dukungan Range (pemutar video). Media showroom lain tidak bisa dibuka. */
export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!path?.length || path.some((p) => p === ".." || p.includes("\\") || p.startsWith("."))) return new Response("Tidak ditemukan", { status: 404 });
  const rel = ["media", ...path].join("/");
  if (path[0] === "kerja") return new Response("Tidak ditemukan", { status: 404 });
  const pengguna = await penggunaSaatIni();
  const boleh = bolehAksesMedia(rel, {
    sid: pengguna?.showroom_id ?? null,
    admin: path[0] === "bukti" ? await adminMasuk() : false,
  });
  // Sama seperti file yang tidak ada, agar keberadaan media showroom lain tidak bocor.
  if (!boleh) return new Response("Tidak ditemukan", { status: 404 });
  let file: string;
  let ukuran: number;
  try {
    file = pathDisk(rel);
    const s = statSync(file);
    if (!s.isFile()) throw new Error();
    ukuran = s.size;
  } catch {
    return new Response("Tidak ditemukan", { status: 404 });
  }
  const tipe = JENIS[extname(file).toLowerCase()] ?? "application/octet-stream";
  const range = request.headers.get("range");
  const umum = { "Content-Type": tipe, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" };
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    if (!m) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${ukuran}` } });
    let mulai = m[1] ? Number(m[1]) : ukuran - Number(m[2]);
    let akhir = m[1] && m[2] ? Number(m[2]) : ukuran - 1;
    if (!m[1]) { mulai = Math.max(0, mulai); akhir = ukuran - 1; }
    akhir = Math.min(akhir, ukuran - 1);
    if (mulai > akhir || mulai >= ukuran) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${ukuran}` } });
    const stream = Readable.toWeb(createReadStream(file, { start: mulai, end: akhir })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...umum, "Content-Range": `bytes ${mulai}-${akhir}/${ukuran}`, "Content-Length": String(akhir - mulai + 1) } });
  }
  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { ...umum, "Content-Length": String(ukuran) } });
}
