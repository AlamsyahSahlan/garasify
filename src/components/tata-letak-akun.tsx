import Link from "next/link";
import { CalendarCheck, Clapperboard, MessagesSquare } from "lucide-react";
import { Logo, OrnamenMobil } from "@/components/logo";
import { NAMA_APLIKASI } from "@/lib/merek";

const KEUNGGULAN = [
  { teks: "Video iklan otomatis dari foto dan video HP", Ikon: Clapperboard },
  { teks: "Chat calon pembeli dibalas 24 jam", Ikon: MessagesSquare },
  { teks: "Jadwal kunjungan dan laporan harian rapi", Ikon: CalendarCheck },
];

/** Tata letak halaman Masuk dan Daftar: panel grafit bercahaya emas di kiri, formulir di kanan. */
export function TataLetakAkun({ children, lebar = "max-w-sm" }: { children: React.ReactNode; lebar?: string }) {
  return (
    <div className="latar-aplikasi grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="latar-gelap hidden overflow-hidden px-12 py-10 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <OrnamenMobil className="pointer-events-none absolute -right-36 -bottom-16 -z-10 w-[34rem] max-w-none" opasitas={0.2} />
        <Link href="/" className="w-fit">
          <Logo ukuran={32} gelap />
        </Link>

        <div className="my-auto max-w-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emas-terang/80">Showroom pintar</p>
          <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-white">
            Lima agen AI untuk showroom mobil bekas <span className="teks-emas">Anda.</span>
          </h2>
          <p className="mt-3 text-base leading-relaxed text-white/60">Kelola mobil, chat pembeli, dan jadwal dari satu tempat.</p>
          <ul className="mt-9 space-y-4">
            {KEUNGGULAN.map(({ teks, Ikon }) => (
              <li key={teks} className="flex items-center gap-3 text-sm font-medium text-white/85">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-emas/30 bg-emas/10 text-emas-terang">
                  <Ikon size={17} aria-hidden="true" />
                </span>
                {teks}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-white/35">{NAMA_APLIKASI} · platform AI untuk showroom mobil bekas</p>
      </aside>

      <main className="flex items-start justify-center px-4 py-10 sm:py-14 lg:items-center">
        <div className={`w-full ${lebar}`}>
          <Link href="/" className="mb-8 inline-block lg:hidden">
            <Logo />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}