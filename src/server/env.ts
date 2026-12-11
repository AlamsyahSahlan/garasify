import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Membuat .env.local dari .env.example bila belum ada. */
export function pastikanEnvLocal(cwd = process.cwd()): boolean {
  const lokal = join(cwd, ".env.local");
  const contoh = join(cwd, ".env.example");
  if (!existsSync(lokal) && existsSync(contoh)) {
    copyFileSync(contoh, lokal);
    return true;
  }
  return false;
}

/** Memuat .env.local untuk worker/skrip (Next.js memuatnya sendiri). Variabel yang sudah ada tidak ditimpa. */
export function muatEnv(cwd = process.cwd()) {
  for (const nama of [".env.local", ".env"]) {
    const file = join(cwd, nama);
    if (!existsSync(file)) continue;
    for (const baris of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = baris.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || baris.trim().startsWith("#")) continue;
      const nilai = m[2].replace(/^["']|["']$/g, "");
      if (process.env[m[1]] === undefined) process.env[m[1]] = nilai;
    }
  }
}
