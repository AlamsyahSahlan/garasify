import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE_ADMIN = "garasify_admin";
export const UMUR_SESI_ADMIN_DETIK = 8 * 60 * 60;

/** Kunci pengelola aplikasi dari .env.local (KEMUDI_ADMIN_KUNCI). Tanpa kunci, halaman admin terkunci. */
export function kunciAdmin(): string | null {
  const kunci = process.env.KEMUDI_ADMIN_KUNCI?.trim();
  return kunci && kunci.length >= 8 ? kunci : null;
}

function sidikJari(teks: string) {
  return createHash("sha256").update(teks).digest();
}

export function cocokKunciAdmin(masukan: string): boolean {
  const kunci = kunciAdmin();
  if (!kunci) return false;
  return timingSafeEqual(sidikJari(masukan.trim()), sidikJari(kunci));
}

/** Nilai cookie admin: turunan dari kunci, jadi mengganti kunci di .env.local otomatis mengeluarkan sesi admin lama. */
export function tandaAdmin(): string | null {
  const kunci = kunciAdmin();
  return kunci ? createHmac("sha256", kunci).update("garasify-admin-v1").digest("hex") : null;
}

export async function adminMasuk(): Promise<boolean> {
  const tanda = tandaAdmin();
  const nilai = (await cookies()).get(COOKIE_ADMIN)?.value;
  if (!tanda || !nilai || nilai.length !== tanda.length) return false;
  return timingSafeEqual(Buffer.from(nilai), Buffer.from(tanda));
}
