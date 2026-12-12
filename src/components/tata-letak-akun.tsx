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

/** Tata letak halaman Masuk dan Daftar: panel merek terang di kiri (layar lebar), formulir di kanan. */
export function TataLetakAkun({ children, lebar = "max-w-sm" }: { children: React.ReactNode; lebar?: string }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden border-r border-garis bg-netral p-10 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <Link href="/"><Logo ukuran={32} /></Link>
        {/* Disembunyikan di layar laptop yang pendek supaya slogan dan daftar keunggulan tetap muat. */}
        <div className="relative mt-10 hidden -rotate-1 overflow-hidden rounded-xl border-2 border-teks bg-panel shadow-[6px_6px_0_#17140F] [@media(min-height:820px)]:block">
          <Image src="/demo/kantor-virtual.png" alt={`Kantor Virtual 3D ${NAMA_APLIKASI}: lima agen di meja masing-masing`} width={1440} height={900} sizes="40vw" className="h-auto w-full" />
          <span className="absolute bottom-3 left-3 rounded-md border-2 border-teks bg-oranye px-2 py-0.5 text-[11px] font-bold">Kantor 3D · bisa dimainkan</span>
        </div>
        <div className="mt-auto">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
            {SLOGAN_AWAL} <span className="bg-[linear-gradient(transparent_62%,#FFB98A_62%)]">{SLOGAN_SOROT}</span>
          </h2>
          <ul className="mt-8 divide-y divide-garis border-y border-garis text-sm">
            {KEUNGGULAN.map((k) => (
              <li key={k.angka} className="flex items-center gap-4 py-3">
                <span className="font-mono text-xs font-bold text-utama">{k.angka}</span>{k.teks}
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-10 text-xs text-samar">{NAMA_APLIKASI} · lima agen AI untuk showroom mobil bekas</p>
      </aside>
      <main className="flex items-start justify-center px-4 py-10 lg:items-center lg:py-14">
        <div className={`w-full ${lebar}`}>
          <Link href="/" className="mb-6 inline-block lg:hidden"><Logo /></Link>
          {children}
        </div>
      </main>
    </div>
  );
}
