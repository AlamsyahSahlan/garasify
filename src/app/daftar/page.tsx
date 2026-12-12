import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormDaftar } from "@/components/form-daftar";
import { Logo } from "@/components/logo";
import { adaAkun } from "@/server/auth";
import { penggunaSaatIni } from "@/server/sesi";

export const metadata = { title: "Daftar" };

export default async function HalamanDaftar() {
  await connection();
  if (await penggunaSaatIni()) redirect("/kantor");
  const terbuka = !adaAkun();
  return (
    <main className="flex min-h-dvh items-start justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <Link href="/" className="mb-6 inline-block"><Logo /></Link>
        <div className="kartu p-5">
          {terbuka ? (
            <>
              <h1 className="text-lg font-extrabold">Daftarkan showroom Anda</h1>
              <p className="mb-5 text-sm text-redup">Isi data di bawah satu kali. Setelah itu Anda langsung masuk dan bisa menambah mobil.</p>
              <FormDaftar />
            </>
          ) : (
            <>
              <h1 className="text-lg font-extrabold">Showroom sudah terdaftar</h1>
              <p className="mb-4 text-sm text-redup">Satu website Kemudi dipakai untuk satu showroom. Silakan masuk dengan akun pemilik.</p>
              <Link href="/masuk" className="tombol tombol-utama w-full">Masuk</Link>
            </>
          )}
        </div>
        {terbuka && <p className="mt-4 text-center text-sm text-redup">Sudah punya akun? <Link href="/masuk" className="font-semibold text-utama hover:underline">Masuk</Link></p>}
      </div>
    </main>
  );
}
