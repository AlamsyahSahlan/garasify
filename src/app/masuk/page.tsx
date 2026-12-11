import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { aksiMasukDemo } from "@/app/aksi";
import { FormMasuk } from "@/components/form-masuk";
import { Logo } from "@/components/logo";
import { TombolKirim } from "@/components/tombol-kirim";
import { penggunaSaatIni } from "@/server/sesi";

export const metadata = { title: "Masuk" };

export default async function HalamanMasuk() {
  await connection();
  if (await penggunaSaatIni()) redirect("/kantor");
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 inline-block"><Logo /></Link>
        <div className="kartu p-5">
          <h1 className="text-lg font-extrabold">Masuk ke Kemudi</h1>
          <p className="mb-4 text-sm text-redup">Akun demo sudah terisi. Showroom contoh: Jaya Motor, Makassar.</p>
          <form action={aksiMasukDemo} className="mb-4">
            <TombolKirim className="tombol tombol-utama w-full" proses="Masuk...">Masuk sebagai demo</TombolKirim>
          </form>
          <div className="mb-4 flex items-center gap-2 text-xs text-samar"><span className="h-px flex-1 bg-garis" />atau<span className="h-px flex-1 bg-garis" /></div>
          <FormMasuk />
        </div>
      </div>
    </main>
  );
}
