import Link from "next/link";
import { connection } from "next/server";
import { FormMobilBaru } from "@/components/form-mobil-baru";
import { JudulHalaman } from "@/components/ui";
import { cekKuotaMobil, cekKuotaVideo } from "@/server/kuota";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Tambah mobil" };

export default async function HalamanMobilBaru() {
  await connection();
  const pengguna = await wajibMasuk();
  const mobil = cekKuotaMobil(pengguna.showroom_id);
  const video = cekKuotaVideo(pengguna.showroom_id);
  return (
    <>
      <JudulHalaman judul="Tambah mobil" keterangan="Isi data mobil dan pilih foto/video dari HP. Setelah disimpan, Rara langsung membuatkan video iklan dan teks iklannya." />
      {!mobil.ok ? (
        <div className="kartu space-y-3 p-5 text-sm">
          <p className="font-semibold text-aksen">{mobil.pesan}</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/mobil" className="tombol">Kembali ke daftar mobil</Link>
            {pengguna.peran === "pemilik" && <Link href="/langganan" className="tombol tombol-utama">Lihat paket</Link>}
          </div>
        </div>
      ) : (
        <>
          {!video.ok && (
            <p role="alert" className="mb-4 rounded-k border border-emas-garis bg-emas-muda px-3 py-2 text-sm text-[#7A4B0F]">
              {video.pesan} Mobil tetap bisa disimpan ke katalog, tetapi Rara tidak membuat video iklannya.
            </p>
          )}
          <FormMobilBaru />
        </>
      )}
    </>
  );
}