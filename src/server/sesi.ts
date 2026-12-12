import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NAMA_COOKIE, penggunaDariToken, type Pengguna } from "@/server/auth";

export async function penggunaSaatIni(): Promise<Pengguna | null> {
  const toko = await cookies();
  return penggunaDariToken(toko.get(NAMA_COOKIE)?.value);
}

export async function tokenSaatIni(): Promise<string | undefined> {
  return (await cookies()).get(NAMA_COOKIE)?.value;
}

/** Untuk halaman: alihkan ke /masuk bila belum login. */
export async function wajibMasuk(): Promise<Pengguna> {
  const pengguna = await penggunaSaatIni();
  if (!pengguna) redirect("/masuk");
  return pengguna;
}

/** Halaman khusus pemilik: karyawan dialihkan ke Kantor Virtual. */
export async function wajibPemilik(): Promise<Pengguna> {
  const pengguna = await wajibMasuk();
  if (pengguna.peran !== "pemilik") redirect("/kantor");
  return pengguna;
}

/** Untuk Route Handler dan Server Action: lempar galat bila belum login. */
export async function wajibMasukApi(): Promise<Pengguna> {
  const pengguna = await penggunaSaatIni();
  if (!pengguna) throw new SesiTidakValid();
  return pengguna;
}

/** Untuk Route Handler dan Server Action khusus pemilik (pengaturan, Telegram, akun karyawan, langganan). */
export async function wajibPemilikApi(): Promise<Pengguna> {
  const pengguna = await wajibMasukApi();
  if (pengguna.peran !== "pemilik") throw new AksesDitolak();
  return pengguna;
}

export class SesiTidakValid extends Error {
  constructor() {
    super("Sesi tidak valid. Silakan masuk kembali.");
  }
}

export class AksesDitolak extends Error {
  constructor() {
    super("Hanya pemilik showroom yang boleh melakukan ini.");
  }
}