import Link from "next/link";
import { FormLupaSandi } from "@/components/form-lupa-sandi";
import { TataLetakAkun } from "@/components/tata-letak-akun";

export const metadata = { title: "Lupa kata sandi" };

export default function HalamanLupaSandi() {
  return (
    <TataLetakAkun>
      <h1 className="text-2xl font-extrabold tracking-tight">Lupa kata sandi</h1>
      <p className="mt-1 mb-6 text-sm text-redup">Kode 6 digit dikirim ke akun Telegram pemilik showroom yang sudah tertaut. Karyawan bisa meminta kodenya kepada pemilik.</p>
      <div className="kartu p-5">
        <FormLupaSandi />
      </div>
      <div className="mt-4 rounded-k border border-garis bg-panel p-4 text-xs text-redup">
        <p className="font-semibold text-teks">Telegram pemilik belum tertaut?</p>
        <p className="mt-1">Minta pengelola komputer server menjalankan perintah ini di folder aplikasi:</p>
        <code className="mt-2 block rounded-lg bg-netral px-2.5 py-1.5 font-mono text-[11px] text-teks">npm run reset-sandi -- email@contoh.com SandiBaru123</code>
      </div>
      <p className="mt-4 text-center text-sm text-redup"><Link href="/masuk" className="font-semibold text-utama hover:underline">Kembali ke halaman Masuk</Link></p>
    </TataLetakAkun>
  );
}