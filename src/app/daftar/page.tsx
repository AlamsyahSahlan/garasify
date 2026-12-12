import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormDaftar } from "@/components/form-daftar";
import { TataLetakAkun } from "@/components/tata-letak-akun";
import { NAMA_APLIKASI } from "@/lib/merek";
import { adaAkun } from "@/server/auth";
import { penggunaSaatIni } from "@/server/sesi";

export const metadata = { title: "Daftar" };

export default async function HalamanDaftar() {
  await connection();
  if (await penggunaSaatIni()) redirect("/kantor");
  const terbuka = !adaAkun();
  if (!terbuka) {
    return (
      <TataLetakAkun>
        <h1 className="text-2xl font-extrabold tracking-tight">Showroom sudah terdaftar</h1>
        <p className="mt-1 mb-6 text-sm text-redup">Satu website {NAMA_APLIKASI} dipakai untuk satu showroom. Silakan masuk dengan akun pemilik.</p>
        <Link href="/masuk" className="tombol tombol-utama w-full py-2.5">Masuk</Link>
      </TataLetakAkun>
    );
  }
  return (
    <TataLetakAkun lebar="max-w-lg">
      <h1 className="text-2xl font-extrabold tracking-tight">Daftarkan showroom Anda</h1>
      <p className="mt-1 mb-6 text-sm text-redup">Isi data di bawah satu kali. Setelah itu Anda langsung masuk dan bisa menambah mobil.</p>
      <div className="kartu p-5">
        <FormDaftar />
      </div>
      <p className="mt-4 text-center text-sm text-redup">Sudah punya akun? <Link href="/masuk" className="font-semibold text-utama hover:underline">Masuk</Link></p>
    </TataLetakAkun>
  );
}
