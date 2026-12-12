import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FormMasuk } from "@/components/form-masuk";
import { TataLetakAkun } from "@/components/tata-letak-akun";
import { AKUN_CONTOH, NAMA_APLIKASI } from "@/lib/merek";
import { adaAkun } from "@/server/auth";
import { getDb } from "@/server/db";
import { penggunaSaatIni } from "@/server/sesi";

export const metadata = { title: "Masuk" };

export default async function HalamanMasuk() {
  await connection();
  if (await penggunaSaatIni()) redirect("/kantor");
  if (!adaAkun()) redirect("/daftar");
  const akunContoh = !!getDb().prepare("SELECT 1 FROM users WHERE email = ?").get(AKUN_CONTOH.email);
  return (
    <TataLetakAkun>
      <h1 className="text-2xl font-extrabold tracking-tight">Selamat datang kembali</h1>
      <p className="mt-1 mb-6 text-sm text-redup">Masuk ke {NAMA_APLIKASI} dengan email dan kata sandi yang Anda isi saat mendaftar.</p>
      <div className="kartu p-5">
        <FormMasuk />
      </div>
      {akunContoh && (
        <p className="mt-4 text-center text-xs text-samar">Data contoh aktif. Akun contoh: <span className="font-mono">{AKUN_CONTOH.email}</span> / <span className="font-mono">{AKUN_CONTOH.sandi}</span></p>
      )}
    </TataLetakAkun>
  );
}
