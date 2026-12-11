import { join, normalize, resolve, sep } from "node:path";
import { DATA_DIR } from "@/server/db";

export const MEDIA_DIR = join(DATA_DIR, "media");
export const PUBLIC_DIR = join(process.cwd(), "public");

/** Lokasi file di disk untuk path media yang disimpan di database. */
export function pathDisk(path: string): string {
  if (path.startsWith("/")) {
    const hasil = resolve(PUBLIC_DIR, "." + normalize(path));
    if (!hasil.startsWith(PUBLIC_DIR + sep)) throw new Error("Path media tidak valid.");
    return hasil;
  }
  const hasil = resolve(DATA_DIR, normalize(path));
  if (!hasil.startsWith(MEDIA_DIR + sep)) throw new Error("Path media tidak valid.");
  return hasil;
}

export function pathRelatifMedia(...bagian: string[]): string {
  return ["media", ...bagian].join("/");
}
