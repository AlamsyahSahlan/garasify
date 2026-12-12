import Link from "next/link";
import { CalendarCheck, Clapperboard, MessagesSquare } from "lucide-react";
import { Logo } from "@/components/logo";
import { NAMA_APLIKASI } from "@/lib/merek";

const KEUNGGULAN = [
  { teks: "Video iklan otomatis dari foto dan klip HP", Ikon: Clapperboard },
  { teks: "Chat calon pembeli dibalas 24 jam", Ikon: MessagesSquare },
  { teks: "Jadwal kunjungan dan laporan harian rapi", Ikon: CalendarCheck },
];

/** Tata letak halaman Masuk dan Daftar: panel hijau muda yang ringkas di kiri, formulir di kanan. */
export function TataLetakAkun({ children, lebar = "max-w-sm" }: { children: React.ReactNode; lebar?: string }) {
  return (
    <div className="grid min-h-dvh bg-latar lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden border-r border-utama-garis/70 bg-[linear-gradient(165deg,#F3FBF7_0%,#E7F6EF_100%)] px-12 py-10 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <Link href="/" className="w-fit">
          <Logo ukuran={30} />
        </Link>

        <div className="my-auto max-w-sm">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-teks">
            Lima agen AI untuk showroom mobil bekas Anda.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-redup">Kelola mobil, chat pembeli, dan jadwal dari satu tempat.</p>
          <ul className="mt-8 space-y-4">
            {KEUNGGULAN.map(({ teks, Ikon }) => (
              <li key={teks} className="flex items-center gap-3 text-sm font-medium text-teks">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-utama-garis bg-panel text-utama shadow-[0_1px_2px_rgba(20,32,27,0.05)]">
                  <Ikon size={17} aria-hidden="true" />
                </span>
                {teks}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-samar">{NAMA_APLIKASI} · platform AI untuk showroom mobil bekas</p>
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
