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
  Sparkles,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo, OrnamenMobil } from "@/components/logo";
import { PratinjauBeranda } from "@/components/pratinjau-beranda";
import { AGEN } from "@/lib/agen";
import { formatRupiah } from "@/lib/format";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";
import { PAKET as ATURAN_PAKET, fiturPaket, satuanHarga, type KodePaket } from "@/lib/paket";
import type { Agen } from "@/lib/types";

const PENJELASAN_AGEN: Record<Agen, { isi: string; Ikon: LucideIcon }> = {
  rara: { isi: "Membuat video iklan pendek dan teks promosi Instagram, TikTok, Facebook, OLX, serta Telegram dari foto atau video HP Anda.", Ikon: Clapperboard },
  dimas: { isi: "Membalas chat calon pembeli secara otomatis 24 jam di Telegram berdasarkan stok mobil Anda.", Ikon: MessagesSquare },
  sinta: { isi: "Mengingatkan calon pembeli dan mengatur jadwal kunjungan ke showroom.", Ikon: CalendarCheck },
  fajar: { isi: "Menghitung simulasi kredit dan cicilan bulanan untuk calon pembeli.", Ikon: Calculator },
  lia: { isi: "Mengirim laporan harian dan saran langkah berikutnya untuk pemilik.", Ikon: BarChart3 },
};

const LANGKAH = [
  { judul: "Daftarkan showroom", isi: "Buat akun pemilik, isi profil showroom, lalu sambungkan bot Telegram Anda.", Ikon: UserPlus },
  { judul: "Masukkan mobil", isi: "Tambahkan data mobil beserta foto atau video dari HP. Rara langsung membuat video dan teks iklannya.", Ikon: CarFront },
  { judul: "Pasang iklan dan pantau", isi: "Unggah video dan teks promosi ke Instagram, TikTok, Facebook, dan OLX. Pembeli klik tautan dan langsung masuk ke bot Telegram, Anda pantau dari Dasbor.", Ikon: Share2 },
];

const KARTU_PAKET: { kode: KodePaket; keterangan: string; ajakan: string; unggulan?: boolean }[] = [
  { kode: "gratis", keterangan: "Untuk mencoba semua agen di showroom Anda.", ajakan: "Mulai gratis" },
  { kode: "starter", keterangan: "Untuk showroom yang rutin beriklan setiap minggu.", ajakan: "Pilih Starter", unggulan: true },
  { kode: "pro", keterangan: "Untuk showroom dengan stok banyak dan tim penjual.", ajakan: "Pilih Pro" },
];

const TAUTAN_NAV = [
  { href: "#agen", label: "Agen AI" },
  { href: "#cara", label: "Cara Kerja" },
  { href: "#harga", label: "Harga" },
];

const SOROTAN = [
  { nilai: "5", label: "Agen AI bekerja bersamaan" },
  { nilai: "24 jam", label: "Chat pembeli dibalas otomatis" },
  { nilai: "± 1 menit", label: "Video iklan siap unggah" },
];

function JudulBagian({ label, judul, isi, gelap = false }: { label: string; judul: string; isi?: string; gelap?: boolean }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] ${gelap ? "text-emas-terang" : "text-utama"}`}>
        <span className={`h-px w-6 ${gelap ? "bg-emas-terang/60" : "bg-utama/50"}`} />
        {label}
        <span className={`h-px w-6 ${gelap ? "bg-emas-terang/60" : "bg-utama/50"}`} />
      </p>
      <h2 className={`mt-3 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl ${gelap ? "text-white" : "text-teks"}`}>{judul}</h2>
      {isi && <p className={`mt-3 text-pretty text-base leading-relaxed sm:text-lg ${gelap ? "text-white/65" : "text-redup"}`}>{isi}</p>}
    </div>
  );
}

export default function Beranda() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-latar text-teks">
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0B0C0E]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" aria-label={`${NAMA_APLIKASI} beranda`}>
            <Logo ukuran={30} gelap />
          </Link>
          <nav aria-label="Navigasi beranda" className="ml-8 hidden items-center gap-1 md:flex">
            {TAUTAN_NAV.map((t) => (
              <a key={t.href} href={t.href} className="rounded-lg px-3 py-2 text-sm font-medium text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white">
                {t.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/masuk" className="tombol tombol-hantu px-3 py-1.5 sm:px-4 sm:py-2">Masuk</Link>
            <Link href="/daftar" className="tombol tombol-emas px-3 py-1.5 sm:px-4 sm:py-2">Daftar Gratis</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="latar-gelap -mt-16 overflow-hidden pt-16">
          <OrnamenMobil className="pointer-events-none absolute -right-[20%] top-[34%] -z-10 hidden w-[56rem] max-w-none lg:block" opasitas={0.08} />
          <div className="mx-auto max-w-6xl px-4 pb-24 pt-16 sm:px-6 sm:pt-24 lg:pb-32">
            <div className="mx-auto max-w-3xl text-center">
              <p className="inline-flex items-center gap-2 rounded-full border border-emas/35 bg-emas/[0.08] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-emas-terang">
                <Sparkles size={13} aria-hidden="true" />
                Platform AI untuk showroom mobil bekas
              </p>
              <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl lg:text-[4rem]">
                {SLOGAN_AWAL} <span className="teks-emas">{SLOGAN_SOROT}</span>
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-relaxed text-white/65 sm:text-lg">
                Lima agen AI membantu Anda membuat video iklan, membalas chat pembeli 24 jam, menghitung kredit, mengatur jadwal kunjungan, dan menyusun laporan harian.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link href="/daftar" className="tombol tombol-emas px-6 py-3 text-[15px]">
                  Daftar Gratis
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <a href="#harga" className="tombol tombol-hantu px-6 py-3 text-[15px]">Lihat paket harga</a>
              </div>
              <p className="mt-5 text-sm text-white/45">
                <Check size={15} className="-mt-0.5 mr-1.5 inline text-emas-terang" aria-hidden="true" />
                Mulai gratis untuk 3 mobil. Kelima agen sudah termasuk.
              </p>
            </div>

            <dl className="mx-auto mt-12 grid max-w-3xl grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur">
              {SOROTAN.map((s) => (
                <div key={s.label} className="px-3 py-4 text-center sm:px-6">
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">{s.nilai}</dd>
                  <dd className="mt-0.5 text-[11px] leading-snug text-white/50 sm:text-xs">{s.label}</dd>
                </div>
              ))}
            </dl>

            <div className="relative mt-16 sm:mt-20">
              <div aria-hidden="true" className="absolute inset-x-[8%] -top-10 bottom-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(201,163,90,0.28),transparent)] blur-2xl" />
              <PratinjauBeranda />
            </div>
          </div>
        </section>

        <section id="agen" className="latar-titik scroll-mt-16 bg-latar">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <JudulBagian
              label="Tim agen AI"
              judul="Lima agen yang bekerja untuk Anda."
              isi="Setiap agen bekerja otomatis dan melapor ke Dasbor serta Kantor Virtual showroom Anda."
            />
            <ul className="mt-14 flex flex-wrap justify-center gap-4">
              {AGEN.map((a, i) => {
                const { isi, Ikon } = PENJELASAN_AGEN[a.kode];
                return (
                  <li key={a.kode} className="kartu group relative flex w-full flex-col overflow-hidden p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emas-garis hover:shadow-[0_24px_48px_-28px_rgba(138,106,47,0.45)] sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-4rem)/5)]">
                    <span aria-hidden="true" className="garis-emas absolute inset-x-0 top-0 opacity-0 transition-opacity group-hover:opacity-100" />
                    <div className="flex items-center justify-between">
                      <span className="inline-flex size-11 items-center justify-center rounded-xl bg-[linear-gradient(145deg,#2A2C31,#121316)] text-emas-terang shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                        <Ikon size={19} aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-samar">0{i + 1}</span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold text-teks">{a.nama}</h3>
                    <p className="text-[13px] font-semibold text-utama">{a.peran}</p>
                    <p className="mt-2 text-sm leading-relaxed text-redup">{isi}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="cara" className="latar-gelap scroll-mt-16">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <JudulBagian label="Cara kerja" judul="Siap dipakai dalam tiga langkah." gelap />
            <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
              <span aria-hidden="true" className="garis-emas absolute inset-x-[16%] top-[2.1rem] hidden md:block" />
              {LANGKAH.map(({ judul, isi, Ikon }, i) => (
                <li key={judul} className="kaca-gelap relative flex flex-col p-7">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-10 items-center justify-center rounded-full border border-emas/50 bg-[#0B0C0E] text-sm font-bold text-emas-terang shadow-[0_0_0_6px_rgba(201,163,90,0.08)]">{i + 1}</span>
                    <Ikon size={19} className="text-white/40" aria-hidden="true" />
                  </div>
                  <h3 className="mt-6 text-lg font-bold tracking-tight text-white">{judul}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/60">{isi}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="harga" className="scroll-mt-16 bg-[linear-gradient(180deg,#F4F2ED_0%,#FFFFFF_100%)]" aria-labelledby="j-harga">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <div className="mx-auto max-w-2xl text-center">
              <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-utama">
                <span className="h-px w-6 bg-utama/50" />Paket harga<span className="h-px w-6 bg-utama/50" />
              </p>
              <h2 id="j-harga" className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Semua paket sudah termasuk kelima agen.</h2>
              <p className="mt-3 text-base leading-relaxed text-redup sm:text-lg">
                Rara, Dimas, Fajar, Sinta, dan Lia aktif di setiap paket. Bedanya pada batas mobil, video iklan, revisi video dengan Copilot, dan jumlah akun.
              </p>
            </div>

            <div className="mx-auto mt-14 grid max-w-5xl items-stretch gap-5 lg:grid-cols-3">
              {KARTU_PAKET.map((k) => {
                const p = ATURAN_PAKET[k.kode];
                const gelap = !!k.unggulan;
                return (
                  <div key={p.kode} className={`relative flex flex-col p-7 ${gelap ? "kartu-gelap lg:-my-4 lg:py-11" : "kartu"}`}>
                    {gelap && (
                      <span className="absolute -top-3 left-7 rounded-full bg-[linear-gradient(180deg,#EBCF8E,#C9A35A)] px-3 py-1 text-[11px] font-bold text-[#1A1408] shadow-[0_6px_16px_-6px_rgba(201,163,90,0.8)]">
                        Paling direkomendasikan
                      </span>
                    )}
                    <h3 className={`text-lg font-bold ${gelap ? "text-white" : "text-teks"}`}>{p.nama}</h3>
                    <p className={`mt-1.5 text-sm ${gelap ? "text-white/60" : "text-redup"}`}>{k.keterangan}</p>
                    <p className="mt-6 flex items-baseline gap-1.5">
                      <span className={`text-4xl font-extrabold tracking-tight ${gelap ? "teks-emas" : "text-teks"}`}>{p.harga ? formatRupiah(p.harga) : "Rp 0"}</span>
                      <span className={`text-sm ${gelap ? "text-white/45" : "text-samar"}`}>{satuanHarga(p)}</span>
                    </p>
                    <Link href="/daftar" className={`tombol mt-6 w-full py-2.5 ${gelap ? "tombol-emas" : "tombol-utama"}`}>
                      {k.ajakan}
                    </Link>
                    <ul className={`mt-7 space-y-3 border-t pt-6 text-sm ${gelap ? "border-white/10 text-white/70" : "border-garis text-redup"}`}>
                      <li className={`flex items-start gap-2.5 font-semibold ${gelap ? "text-white" : "text-teks"}`}>
                        <Check size={16} className={`mt-0.5 shrink-0 ${gelap ? "text-emas-terang" : "text-utama"}`} aria-hidden="true" />
                        Kelima agen AI aktif
                      </li>
                      {fiturPaket(p).map((f) => (
                        <li key={f.teks} className={`flex items-start gap-2.5 ${f.ada ? "" : gelap ? "text-white/40" : "text-samar"}`}>
                          {f.ada
                            ? <Check size={16} className={`mt-0.5 shrink-0 ${gelap ? "text-emas-terang" : "text-utama"}`} aria-hidden="true" />
                            : <X size={16} className={`mt-0.5 shrink-0 ${gelap ? "text-white/35" : "text-samar"}`} aria-hidden="true" />}
                          <span>{f.ada ? f.teks : <><span className="sr-only">Tidak termasuk: </span>{f.teks}</>}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-samar">
              Revisi video dengan Copilot dihitung per mobil dan tidak mengurangi jatah video iklan.
            </p>
          </div>
        </section>

        <section className="bg-panel px-4 pb-20 sm:px-6">
          <div className="latar-gelap mx-auto max-w-6xl overflow-hidden rounded-[28px] border border-white/10 px-7 py-12 sm:px-14 sm:py-16">
            <OrnamenMobil className="pointer-events-none absolute -right-16 bottom-[-18%] -z-10 w-[34rem] max-w-none" opasitas={0.22} />
            <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">Coba {NAMA_APLIKASI} di showroom Anda <span className="teks-emas">hari ini.</span></h2>
                <p className="mt-3 text-base text-white/60">Daftar gratis, masukkan mobil pertama, dan biarkan kelima agen mulai bekerja.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/daftar" className="tombol tombol-emas px-6 py-3 text-[15px]">
                  Daftar Gratis
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link href="/masuk" className="tombol tombol-hantu px-6 py-3 text-[15px]">Masuk</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] bg-[#0B0C0E]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-sm text-white/45 sm:px-6">
          <Logo ukuran={24} gelap />
          <span>Lima agen AI untuk showroom mobil bekas.</span>
          <nav aria-label="Tautan kaki" className="flex gap-5 sm:ml-auto">
            {TAUTAN_NAV.map((t) => (
              <a key={t.href} href={t.href} className="transition-colors hover:text-white">{t.label}</a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}