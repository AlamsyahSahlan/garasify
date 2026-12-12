import Image from "next/image";
import Link from "next/link";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { connection } from "next/server";
import { ArrowRight, BarChart3, Calculator, CalendarCheck, CarFront, Check, Clapperboard, MessagesSquare, Sparkles, UserPlus } from "lucide-react";
import { Logo } from "@/components/logo";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";
import { adaAkun } from "@/server/auth";
import { getDb } from "@/server/db";

const AGEN_BERANDA = [
  { nama: "Rara", peran: "Promosi", Ikon: Clapperboard, warna: "bg-[#F1EBFF] text-[#6D4BFF]", isi: "Membuat video iklan 20–30 detik serta teks iklan OLX, Facebook, dan Instagram dari foto atau klip HP." },
  { nama: "Dimas", peran: "Layanan Pembeli", Ikon: MessagesSquare, warna: "bg-utama-muda text-utama", isi: "Membalas chat Telegram dan katalog 24 jam, lengkap dengan video dan foto mobil." },
  { nama: "Fajar", peran: "Simulasi Kredit", Ikon: Calculator, warna: "bg-[#FFF4E0] text-[#B26A00]", isi: "Menghitung cicilan 1–5 tahun sesuai uang muka pilihan pembeli." },
  { nama: "Sinta", peran: "Tindak Lanjut", Ikon: CalendarCheck, warna: "bg-[#E6F7F2] text-[#0F8A68]", isi: "Mengingatkan pembeli yang diam dan mengatur jadwal datang ke showroom." },
  { nama: "Lia", peran: "Laporan", Ikon: BarChart3, warna: "bg-[#FDEBF3] text-[#C02672]", isi: "Mengirim laporan harian dan saran ke Telegram pemilik setiap malam." },
];

const LANGKAH = [
  { judul: "Daftarkan showroom", isi: "Isi akun pemilik dan data showroom. Cukup sekali.", Ikon: UserPlus },
  { judul: "Tambah mobil", isi: "Isi data mobil, unggah foto dan video dari HP. Rara langsung membuat video iklannya.", Ikon: CarFront },
  { judul: "Agen melayani pembeli", isi: "Bagikan katalog dan bot Telegram. Agen menjawab, menghitung cicilan, dan mengatur jadwal 24 jam.", Ikon: Sparkles },
];

const PAKET = [
  { nama: "Dasar", harga: "Rp 299.000", isi: ["Dimas: balas chat Telegram dan katalog", "Fajar: simulasi kredit", "Katalog publik dengan kode QR", "Kotak masuk pembeli"] },
  { nama: "Lengkap", harga: "Rp 699.000", isi: ["Semua fitur Dasar", "Rara: video iklan tegak dan mendatar", "Sinta: tindak lanjut dan jadwal kunjungan", "Lia: laporan harian ke Telegram pemilik"], utama: true },
];

const ANGKA = [
  { nilai: "24 jam", ket: "chat dibalas" },
  { nilai: "20–30 dtk", ket: "video iklan" },
  { nilai: "5 agen", ket: "AI siap kerja" },
];

export default async function Beranda() {
  await connection();
  const adaTangkapan = existsSync(join(process.cwd(), "public", "demo", "kantor-virtual.png"));
  // Sebelum ada akun, ajakan utama adalah Daftar; sesudahnya, Masuk.
  const terbuka = !adaAkun();
  const ajakan = terbuka ? { href: "/daftar", teks: "Daftar" } : { href: "/masuk", teks: "Masuk" };
  const showroom = getDb().prepare("SELECT slug FROM showroom ORDER BY id LIMIT 1").get() as { slug: string } | undefined;
  return (
    <div className="min-h-dvh">
      <div className="relative overflow-hidden bg-gelap text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_60%_at_85%_0%,rgba(109,75,255,0.38),transparent_70%),radial-gradient(45%_55%_at_0%_30%,rgba(43,80,232,0.35),transparent_70%)]" />
        <header className="relative mx-auto flex max-w-6xl items-center gap-2 px-4 py-4">
          <Link href="/"><Logo gelap /></Link>
          <nav className="ml-auto flex items-center gap-1 text-sm font-semibold">
            <a href="#agen" className="hidden px-3 py-2 text-slate-300 hover:text-white md:inline">Agen</a>
            <a href="#cara" className="hidden px-3 py-2 text-slate-300 hover:text-white md:inline">Cara kerja</a>
            <a href="#harga" className="hidden px-3 py-2 text-slate-300 hover:text-white md:inline">Harga</a>
            {showroom && <Link href={`/katalog/${showroom.slug}`} className="hidden px-3 py-2 text-slate-300 hover:text-white sm:inline">Katalog</Link>}
            {terbuka && <Link href="/masuk" className="px-3 py-2 text-slate-100 hover:text-white">Masuk</Link>}
            <Link href={ajakan.href} className="tombol tombol-utama ml-1">{ajakan.teks}</Link>
          </nav>
        </header>
        <section className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-6 lg:grid-cols-[1fr_1.25fr] lg:items-center lg:pb-24 lg:pt-12">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#C9D3FF]">
              <Sparkles size={14} aria-hidden="true" className="text-[#FFD166]" />5 agen AI untuk showroom mobil bekas
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
              {SLOGAN_AWAL} <span className="bg-[linear-gradient(90deg,#8FA5FF,#C9B3FF)] bg-clip-text text-transparent">{SLOGAN_SOROT}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-slate-300 sm:text-lg">
              {NAMA_APLIKASI} membuat video iklan dari foto dan klip HP, membalas chat pembeli 24 jam, menghitung cicilan, dan mengatur jadwal kunjungan ke showroom Anda.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={ajakan.href} className="tombol tombol-utama px-5 py-3 text-base">{terbuka ? "Daftarkan showroom" : "Masuk"}<ArrowRight size={18} aria-hidden="true" /></Link>
              {showroom && <Link href={`/katalog/${showroom.slug}`} className="tombol border-white/20 bg-white/5 px-5 py-3 text-base text-white hover:bg-white/10">Lihat katalog</Link>}
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {ANGKA.map((a) => (
                <div key={a.ket}>
                  <dt className="sr-only">{a.ket}</dt>
                  <dd className="text-xl font-extrabold">{a.nilai}</dd>
                  <dd className="text-xs text-slate-400">{a.ket}</dd>
                </div>
              ))}
            </dl>
          </div>
          <figure className="rounded-2xl border border-white/10 bg-white/5 p-2 shadow-2xl shadow-black/50">
            <div className="flex items-center gap-1.5 px-2 pb-2 pt-1" aria-hidden="true">
              <span className="size-2.5 rounded-full bg-[#FF5F57]" /><span className="size-2.5 rounded-full bg-[#FEBC2E]" /><span className="size-2.5 rounded-full bg-[#28C840]" />
            </div>
            {adaTangkapan ? (
              <Image src="/demo/kantor-virtual.png" alt={`Tangkapan layar Kantor Virtual ${NAMA_APLIKASI}: lima meja agen dengan status kerja dan linimasa aktivitas`} width={1440} height={900} priority className="h-auto w-full rounded-lg" />
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center rounded-lg bg-gelap-2 text-sm text-slate-400">Tangkapan layar Kantor Virtual</div>
            )}
            <figcaption className="px-2 pb-1 pt-2 text-xs text-slate-400">Kantor Virtual: status setiap agen diperbarui otomatis.</figcaption>
          </figure>
        </section>
      </div>

      <main>
        <section id="agen" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16">
          <p className="text-sm font-semibold text-utama">Tim virtual Anda</p>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Lima agen, satu tujuan: pembeli datang.</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {AGEN_BERANDA.map(({ nama, peran, Ikon, warna, isi }) => (
              <div key={nama} className="kartu p-5">
                <span className={`inline-flex size-10 items-center justify-center rounded-k ${warna}`}><Ikon size={20} aria-hidden="true" /></span>
                <h3 className="mt-4 text-lg font-extrabold">{nama}</h3>
                <p className="text-xs font-semibold uppercase tracking-wide text-samar">{peran}</p>
                <p className="mt-2 text-sm text-redup">{isi}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="cara" className="scroll-mt-4 border-y border-garis bg-panel">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <p className="text-sm font-semibold text-utama">Cara kerja</p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Mulai dalam 3 langkah.</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {LANGKAH.map(({ judul, isi, Ikon }, i) => (
                <li key={judul} className="relative rounded-k border border-garis bg-latar p-6">
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-[linear-gradient(135deg,#2B50E8,#6D4BFF)] text-base font-extrabold text-white">{i + 1}</span>
                  <Ikon size={22} aria-hidden="true" className="absolute right-6 top-6 text-utama-garis" />
                  <h3 className="mt-4 text-lg font-extrabold">{judul}</h3>
                  <p className="mt-1.5 text-sm text-redup">{isi}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="harga" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16" aria-labelledby="j-harga">
          <p className="text-sm font-semibold text-utama">Harga</p>
          <h2 id="j-harga" className="mt-1 text-3xl font-extrabold tracking-tight">Bayar bulanan. Berhenti kapan saja.</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {PAKET.map((p) => (
              <div key={p.nama} className={`kartu relative p-6 ${p.utama ? "border-utama ring-1 ring-utama" : ""}`}>
                {p.utama && <span className="absolute -top-3 right-6 rounded-full bg-[linear-gradient(90deg,#2B50E8,#6D4BFF)] px-3 py-1 text-xs font-bold text-white">Paling lengkap</span>}
                <h3 className="font-bold">{p.nama}</h3>
                <p className="mt-2"><span className="text-4xl font-extrabold tracking-tight">{p.harga}</span><span className="text-sm text-redup">/bulan</span></p>
                <ul className="mt-5 space-y-2 text-sm">
                  {p.isi.map((x) => <li key={x} className="flex gap-2"><Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-utama" />{x}</li>)}
                </ul>
                <Link href={ajakan.href} className={`tombol mt-6 w-full py-2.5 ${p.utama ? "tombol-utama" : ""}`}>{terbuka ? "Daftar" : "Masuk"}</Link>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16">
          <div className="relative overflow-hidden rounded-2xl bg-gelap px-6 py-12 text-white sm:px-12">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_100%_0%,rgba(109,75,255,0.45),transparent_70%)]" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Siap menjalankan showroom secara otomatis?</h2>
                <p className="mt-2 text-slate-300">Daftar sekali, tambah mobil pertama, lalu biarkan agen bekerja.</p>
              </div>
              <Link href={ajakan.href} className="tombol tombol-utama px-5 py-3 text-base">{terbuka ? "Daftarkan showroom" : "Masuk"}<ArrowRight size={18} aria-hidden="true" /></Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-garis bg-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-xs text-samar">
          <Logo ukuran={20} />
          <span>Lima agen AI untuk showroom mobil bekas.</span>
          <span className="ml-auto">Chat uji coba melalui Telegram.</span>
        </div>
      </footer>
    </div>
  );
}
