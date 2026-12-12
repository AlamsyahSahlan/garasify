import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CalendarCheck,
  CarFront,
  Check,
  Clapperboard,
  MessagesSquare,
  Share2,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { PratinjauBeranda } from "@/components/pratinjau-beranda";
import { Inisial } from "@/components/ui";
import { AGEN } from "@/lib/agen";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";
import type { Agen } from "@/lib/types";

const PENJELASAN_AGEN: Record<Agen, { isi: string; Ikon: LucideIcon }> = {
  rara: { isi: "Membuat video iklan pendek dan teks iklan dari foto atau klip HP Anda.", Ikon: Clapperboard },
  dimas: { isi: "Membalas chat calon pembeli secara otomatis di Telegram dan katalog.", Ikon: MessagesSquare },
  sinta: { isi: "Mengingatkan calon pembeli dan mengatur jadwal kunjungan ke showroom.", Ikon: CalendarCheck },
  fajar: { isi: "Menghitung simulasi kredit dan cicilan bulanan untuk calon pembeli.", Ikon: Calculator },
  lia: { isi: "Mengirim laporan harian dan saran langkah berikutnya untuk pemilik.", Ikon: BarChart3 },
};

const LANGKAH = [
  { judul: "Daftarkan showroom", isi: "Buat akun pemilik dan isi profil showroom Anda satu kali saja.", Ikon: UserPlus },
  { judul: "Masukkan mobil", isi: "Tambahkan data mobil beserta foto atau klip HP. Rara langsung membuat video iklannya.", Ikon: CarFront },
  { judul: "Bagikan dan pantau", isi: "Bagikan katalog dan bot Telegram. Agen melayani pembeli, Anda cukup memantau dari Dasbor.", Ikon: Share2 },
];

const PAKET = [
  {
    nama: "Gratis",
    keterangan: "Untuk mencoba semua agen di showroom Anda.",
    harga: "Rp 0",
    ajakan: "Mulai gratis",
    batas: ["Maksimal 3 mobil di katalog", "Maksimal 5 video iklan (total)", "1 akun pemilik, tanpa akun karyawan"],
  },
  {
    nama: "Starter",
    keterangan: "Untuk showroom yang rutin beriklan setiap minggu.",
    harga: "Rp 79.000",
    ajakan: "Pilih Starter",
    batas: ["Maksimal 20 mobil aktif", "Maksimal 30 video iklan per bulan", "1 akun pemilik + 2 akun karyawan/penjual"],
    unggulan: true,
  },
  {
    nama: "Pro",
    keterangan: "Untuk showroom dengan stok banyak dan tim penjual.",
    harga: "Rp 149.000",
    ajakan: "Pilih Pro",
    batas: ["Mobil tanpa batas", "Maksimal 150 video iklan per bulan", "1 akun pemilik + 10 akun karyawan/penjual"],
  },
];

const TAUTAN_NAV = [
  { href: "#agen", label: "Agen AI" },
  { href: "#cara", label: "Cara Kerja" },
  { href: "#harga", label: "Harga" },
];

function JudulBagian({ label, judul, isi }: { label: string; judul: string; isi?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold text-utama">{label}</p>
      <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">{judul}</h2>
      {isi && <p className="mt-3 text-pretty text-base leading-relaxed text-redup sm:text-lg">{isi}</p>}
    </div>
  );
}

export default function Beranda() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-latar text-teks">
      <header className="sticky top-0 z-30 border-b border-garis/80 bg-panel/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" aria-label={`${NAMA_APLIKASI} beranda`}>
            <Logo ukuran={28} />
          </Link>
          <nav aria-label="Navigasi beranda" className="ml-8 hidden items-center gap-1 md:flex">
            {TAUTAN_NAV.map((t) => (
              <a key={t.href} href={t.href} className="rounded-lg px-3 py-2 text-sm font-medium text-redup transition-colors hover:bg-netral hover:text-teks">
                {t.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/masuk" className="tombol px-3 py-1.5 sm:px-4 sm:py-2">Masuk</Link>
            <Link href="/daftar" className="tombol tombol-utama px-3 py-1.5 sm:px-4 sm:py-2">Daftar Gratis</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative border-b border-garis bg-[radial-gradient(56rem_32rem_at_50%_-6rem,rgba(14,138,99,0.10),transparent_70%)]">
          <div className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:pb-28">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-sm font-semibold text-utama">Platform AI untuk showroom mobil bekas</p>
              <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-teks sm:text-5xl lg:text-[3.6rem]">
                {SLOGAN_AWAL} <span className="text-utama">{SLOGAN_SOROT}</span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-redup sm:text-lg">
                Lima agen AI membantu Anda membuat video iklan, membalas chat pembeli 24 jam, menghitung kredit, mengatur jadwal kunjungan, dan menyusun laporan harian.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/daftar" className="tombol tombol-utama px-5 py-2.5 text-[15px]">
                  Daftar Gratis
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <a href="#harga" className="tombol px-5 py-2.5 text-[15px]">Lihat paket harga</a>
              </div>
              <p className="mt-4 text-sm text-samar">
                <Check size={15} className="-mt-0.5 mr-1.5 inline text-utama" aria-hidden="true" />
                Mulai gratis untuk 3 mobil. Kelima agen sudah termasuk.
              </p>
            </div>

            <div className="mt-14 sm:mt-16">
              <PratinjauBeranda />
            </div>
          </div>
        </section>

        <section id="agen" className="scroll-mt-16 bg-panel">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
            <JudulBagian
              label="Tim agen AI"
              judul="Lima agen yang bekerja untuk Anda."
              isi="Setiap agen bekerja otomatis dan melapor ke Dasbor serta Kantor Virtual showroom Anda."
            />
            <ul className="mt-12 flex flex-wrap justify-center gap-4">
              {AGEN.map((a) => {
                const { isi, Ikon } = PENJELASAN_AGEN[a.kode];
                return (
                  <li key={a.kode} className="kartu flex w-full flex-col p-5 sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-4rem)/5)]">
                    <div className="flex items-center justify-between">
                      <Inisial huruf={a.inisial} ukuran="lg" />
                      <Ikon size={18} className="text-samar" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-teks">{a.nama}</h3>
                    <p className="text-[13px] font-semibold text-utama">{a.peran}</p>
                    <p className="mt-2 text-sm leading-relaxed text-redup">{isi}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="cara" className="scroll-mt-16 border-y border-garis bg-latar">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
            <JudulBagian label="Cara kerja" judul="Siap dipakai dalam tiga langkah." />
            <ol className="mt-12 grid gap-4 md:grid-cols-3">
              {LANGKAH.map(({ judul, isi, Ikon }, i) => (
                <li key={judul} className="kartu flex flex-col p-6">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-9 items-center justify-center rounded-full bg-utama-muda text-sm font-bold text-utama">{i + 1}</span>
                    <Ikon size={18} className="text-samar" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-lg font-bold tracking-tight text-teks">{judul}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-redup">{isi}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="harga" className="scroll-mt-16 bg-panel" aria-labelledby="j-harga">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold text-utama">Paket harga</p>
              <h2 id="j-harga" className="mt-2 text-balance text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Semua paket sudah termasuk kelima agen.</h2>
              <p className="mt-3 text-base leading-relaxed text-redup sm:text-lg">
                Rara, Dimas, Sinta, Fajar, dan Lia aktif di setiap paket. Bedanya hanya pada batas mobil, video iklan, dan jumlah akun.
              </p>
            </div>

            <div className="mx-auto mt-12 grid max-w-5xl gap-5 lg:grid-cols-3">
              {PAKET.map((p) => (
                <div
                  key={p.nama}
                  className={`kartu flex flex-col p-7 ${p.unggulan ? "border-utama ring-1 ring-utama shadow-[0_24px_48px_-28px_rgba(14,138,99,0.5)]" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-teks">{p.nama}</h3>
                    {p.unggulan && (
                      <span className="rounded-full bg-utama-muda px-2.5 py-1 text-xs font-semibold text-utama">Paling direkomendasikan</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-redup">{p.keterangan}</p>
                  <p className="mt-6 flex items-baseline gap-1.5">
                    <span className="text-4xl font-extrabold tracking-tight text-teks">{p.harga}</span>
                    <span className="text-sm text-samar">/ bulan</span>
                  </p>
                  <Link href="/daftar" className={`tombol mt-6 w-full py-2.5 ${p.unggulan ? "tombol-utama" : ""}`}>
                    {p.ajakan}
                  </Link>
                  <ul className="mt-7 space-y-3 border-t border-garis pt-6 text-sm text-redup">
                    <li className="flex items-start gap-2.5 font-semibold text-teks">
                      <Check size={16} className="mt-0.5 shrink-0 text-utama" aria-hidden="true" />
                      Kelima agen AI aktif
                    </li>
                    {p.batas.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <Check size={16} className="mt-0.5 shrink-0 text-utama" aria-hidden="true" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-garis bg-latar">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-utama-garis bg-[linear-gradient(135deg,#FFFFFF_0%,#E7F6EF_100%)] px-7 py-10 sm:px-12 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 className="text-2xl font-extrabold tracking-tight text-teks sm:text-3xl">Coba {NAMA_APLIKASI} di showroom Anda hari ini.</h2>
                <p className="mt-2 text-base text-redup">Daftar gratis, masukkan mobil pertama, dan biarkan kelima agen mulai bekerja.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/daftar" className="tombol tombol-utama px-5 py-2.5 text-[15px]">
                  Daftar Gratis
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link href="/masuk" className="tombol px-5 py-2.5 text-[15px]">Masuk</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-garis bg-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-7 text-sm text-samar sm:px-6">
          <Logo ukuran={22} />
          <span>Lima agen AI untuk showroom mobil bekas.</span>
          <nav aria-label="Tautan kaki" className="flex gap-5 sm:ml-auto">
            {TAUTAN_NAV.map((t) => (
              <a key={t.href} href={t.href} className="transition-colors hover:text-teks">{t.label}</a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
