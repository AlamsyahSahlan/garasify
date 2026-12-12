import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormMasuk } from "@/components/form-masuk";
import { Logo } from "@/components/logo";
import { adaAkun } from "@/server/auth";
import { getDb } from "@/server/db";
import { penggunaSaatIni } from "@/server/sesi";

export const metadata = { title: "Masuk" };

export default async function HalamanMasuk() {
  await connection();
  if (await penggunaSaatIni()) redirect("/kantor");
  if (!adaAkun()) redirect("/daftar");
  const akunContoh = !!getDb().prepare("SELECT 1 FROM users WHERE email = 'demo@kemudi.id'").get();
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 inline-block"><Logo /></Link>
        <div className="kartu p-5">
          <h1 className="text-lg font-extrabold">Masuk ke Kemudi</h1>
          <p className="mb-4 text-sm text-redup">Gunakan email dan kata sandi yang Anda isi saat mendaftar.</p>
          <FormMasuk />
        </div>
        {akunContoh && (
          <p className="mt-4 text-center text-xs text-samar">Data contoh aktif. Akun contoh: <span className="font-mono">demo@kemudi.id</span> / <span className="font-mono">demo123</span></p>
        )}
      </div>
    </main>
  );
}
