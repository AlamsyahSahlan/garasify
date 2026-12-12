import Image from "next/image";
import Link from "next/link";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { connection } from "next/server";
import { ArrowRight, BarChart3, Calculator, CalendarCheck, CarFront, Check, Clapperboard, Gamepad2, MessagesSquare, UserPlus } from "lucide-react";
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
  { judul: "Agen melayani pembeli", isi: "Bagikan katalog dan bot Telegram. Agen menjawab, menghitung cicilan, dan mengatur jadwal 24 jam.", Ikon: Gamepad2 },
];

const PAKET = [
  { nama: "Dasar", harga: "Rp 299.000", isi: ["Dimas: balas chat Telegram dan katalog", "Fajar: simulasi kredit", "Katalog publik dengan kode QR", "Kotak masuk pembeli"] },
  { nama: "Lengkap", harga: "Rp 699.000", isi: ["Semua fitur Dasar", "Rara: video iklan tegak dan mendatar", "Sinta: tindak lanjut dan jadwal kunjungan", "Lia: laporan harian ke Telegram pemilik"], utama: true },
];

const ANGKA = [
  { nilai: "24 jam", ket: "chat dibalas" },
  { nilai: "20–30 dtk", ket: "video iklan" },
  { nilai: "5 agen", ket: "di kantor 3D" },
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
      <header className="sticky top-0 z-20 border-b border-garis bg-latar/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
          <Link href="/"><Logo /></Link>
          <nav className="ml-auto flex items-center gap-1 text-sm font-semibold">
            <a href="#agen" className="hidden px-3 py-2 text-redup hover:text-teks md:inline">Agen</a>
            <a href="#cara" className="hidden px-3 py-2 text-redup hover:text-teks md:inline">Cara kerja</a>
            <a href="#harga" className="hidden px-3 py-2 text-redup hover:text-teks md:inline">Harga</a>
            {showroom && <Link href={`/katalog/${showroom.slug}`} className="hidden px-3 py-2 text-redup hover:text-teks sm:inline">Katalog</Link>}
            {terbuka && <Link href="/masuk" className="px-3 py-2 text-teks hover:underline">Masuk</Link>}
            <Link href={ajakan.href} className="tombol tombol-utama ml-1">{ajakan.teks}</Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-10 lg:grid-cols-[1fr_1.2fr] lg:items-center lg:pb-20 lg:pt-16">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-teks bg-panel px-3 py-1 text-xs font-bold">
            <span className="size-2 rounded-full bg-oranye" aria-hidden="true" />5 agen AI untuk showroom mobil bekas
          </p>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-[3.4rem]">
            {SLOGAN_AWAL} <span className="bg-[linear-gradient(transparent_60%,#FFB98A_60%)]">{SLOGAN_SOROT}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base text-redup sm:text-lg">
            {NAMA_APLIKASI} membuat video iklan dari foto dan klip HP, membalas chat pembeli 24 jam, menghitung cicilan, dan mengatur jadwal kunjungan. Semua agennya bisa Anda temui di kantor 3D.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={ajakan.href} className="tombol tombol-utama px-5 py-3 text-base">{terbuka ? "Daftarkan showroom" : "Masuk"}<ArrowRight size={18} aria-hidden="true" /></Link>
            {showroom && <Link href={`/katalog/${showroom.slug}`} className="tombol px-5 py-3 text-base">Lihat katalog</Link>}
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-garis pt-6">
            {ANGKA.map((a) => (
              <div key={a.ket}>
                <dt className="sr-only">{a.ket}</dt>
                <dd className="text-2xl font-extrabold tracking-tight">{a.nilai}</dd>
                <dd className="text-xs text-samar">{a.ket}</dd>
              </div>
            ))}
          </dl>
        </div>
        <figure className="overflow-hidden rounded-k border-2 border-teks bg-panel shadow-[8px_8px_0_#17140F]">
          {adaTangkapan ? (
            <Image src="/demo/kantor-virtual.png" alt={`Tangkapan layar Kantor Virtual 3D ${NAMA_APLIKASI}: lima agen di meja masing-masing di showroom mobil`} width={1440} height={900} priority className="h-auto w-full" />
          ) : (
            <div className="flex aspect-[16/10] items-center justify-center bg-netral text-sm text-samar">Tangkapan layar Kantor Virtual</div>
          )}
          <figcaption className="border-t-2 border-teks px-3 py-2 text-xs font-semibold">Kantor Virtual 3D: jalan dengan WASD, dekati agen, tekan E.</figcaption>
        </figure>
      </section>

      <main>
        <section id="agen" className="scroll-mt-16 border-y border-garis bg-panel">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <p className="text-sm font-bold text-utama">Tim virtual Anda</p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Lima agen, satu tujuan: pembeli datang.</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {AGEN_BERANDA.map(({ nama, peran, Ikon, warna, isi }) => (
                <div key={nama} className="rounded-k border border-garis bg-latar p-5">
                  <span className={`inline-flex size-10 items-center justify-center rounded-k ${warna}`}><Ikon size={20} aria-hidden="true" /></span>
                  <h3 className="mt-4 text-lg font-extrabold">{nama}</h3>
                  <p className="text-xs font-bold uppercase tracking-wide text-samar">{peran}</p>
                  <p className="mt-2 text-sm text-redup">{isi}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="cara" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16">
          <p className="text-sm font-bold text-utama">Cara kerja</p>
          <h2 className="mt-1 text-3xl font-extrabold tracking-tight">Mulai dalam 3 langkah.</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {LANGKAH.map(({ judul, isi, Ikon }, i) => (
              <li key={judul} className="relative rounded-k border border-garis bg-panel p-6">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-teks text-base font-extrabold text-white">{i + 1}</span>
                <Ikon size={22} aria-hidden="true" className="absolute right-6 top-6 text-samar" />
                <h3 className="mt-4 text-lg font-extrabold">{judul}</h3>
                <p className="mt-1.5 text-sm text-redup">{isi}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="harga" className="scroll-mt-16 border-y border-garis bg-panel" aria-labelledby="j-harga">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <p className="text-sm font-bold text-utama">Harga</p>
            <h2 id="j-harga" className="mt-1 text-3xl font-extrabold tracking-tight">Bayar bulanan. Berhenti kapan saja.</h2>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {PAKET.map((p) => (
                <div key={p.nama} className={`relative rounded-k p-6 ${p.utama ? "border-2 border-teks bg-panel shadow-[6px_6px_0_#17140F]" : "border border-garis bg-latar"}`}>
                  {p.utama && <span className="absolute -top-3 right-6 rounded-full border-2 border-teks bg-oranye px-3 py-0.5 text-xs font-extrabold">Paling lengkap</span>}
                  <h3 className="font-bold">{p.nama}</h3>
                  <p className="mt-2"><span className="text-4xl font-extrabold tracking-tight">{p.harga}</span><span className="text-sm text-redup">/bulan</span></p>
                  <ul className="mt-5 space-y-2 text-sm">
                    {p.isi.map((x) => <li key={x} className="flex gap-2"><Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-utama" />{x}</li>)}
                  </ul>
                  <Link href={ajakan.href} className={`tombol mt-6 w-full py-2.5 ${p.utama ? "tombol-utama" : ""}`}>{terbuka ? "Daftar" : "Masuk"}</Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-k border-2 border-teks bg-oranye px-6 py-10 shadow-[8px_8px_0_#17140F] sm:px-10">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Siap menjalankan showroom secara otomatis?</h2>
              <p className="mt-2 font-medium">Daftar sekali, tambah mobil pertama, lalu biarkan agen bekerja.</p>
            </div>
            <Link href={ajakan.href} className="tombol border-teks bg-teks px-5 py-3 text-base text-white hover:bg-[#2A251E]">{terbuka ? "Daftarkan showroom" : "Masuk"}<ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-garis">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-xs text-samar">
          <Logo ukuran={20} />
          <span>Lima agen AI untuk showroom mobil bekas.</span>
          <span className="ml-auto">Chat uji coba melalui Telegram.</span>
        </div>
      </footer>
    </div>
  );
}
