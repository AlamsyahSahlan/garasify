import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormDaftar } from "@/components/form-daftar";
import { TataLetakAkun } from "@/components/tata-letak-akun";
import { penggunaSaatIni } from "@/server/sesi";

export const metadata = { title: "Daftar" };

export default async function HalamanDaftar() {
  await connection();
  if (await penggunaSaatIni()) redirect("/kantor");
  return (
    <TataLetakAkun lebar="max-w-lg">
      <h1 className="text-2xl font-extrabold tracking-tight">Daftarkan showroom Anda</h1>
      <p className="mt-1 mb-6 text-sm text-redup">Gratis untuk memulai. Setelah mendaftar Anda langsung masuk sebagai pemilik showroom dan bisa menambah mobil.</p>
      <div className="kartu p-5">
        <FormDaftar />
      </div>
      <p className="mt-4 text-center text-sm text-redup">Sudah punya akun? <Link href="/masuk" className="font-semibold text-utama hover:underline">Masuk</Link></p>
    </TataLetakAkun>
  );
}