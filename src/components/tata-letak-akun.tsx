import Link from "next/link";
import { Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";

const KEUNGGULAN = [
  "Video iklan otomatis dari foto dan klip HP",
  "Chat pembeli dibalas 24 jam",
  "Simulasi kredit dan jadwal kunjungan",
  "Laporan harian ke Telegram pemilik",
];

/** Tata letak halaman Masuk dan Daftar: panel merek di kiri (layar lebar), formulir di kanan. */
export function TataLetakAkun({ children, lebar = "max-w-sm" }: { children: React.ReactNode; lebar?: string }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-gelap p-10 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_100%_0%,rgba(109,75,255,0.4),transparent_70%),radial-gradient(60%_50%_at_0%_100%,rgba(43,80,232,0.4),transparent_70%)]" />
        <Link href="/" className="relative"><Logo gelap ukuran={32} /></Link>
        <div className="relative mt-auto">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
            {SLOGAN_AWAL} <span className="bg-[linear-gradient(90deg,#8FA5FF,#C9B3FF)] bg-clip-text text-transparent">{SLOGAN_SOROT}</span>
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-slate-300">
            {KEUNGGULAN.map((k) => (
              <li key={k} className="flex items-center gap-2.5">
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-white/10"><Check size={13} aria-hidden="true" className="text-[#A9B8FF]" /></span>{k}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-10 text-xs text-slate-500">{NAMA_APLIKASI} · lima agen AI untuk showroom mobil bekas</p>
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
