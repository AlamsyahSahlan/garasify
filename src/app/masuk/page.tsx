import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormMasuk } from "@/components/form-masuk";
import { TataLetakAkun } from "@/components/tata-letak-akun";
import { AKUN_CONTOH, NAMA_APLIKASI } from "@/lib/merek";
import { getDb } from "@/server/db";
import { penggunaSaatIni } from "@/server/sesi";

export const metadata = { title: "Masuk" };

export default async function HalamanMasuk() {
  await connection();
  if (await penggunaSaatIni()) redirect("/dasbor");
  const akunContoh = !!getDb().prepare("SELECT 1 FROM users WHERE email = ? AND showroom_id IS NOT NULL").get(AKUN_CONTOH.email);
  return (
    <TataLetakAkun>
      <h1 className="text-2xl font-extrabold tracking-tight">Selamat datang kembali</h1>
      <p className="mt-1 mb-6 text-sm text-redup">Masuk ke {NAMA_APLIKASI} dengan email dan kata sandi akun Anda (pemilik atau karyawan showroom).</p>
      <div className="kartu p-5">
        <FormMasuk />
      </div>
      <p className="mt-4 text-center text-sm text-redup">Belum punya showroom di {NAMA_APLIKASI}? <Link href="/daftar" className="font-semibold text-utama hover:underline">Daftar gratis</Link></p>
      {akunContoh && (
        <p className="mt-3 text-center text-xs text-samar">Data contoh aktif. Akun contoh: <span className="font-mono">{AKUN_CONTOH.email}</span> / <span className="font-mono">{AKUN_CONTOH.sandi}</span></p>
      )}
    </TataLetakAkun>
  );
}