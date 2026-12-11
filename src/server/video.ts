import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { Sampel } from "@/agents/rara-logika";

const require_ = createRequire(join(process.cwd(), "package.json"));

export function pathFfmpeg(): string | null {
  try {
    const p = require_("ffmpeg-static") as string | null;
    return p && existsSync(p) ? p : null;
  } catch {
    return null;
  }
}

export function pathFfprobe(): string | null {
  try {
    const p = (require_("ffprobe-static") as { path: string }).path;
    return p && existsSync(p) ? p : null;
  } catch {
    return null;
  }
}

export function jalankanProses(bin: string, args: string[], opsi: { cwd?: string; batasMs?: number } = {}): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proses = spawn(bin, args, { cwd: opsi.cwd, windowsHide: true });
    let stdout = "";
    let stderr = "";
    proses.stdout.on("data", (d: Buffer) => { stdout += d.toString(); if (stdout.length > 8_000_000) stdout = stdout.slice(-4_000_000); });
    proses.stderr.on("data", (d: Buffer) => { stderr += d.toString(); if (stderr.length > 200_000) stderr = stderr.slice(-100_000); });
    const timer = setTimeout(() => { proses.kill(); reject(new Error(`Proses melewati batas waktu: ${args.slice(0, 4).join(" ")}`)); }, opsi.batasMs ?? 300_000);
    proses.on("error", (e) => { clearTimeout(timer); reject(e); });
    proses.on("close", (kode) => {
      clearTimeout(timer);
      if (kode === 0) resolve({ stdout, stderr });
      else reject(new Error(`FFmpeg gagal (kode ${kode}): ${stderr.split("\n").filter(Boolean).slice(-3).join(" | ").slice(0, 400)}`));
    });
  });
}

export async function ffmpeg(args: string[], cwd?: string) {
  const bin = pathFfmpeg();
  if (!bin) throw new Error("FFmpeg tidak ditemukan. Jalankan npm install ulang.");
  return jalankanProses(bin, ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd });
}

export async function durasiMedia(file: string): Promise<number> {
  const bin = pathFfprobe();
  if (!bin) throw new Error("FFprobe tidak ditemukan. Jalankan npm install ulang.");
  const { stdout } = await jalankanProses(bin, ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file], { batasMs: 30_000 });
  const n = Number(stdout.trim());
  if (!Number.isFinite(n) || n <= 0) throw new Error("Durasi video tidak terbaca.");
  return n;
}

export async function infoVideo(file: string): Promise<{ lebar: number; tinggi: number; durasi: number }> {
  const bin = pathFfprobe();
  if (!bin) throw new Error("FFprobe tidak ditemukan.");
  const { stdout } = await jalankanProses(bin, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", file], { batasMs: 30_000 });
  const data = JSON.parse(stdout) as { streams?: { width: number; height: number }[]; format?: { duration: string } };
  return { lebar: data.streams?.[0]?.width ?? 0, tinggi: data.streams?.[0]?.height ?? 0, durasi: Number(data.format?.duration ?? 0) };
}

/** Kecerahan (YAVG) dan skor pergantian adegan per 0,5 detik. */
export async function analisisKlip(file: string): Promise<Sampel[]> {
  const bin = pathFfmpeg();
  if (!bin) throw new Error("FFmpeg tidak ditemukan.");
  const { stdout } = await jalankanProses(bin, ["-hide_banner", "-loglevel", "error", "-i", file, "-an",
    "-vf", "fps=2,scale=320:-2,signalstats,select=gte(scene\\,0),metadata=print:file=-", "-f", "null", "-"], { batasMs: 180_000 });
  return parseAnalisis(stdout);
}

export function parseAnalisis(teks: string): Sampel[] {
  const hasil: Sampel[] = [];
  let kini: Sampel | null = null;
  for (const baris of teks.split(/\r?\n/)) {
    const frame = baris.match(/pts_time:([\d.]+)/);
    if (frame) {
      if (kini) hasil.push(kini);
      kini = { t: Number(frame[1]), kecerahan: 0, adegan: 0 };
      continue;
    }
    if (!kini) continue;
    const y = baris.match(/lavfi\.signalstats\.YAVG=([\d.]+)/);
    if (y) kini.kecerahan = Number(y[1]);
    const s = baris.match(/lavfi\.scene_score=([\d.]+)/);
    if (s) kini.adegan = Number(s[1]);
  }
  if (kini) hasil.push(kini);
  return hasil;
}
