import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";

const KEUNGGULAN = [
  { angka: "01", teks: "Video iklan otomatis dari foto dan klip HP" },
  { angka: "02", teks: "Chat pembeli dibalas 24 jam" },
  { angka: "03", teks: "Simulasi kredit dan jadwal kunjungan" },
  { angka: "04", teks: "Laporan harian ke Telegram pemilik" },
];

/** Tata letak halaman Masuk dan Daftar: panel merek terang yang bersih di kiri, formulir di kanan. */
export function TataLetakAkun({ children, lebar = "max-w-sm" }: { children: React.ReactNode; lebar?: string }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden border-r border-garis bg-[linear-gradient(160deg,#F4F2EB_0%,#EAE7DC_100%)] p-10 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <Link href="/"><Logo ukuran={32} /></Link>
        {/* Cuplikan Kantor Virtual 3D tampil di layar yang cukup tinggi agar slogan dan daftar tetap leluasa. */}
        <div className="relative mt-8 hidden overflow-hidden rounded-2xl border border-garis bg-panel shadow-[0_18px_40px_-16px_rgba(16,36,29,0.2)] [@media(min-height:800px)]:block">
          <Image src="/demo/kantor-virtual.png" alt={`Kantor Virtual 3D ${NAMA_APLIKASI}: lima ruangan agen showroom`} width={1440} height={900} sizes="40vw" className="h-auto w-full" />
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-garis bg-panel/95 px-3 py-1 text-[11px] font-semibold text-teks shadow-sm backdrop-blur">
            <span className="size-1.5 rounded-full bg-utama" aria-hidden="true" />
            Kantor Virtual 3D interaktif
          </span>
        </div>
        <div className="mt-auto">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-teks">
            {SLOGAN_AWAL} <span className="text-utama">{SLOGAN_SOROT}</span>
          </h2>
          <ul className="mt-6 divide-y divide-garis border-y border-garis text-sm text-redup">
            {KEUNGGULAN.map((k) => (
              <li key={k.angka} className="flex items-center gap-4 py-3">
                <span className="font-mono text-xs font-bold text-utama">{k.angka}</span>
                <span>{k.teks}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-8 text-xs text-samar">{NAMA_APLIKASI} · lima agen kecerdasan buatan untuk showroom mobil bekas</p>
      </aside>
      <main className="flex items-start justify-center bg-latar px-4 py-10 lg:items-center lg:py-14">
        <div className={`w-full ${lebar}`}>
          <Link href="/" className="mb-6 inline-block lg:hidden"><Logo /></Link>
          {children}
        </div>
      </main>
    </div>
  );
}
