import Link from "next/link";
import { FormLupaSandi } from "@/components/form-lupa-sandi";
import { TataLetakAkun } from "@/components/tata-letak-akun";

export const metadata = { title: "Lupa kata sandi" };

export default function HalamanLupaSandi() {
  return (
    <TataLetakAkun>
      <h1 className="text-2xl font-extrabold tracking-tight">Lupa kata sandi</h1>
      <p className="mt-1 mb-6 text-sm text-redup">Isi email akun Anda. Kode 6 angka dikirim ke Telegram pemilik showroom (bila sudah ditautkan di Pengaturan).</p>
      <div className="kartu p-5">
        <FormLupaSandi />
      </div>
      <div className="mt-4 rounded-k border border-garis bg-panel p-4 text-xs text-redup">
        <p className="font-semibold text-teks">Tidak menerima kode?</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4">
          <li><b>Karyawan:</b> minta pemilik showroom membuka Pengaturan → Akun karyawan → <b>Lupa sandi? Buat baru</b>.</li>
          <li><b>Pemilik</b> yang belum menautkan Telegram: hubungi admin Garasify untuk dibuatkan kata sandi sementara.</li>
        </ul>
      </div>
      <p className="mt-4 text-center text-sm text-redup"><Link href="/masuk" className="font-semibold text-utama hover:underline">Kembali ke halaman Masuk</Link></p>
    </TataLetakAkun>
  );
}