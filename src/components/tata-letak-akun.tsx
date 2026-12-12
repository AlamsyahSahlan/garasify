import Link from "next/link";
import { Logo } from "@/components/logo";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";

const KEUNGGULAN = [
  { angka: "01", teks: "Video iklan otomatis dari foto dan klip HP" },
  { angka: "02", teks: "Chat pembeli dibalas 24 jam via Telegram & katalog" },
  { angka: "03", teks: "Simulasi kredit cepat dan jadwal kunjungan" },
  { angka: "04", teks: "Dasbor eksekutif & Kantor Virtual 3D" },
];

/** Tata letak halaman Masuk dan Daftar: panel obsidian mewah dengan foto studio mobil di kiri, formulir terang di kanan. */
export function TataLetakAkun({ children, lebar = "max-w-sm" }: { children: React.ReactNode; lebar?: string }) {
  return (
    <div className="grid min-h-dvh bg-latar lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-gelap p-10 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-[#E5A93C]/12 blur-3xl" />
        <Link href="/" className="relative"><Logo ukuran={32} gelap /></Link>

        {/* Visual foto studio mobil showroom (bukan tangkapan layar menu) */}
        <div className="relative mt-8 hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E0D] shadow-2xl [@media(min-height:780px)]:block">
          <div className="relative aspect-[16/10] w-full">
            <img src="/demo/photos/xpander.jpg" alt={`Unit showroom ${NAMA_APLIKASI}`} className="size-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_25%,rgba(12,14,13,0.88)_100%)]" />
            <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#E5A93C]">5 Agen AI Showroom</p>
                <p className="text-sm font-bold text-white">Promosi · Chat · Kredit · Jadwal · Laporan</p>
              </div>
              <span className="size-2 shrink-0 rounded-full bg-[#34D399]" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="relative mt-auto">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
            {SLOGAN_AWAL} <span className="text-[#E5A93C]">{SLOGAN_SOROT}</span>
          </h2>
          <ul className="mt-6 divide-y divide-white/10 border-y border-white/10 text-sm text-[#B7BEBA]">
            {KEUNGGULAN.map((k) => (
              <li key={k.angka} className="flex items-center gap-4 py-3">
                <span className="font-mono text-xs font-bold text-[#E5A93C]">{k.angka}</span>
                <span>{k.teks}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-8 text-xs text-[#7D8581]">{NAMA_APLIKASI} · platform kecerdasan buatan untuk showroom mobil bekas</p>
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
