import Image from "next/image";
import Link from "next/link";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { connection } from "next/server";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calculator,
  CalendarCheck,
  CarFront,
  Check,
  Clapperboard,
  Clock,
  MessagesSquare,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";
import { adaAkun } from "@/server/auth";
import { getDb } from "@/server/db";

const AGEN_BERANDA = [
  { nomor: "01", nama: "Rara", peran: "Promosi", Ikon: Clapperboard, warna: "bg-[#F3EFFC] text-[#5B3EB8]", isi: "Merakit video iklan 20–30 detik serta teks iklan OLX, Facebook, dan Instagram dari foto atau klip HP." },
  { nomor: "02", nama: "Dimas", peran: "Layanan Pembeli", Ikon: MessagesSquare, warna: "bg-utama-muda text-utama", isi: "Membalas chat Telegram dan katalog 24 jam, lengkap dengan video dan foto unit yang diminati." },
  { nomor: "03", nama: "Fajar", peran: "Simulasi Kredit", Ikon: Calculator, warna: "bg-emas-muda text-[#995C16]", isi: "Menghitung cicilan 1–5 tahun secara otomatis sesuai uang muka pilihan pembeli." },
  { nomor: "04", nama: "Sinta", peran: "Tindak Lanjut", Ikon: CalendarCheck, warna: "bg-[#E8F6F4] text-[#0E6E64]", isi: "Mengingatkan calon pembeli yang sempat diam dan menjadwalkan kunjungan ke showroom." },
  { nomor: "05", nama: "Lia", peran: "Laporan Harian", Ikon: BarChart3, warna: "bg-[#FBF0F4] text-[#9E2B57]", isi: "Merangkum performa harian dan mengirim laporan beserta saran ke Telegram pemilik." },
];

const LANGKAH = [
  { judul: "Daftarkan showroom", isi: "Isi akun pemilik dan profil showroom satu kali. Selesai dalam satu menit.", Ikon: UserPlus },
  { judul: "Tambah unit mobil", isi: "Masukkan data mobil dan unggah foto atau klip HP. Rara langsung menyusun video iklannya.", Ikon: CarFront },
  { judul: "Pantau di Kantor 3D", isi: "Bagikan katalog dan bot Telegram. Kelima agen bekerja 24 jam dan bisa Anda temui langsung di ruangannya.", Ikon: Building2 },
];

const PAKET = [
  { nama: "Dasar", keterangan: "Untuk showroom yang ingin membalas chat dan kredit lebih cepat.", harga: "Rp 299.000", isi: ["Dimas: balas chat Telegram dan katalog 24 jam", "Fajar: simulasi kredit otomatis", "Katalog publik dengan kode QR", "Kotak masuk calon pembeli terpusat"] },
  { nama: "Lengkap", keterangan: "Otomatisasi penuh dari video iklan hingga laporan harian.", harga: "Rp 699.000", isi: ["Semua fitur paket Dasar", "Rara: video iklan tegak dan mendatar", "Sinta: tindak lanjut dan jadwal kunjungan", "Lia: laporan harian ke Telegram pemilik"], utama: true },
];

const KEUNGGULAN_HERO = [
  { nilai: "24 jam", ket: "Balas chat otomatis", Ikon: Clock },
  { nilai: "20–30 dtk", ket: "Video iklan siap pakai", Ikon: Clapperboard },
  { nilai: "5 ruangan", ket: "Kantor Virtual 3D", Ikon: Building2 },
];

export default async function Beranda() {
  await connection();
  const adaTangkapan = existsSync(join(process.cwd(), "public", "demo", "kantor-virtual.png"));
  const terbuka = !adaAkun();
  const ajakan = terbuka ? { href: "/daftar", teks: "Daftar showroom" } : { href: "/masuk", teks: "Masuk" };
  const showroom = getDb().prepare("SELECT slug FROM showroom ORDER BY id LIMIT 1").get() as { slug: string } | undefined;

  return (
    <div className="min-h-dvh bg-latar text-teks">
      <header className="sticky top-0 z-20 border-b border-garis bg-panel/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/"><Logo ukuran={32} /></Link>
          <nav className="ml-auto flex items-center gap-1 text-sm font-medium">
            <a href="#agen" className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral/70 hover:text-teks md:inline">Tim Agen</a>
            <a href="#cara" className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral/70 hover:text-teks md:inline">Cara Kerja</a>
            <a href="#harga" className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral/70 hover:text-teks md:inline">Harga</a>
            {showroom && <Link href={`/katalog/${showroom.slug}`} className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral/70 hover:text-teks sm:inline">Katalog</Link>}
            {terbuka && <Link href="/masuk" className="rounded-lg px-3 py-2 font-semibold text-teks transition-colors hover:bg-netral/70">Masuk</Link>}
            <Link href={ajakan.href} className="tombol tombol-utama ml-1.5">{terbuka ? "Daftar" : "Masuk"}</Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-garis bg-[radial-gradient(64rem_36rem_at_85%_-10%,rgba(20,83,62,0.08),transparent_60%),radial-gradient(42rem_28rem_at_0%_100%,rgba(201,125,40,0.08),transparent_60%)]">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.02fr_1.18fr] lg:items-center lg:pb-24 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-utama-garis bg-utama-muda/90 px-3.5 py-1.5 text-xs font-semibold text-utama">
              <Sparkles size={13} aria-hidden="true" />
              Platform 5 agen kecerdasan buatan untuk showroom mobil bekas
            </p>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-teks sm:text-5xl lg:text-[3.35rem]">
              {SLOGAN_AWAL}{" "}
              <span className="text-utama">{SLOGAN_SOROT}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-redup sm:text-lg">
              {NAMA_APLIKASI} merakit video iklan dari foto dan klip ponsel, membalas pertanyaan pembeli 24 jam, menghitung simulasi kredit, hingga mengatur jadwal kunjungan di satu kantor virtual 3D.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={ajakan.href} className="tombol tombol-utama px-6 py-3 text-sm sm:text-base">
                {ajakan.teks}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              {showroom && (
                <Link href={`/katalog/${showroom.slug}`} className="tombol px-5 py-3 text-sm sm:text-base">
                  Lihat katalog mobil
                </Link>
              )}
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-5 border-t border-garis pt-6">
              {KEUNGGULAN_HERO.map(({ nilai, ket, Ikon }) => (
                <div key={ket} className="space-y-1">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-samar">
                    <Ikon size={13} aria-hidden="true" className="text-utama" />
                    {ket}
                  </dt>
                  <dd className="text-xl font-extrabold tracking-tight text-teks sm:text-2xl">{nilai}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <figure className="overflow-hidden rounded-2xl border border-garis bg-panel shadow-[0_24px_60px_-18px_rgba(16,36,29,0.18)]">
              <div className="flex items-center justify-between border-b border-garis bg-latar/80 px-4 py-2.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="size-2.5 rounded-full bg-[#D8D3C8]" />
                  <span className="size-2.5 rounded-full bg-[#D8D3C8]" />
                  <span className="size-2.5 rounded-full bg-[#D8D3C8]" />
                </div>
                <span className="text-[11px] font-semibold text-samar">Kantor Virtual 3D · {NAMA_APLIKASI}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-utama-muda px-2.5 py-0.5 text-[11px] font-semibold text-utama">
                  <span className="size-1.5 rounded-full bg-utama" aria-hidden="true" />
                  5 agen aktif
                </span>
              </div>
              {adaTangkapan ? (
                <Image
                  src="/demo/kantor-virtual.png"
                  alt={`Tangkapan layar Kantor Virtual 3D ${NAMA_APLIKASI}: lima ruangan agen dan aula showroom mobil`}
                  width={1440}
                  height={900}
                  priority
                  className="h-auto w-full"
                />
              ) : (
                <div className="flex aspect-[16/10] items-center justify-center bg-netral text-sm text-samar">
                  Tangkapan layar Kantor Virtual 3D
                </div>
              )}
              <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-garis bg-panel px-4 py-2.5 text-xs text-redup">
                <span>Jalan dengan tombol WASD atau klik lantai, dekati ruangan agen untuk menyapa dan memberi perintah.</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <main>
        <section id="agen" className="scroll-mt-16 bg-panel">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-utama">Tim Virtual Anda</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Lima agen spesialis, bekerja serempak untuk showroom Anda.</h2>
              <p className="mt-3 text-base text-redup">Setiap agen memiliki ruang kerja sendiri di Kantor Virtual 3D dan catatan aktivitas yang bisa Anda pantau kapan saja.</p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {AGEN_BERANDA.map(({ nomor, nama, peran, Ikon, warna, isi }) => (
                <article key={nama} className="group flex flex-col rounded-2xl border border-garis bg-latar/60 p-5 transition-all hover:-translate-y-0.5 hover:border-utama-garis hover:bg-panel hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex size-10 items-center justify-center rounded-xl ${warna}`}>
                      <Ikon size={19} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-samar">{nomor}</span>
                  </div>
                  <h3 className="mt-5 text-lg font-extrabold tracking-tight text-teks">{nama}</h3>
                  <p className="text-xs font-semibold text-utama">{peran}</p>
                  <p className="mt-2.5 text-sm leading-relaxed text-redup">{isi}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="cara" className="scroll-mt-16 border-y border-garis bg-latar">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-utama">Cara Kerja</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Siap dipakai dalam tiga langkah sederhana.</h2>
            </div>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {LANGKAH.map(({ judul, isi, Ikon }, i) => (
                <li key={judul} className="kartu relative flex flex-col p-6">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-9 items-center justify-center rounded-full bg-utama-muda font-mono text-sm font-bold text-utama">
                      0{i + 1}
                    </span>
                    <span className="inline-flex size-9 items-center justify-center rounded-xl bg-latar text-redup">
                      <Ikon size={18} aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-extrabold tracking-tight text-teks">{judul}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-redup">{isi}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="harga" className="scroll-mt-16 bg-panel" aria-labelledby="j-harga">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-utama">Paket Langganan</p>
              <h2 id="j-harga" className="mt-2 text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Biaya bulanan transparan. Berhenti kapan saja.</h2>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {PAKET.map((p) => (
                <div
                  key={p.nama}
                  className={`relative flex flex-col rounded-2xl p-7 ${
                    p.utama
                      ? "border-2 border-utama bg-panel shadow-[0_18px_40px_-20px_rgba(20,83,62,0.28)]"
                      : "border border-garis bg-latar/60"
                  }`}
                >
                  {p.utama && (
                    <span className="absolute right-6 top-6 rounded-full bg-utama-muda px-3 py-1 text-xs font-bold text-utama">
                      Paling lengkap
                    </span>
                  )}
                  <h3 className="text-lg font-extrabold text-teks">{p.nama}</h3>
                  <p className="mt-1 text-sm text-redup">{p.keterangan}</p>
                  <p className="mt-5 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold tracking-tight text-teks">{p.harga}</span>
                    <span className="text-sm text-samar">/bulan</span>
                  </p>
                  <ul className="mt-6 space-y-2.5 border-t border-garis pt-6 text-sm text-redup">
                    {p.isi.map((x) => (
                      <li key={x} className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-utama-muda text-utama">
                          <Check size={11} strokeWidth={3} aria-hidden="true" />
                        </span>
                        <span>{x}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href={ajakan.href} className={`tombol mt-8 w-full py-2.5 ${p.utama ? "tombol-utama" : ""}`}>
                    {terbuka ? "Mulai daftar" : "Masuk ke dasbor"}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-[#103528] px-7 py-12 text-white shadow-[0_24px_50px_-20px_rgba(16,53,40,0.45)] sm:px-12">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-[#E29B3B]/15 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-8">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#F2C374]">Siap mulai hari ini</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Jalankan operasional showroom Anda lebih rapi dan otomatis.</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-white/80 sm:text-base">Daftar sekali, masukkan unit pertama, lalu pantau lima agen bekerja dari Kantor Virtual 3D.</p>
              </div>
              <Link href={ajakan.href} className="inline-flex items-center gap-2 rounded-xl bg-[#E8A449] px-6 py-3.5 text-sm font-bold text-[#10241D] shadow-md transition-colors hover:bg-[#F2B560] sm:text-base">
                {ajakan.teks}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-garis bg-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-xs text-samar sm:px-6">
          <Logo ukuran={22} />
          <span>Lima agen kecerdasan buatan untuk showroom mobil bekas.</span>
          <span className="ml-auto">Integrasi percakapan otomatis melalui Telegram dan katalog web.</span>
        </div>
      </footer>
    </div>
  );
}
