import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NAMA_COOKIE, penggunaDariToken, type Pengguna } from "@/server/auth";

export async function penggunaSaatIni(): Promise<Pengguna | null> {
  const toko = await cookies();
  return penggunaDariToken(toko.get(NAMA_COOKIE)?.value);
}

/** Untuk halaman: alihkan ke /masuk bila belum login. */
export async function wajibMasuk(): Promise<Pengguna> {
  const pengguna = await penggunaSaatIni();
  if (!pengguna) redirect("/masuk");
  return pengguna;
}

/** Untuk Route Handler dan Server Action: lempar galat bila belum login. */
export async function wajibMasukApi(): Promise<Pengguna> {
  const pengguna = await penggunaSaatIni();
  if (!pengguna) throw new SesiTidakValid();
  return pengguna;
}

export class SesiTidakValid extends Error {
  constructor() {
    super("Sesi tidak valid. Silakan masuk kembali.");
  }
}
