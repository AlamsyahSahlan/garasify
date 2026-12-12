import Link from "next/link";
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
  Search,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { PratinjauBeranda } from "@/components/pratinjau-beranda";
import { NAMA_APLIKASI, SLOGAN_AWAL, SLOGAN_SOROT } from "@/lib/merek";
import { adaAkun } from "@/server/auth";
import { getDb } from "@/server/db";

const LANGKAH = [
  { judul: "Daftarkan showroom", isi: "Isi akun pemilik dan profil showroom satu kali. Langsung siap dipakai tanpa pengaturan rumit.", Ikon: UserPlus },
  { judul: "Tambah unit mobil", isi: "Masukkan data mobil dan unggah foto atau klip HP. Rara langsung merakit video tegak, mendatar, dan teks iklannya.", Ikon: CarFront },
  { judul: "Kendalikan dari Dasbor & Kantor 3D", isi: "Bagikan katalog dan bot Telegram. Pantau nilai stok, tren chat, kalkulator cepat, dan lima agen yang bekerja 24 jam.", Ikon: Building2 },
];

const PAKET = [
  {
    nama: "Dasar",
    keterangan: "Untuk showroom yang ingin membalas chat pembeli dan menghitung cicilan lebih cepat.",
    harga: "Rp 299.000",
    isi: [
      "Dimas: balas chat Telegram dan katalog 24 jam",
      "Fajar: simulasi kredit otomatis tenor 1–5 tahun",
      "Katalog publik showroom lengkap dengan kode QR",
      "Dasbor eksekutif dan pencarian cepat Ctrl+K",
    ],
  },
  {
    nama: "Lengkap",
    keterangan: "Otomatisasi menyeluruh dari video iklan hingga laporan harian ke Telegram pemilik.",
    harga: "Rp 699.000",
    isi: [
      "Semua fitur paket Dasar",
      "Rara: video iklan tegak (9:16), mendatar (16:9), dan 4 teks iklan",
      "Sinta: pengingat pembeli diam dan penjadwalan kunjungan",
      "Lia: laporan harian otomatis dan saran tindakan ke Telegram pemilik",
    ],
    utama: true,
  },
];

const KEUNGGULAN_HERO = [
  { nilai: "24 jam", ket: "Balas chat otomatis", Ikon: Clock },
  { nilai: "20–30 dtk", ket: "Video iklan siap pakai", Ikon: Clapperboard },
  { nilai: "5 ruangan", ket: "Kantor Virtual 3D", Ikon: Building2 },
];

export default async function Beranda() {
  await connection();
  const terbuka = !adaAkun();
  const ajakan = terbuka ? { href: "/daftar", teks: "Daftar showroom" } : { href: "/masuk", teks: "Masuk" };
  const showroom = getDb().prepare("SELECT slug FROM showroom ORDER BY id LIMIT 1").get() as { slug: string } | undefined;

  return (
    <div className="min-h-dvh bg-latar text-teks">
      <header className="sticky top-0 z-20 border-b border-garis/80 bg-panel/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/"><Logo ukuran={32} /></Link>
          <nav className="ml-auto flex items-center gap-1 text-sm font-medium">
            <a href="#agen" className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral hover:text-teks md:inline">Tim Agen</a>
            <a href="#cara" className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral hover:text-teks md:inline">Cara Kerja</a>
            <a href="#harga" className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral hover:text-teks md:inline">Harga</a>
            {showroom && <Link href={`/katalog/${showroom.slug}`} className="hidden rounded-lg px-3 py-2 text-redup transition-colors hover:bg-netral hover:text-teks sm:inline">Katalog</Link>}
            {terbuka && <Link href="/masuk" className="rounded-lg px-3 py-2 font-semibold text-teks transition-colors hover:bg-netral">Masuk</Link>}
            <Link href={ajakan.href} className="tombol tombol-utama ml-1.5">{terbuka ? "Daftar" : "Masuk"}</Link>
          </nav>
        </div>
      </header>

      {/* Hero Mewah dengan Panggung Foto Studio Mobil + Kartu AI Melayang */}
      <section className="relative overflow-hidden border-b border-garis bg-[radial-gradient(64rem_38rem_at_88%_-8%,rgba(217,155,56,0.12),transparent_60%),radial-gradient(46rem_30rem_at_0%_100%,rgba(20,83,62,0.08),transparent_60%)]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[0.94fr_1.22fr] lg:items-center lg:pb-24 lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-emas-garis bg-emas-muda/90 px-3.5 py-1.5 text-xs font-bold text-[#8E5A10]">
              <Sparkles size={13} aria-hidden="true" />
              Platform 5 agen kecerdasan buatan untuk showroom mobil bekas
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] text-teks sm:text-5xl lg:text-[3.3rem]">
              {SLOGAN_AWAL}{" "}
              <span className="bg-[linear-gradient(110deg,#14533E_0%,#C68221_100%)] bg-clip-text text-transparent">{SLOGAN_SOROT}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-redup">
              {NAMA_APLIKASI} merakit video iklan dari foto dan klip ponsel, membalas pertanyaan pembeli 24 jam, menghitung simulasi kredit, dan menampilkan seluruh aktivitas di Dasbor Eksekutif serta Kantor Virtual 3D.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={ajakan.href} className="tombol tombol-utama px-6 py-3 text-sm sm:text-base">
                {ajakan.teks}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              {showroom ? (
                <Link href={`/katalog/${showroom.slug}`} className="tombol px-5 py-3 text-sm sm:text-base">
                  Lihat katalog mobil
                </Link>
              ) : (
                <a href="#agen" className="tombol px-5 py-3 text-sm sm:text-base">
                  Kenali 5 agen
                </a>
              )}
            </div>
            <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-garis pt-6">
              {KEUNGGULAN_HERO.map(({ nilai, ket, Ikon }) => (
                <div key={ket} className="space-y-1">
                  <dt className="flex items-center gap-1.5 text-[11px] font-medium text-samar">
                    <Ikon size={13} aria-hidden="true" className="text-[#9E6514]" />
                    {ket}
                  </dt>
                  <dd className="text-xl font-extrabold tracking-tight text-teks sm:text-2xl">{nilai}</dd>
                </div>
              ))}
            </dl>
          </div>

          <PratinjauBeranda />
        </div>
      </section>

      <main>
        {/* Bagian 5 Agen dalam Susunan Bento Grid Kontras Gelap & Terang */}
        <section id="agen" className="scroll-mt-16 bg-panel">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#9E6514]">Tim Virtual Anda</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Lima agen spesialis dalam satu kendali mewah.</h2>
                <p className="mt-2.5 text-base text-redup">Setiap agen bekerja otomatis dari ruangannya di Kantor Virtual 3D, terhubung ke Dasbor Eksekutif dan Telegram showroom Anda.</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-garis bg-latar px-3.5 py-1.5 text-xs font-semibold text-redup">
                <Search size={13} className="text-[#9E6514]" aria-hidden="true" />
                Dilengkapi Pencarian Cepat Ctrl+K
              </span>
            </div>

            <div className="mt-10 grid gap-4 lg:grid-cols-12">
              {/* Rara — Kartu Obsidian Gelap Utama (7 kolom) */}
              <article className="kartu-gelap relative flex flex-col justify-between overflow-hidden p-6 lg:col-span-7">
                <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-[#E5A93C]/12 blur-3xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#E5A93C]/18 text-[#F0B954]">
                      <Clapperboard size={19} aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-xl font-extrabold text-white">Rara · Promosi &amp; Video Iklan</h3>
                    <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-[#A6ADA9]">
                      Mengubah 4–5 klip atau foto ponsel menjadi video iklan 20–30 detik (tegak 9:16 dan mendatar 16:9) sekaligus 4 teks iklan siap tempel.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#7A827E]">01</span>
                </div>
                <div className="relative mt-6 grid grid-cols-3 gap-2.5">
                  {[
                    { judul: "Tegak 9:16", ket: "Reels & TikTok", warna: "bg-[#E5A93C] text-[#111312]" },
                    { judul: "Mendatar 16:9", ket: "YouTube & FB", warna: "bg-white/[0.06] text-white border border-white/10" },
                    { judul: "4 Teks Iklan", ket: "OLX, IG, FB, TG", warna: "bg-white/[0.06] text-white border border-white/10" },
                  ].map((item) => (
                    <div key={item.judul} className={`rounded-xl p-3 ${item.warna}`}>
                      <p className="text-xs font-extrabold">{item.judul}</p>
                      <p className="mt-0.5 text-[11px] opacity-80">{item.ket}</p>
                    </div>
                  ))}
                </div>
              </article>

              {/* Dimas — Bento Chat (5 kolom) */}
              <article className="kartu flex flex-col justify-between p-6 transition-all hover:border-garis-kuat lg:col-span-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-utama-muda text-utama">
                      <MessagesSquare size={19} aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-xl font-extrabold text-teks">Dimas · Layanan Pembeli 24 Jam</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-redup">
                      Membalas chat Telegram dan katalog secara formal berdasarkan stok asli, termasuk mengirim foto/video bagian mobil yang diminta.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-samar">02</span>
                </div>
                <div className="mt-5 space-y-2 rounded-xl border border-garis bg-latar/70 p-3 text-xs">
                  <p className="rounded-lg bg-panel px-2.5 py-1.5 text-redup"><strong className="text-teks">Pembeli:</strong> Xpander 2022 masih ada?</p>
                  <p className="rounded-lg bg-gelap px-2.5 py-1.5 text-white"><strong className="text-[#E5A93C]">Dimas:</strong> Masih tersedia, Bapak/Ibu. Berikut video unitnya.</p>
                </div>
              </article>

              {/* Fajar — Bento Kredit (4 kolom) */}
              <article className="kartu flex flex-col justify-between p-6 transition-all hover:border-garis-kuat lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emas-muda text-[#9E6514]">
                      <Calculator size={19} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-bold text-samar">03</span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-teks">Fajar · Simulasi Kredit</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-redup">
                    Menghitung cicilan bunga flat 1–5 tahun secara otomatis di chat pembeli maupun di kalkulator cepat Dasbor.
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between rounded-xl border border-garis bg-latar/70 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-redup">Uang muka 20%</span>
                  <span className="font-extrabold text-teks">Mulai Rp 3,1 jt/bln</span>
                </div>
              </article>

              {/* Sinta — Bento Jadwal (4 kolom) */}
              <article className="kartu flex flex-col justify-between p-6 transition-all hover:border-garis-kuat lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#E8F6F4] text-[#0E6E64]">
                      <CalendarCheck size={19} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-bold text-samar">04</span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-teks">Sinta · Tindak Lanjut</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-redup">
                    Menyapa kembali calon pembeli yang sempat diam dan mengunci jadwal kunjungan lengkap dengan pengingat H-1.
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between rounded-xl border border-garis bg-latar/70 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-teks">Besok · 10.00 WITA</span>
                  <span className="rounded-full bg-emas-muda px-2 py-0.5 text-[10px] font-bold text-[#9E6514]">Terjadwal</span>
                </div>
              </article>

              {/* Lia — Bento Laporan (4 kolom) */}
              <article className="kartu flex flex-col justify-between p-6 transition-all hover:border-garis-kuat lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#FBF0F4] text-[#9E2B57]">
                      <BarChart3 size={19} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-bold text-samar">05</span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-teks">Lia · Laporan &amp; Saran</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-redup">
                    Merangkum angka harian, mobil terlaris, dan saran tindakan setiap pukul 20.00 WITA langsung ke Telegram pemilik.
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between rounded-xl border border-garis bg-latar/70 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-redup">Laporan 20.00 WITA</span>
                  <span className="font-bold text-utama">Terkirim otomatis</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="cara" className="scroll-mt-16 border-y border-garis bg-latar">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#9E6514]">Cara Kerja</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Siap dipakai dalam tiga langkah sederhana.</h2>
            </div>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {LANGKAH.map(({ judul, isi, Ikon }, i) => (
                <li key={judul} className="kartu relative flex flex-col p-6 transition-all hover:-translate-y-0.5 hover:border-garis-kuat hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-9 items-center justify-center rounded-full bg-gelap font-mono text-sm font-bold text-[#E5A93C]">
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
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#9E6514]">Paket Langganan</p>
              <h2 id="j-harga" className="mt-2 text-3xl font-extrabold tracking-tight text-teks sm:text-4xl">Biaya bulanan transparan. Berhenti kapan saja.</h2>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {PAKET.map((p) => (
                <div
                  key={p.nama}
                  className={`relative flex flex-col rounded-3xl p-7 transition-all ${
                    p.utama
                      ? "kartu-gelap"
                      : "kartu bg-latar/60"
                  }`}
                >
                  {p.utama && (
                    <span className="absolute right-6 top-6 rounded-full bg-[#E5A93C] px-3 py-1 text-xs font-bold text-[#111312]">
                      Paling lengkap
                    </span>
                  )}
                  <h3 className={`text-lg font-extrabold ${p.utama ? "text-white" : "text-teks"}`}>{p.nama}</h3>
                  <p className={`mt-1 text-sm ${p.utama ? "text-[#9BA29E]" : "text-redup"}`}>{p.keterangan}</p>
                  <p className="mt-5 flex items-baseline gap-1">
                    <span className={`text-4xl font-extrabold tracking-tight ${p.utama ? "text-white" : "text-teks"}`}>{p.harga}</span>
                    <span className={`text-sm ${p.utama ? "text-[#9BA29E]" : "text-samar"}`}>/bulan</span>
                  </p>
                  <ul className={`mt-6 space-y-2.5 border-t pt-6 text-sm ${p.utama ? "border-white/10 text-white/85" : "border-garis text-redup"}`}>
                    {p.isi.map((x) => (
                      <li key={x} className="flex items-start gap-2.5">
                        <span className={`mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full ${p.utama ? "bg-[#E5A93C]/20 text-[#E5A93C]" : "bg-utama-muda text-utama"}`}>
                          <Check size={11} strokeWidth={3} aria-hidden="true" />
                        </span>
                        <span>{x}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href={ajakan.href} className={`tombol mt-8 w-full py-2.5 ${p.utama ? "tombol-emas" : ""}`}>
                    {terbuka ? "Mulai daftar" : "Masuk ke dasbor"}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="kartu-gelap relative overflow-hidden rounded-3xl px-7 py-12 sm:px-12">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-[#E5A93C]/18 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-8">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E5A93C]">Siap mulai hari ini</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Jalankan operasional showroom Anda lebih rapi dan otomatis.</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#A6ADA9] sm:text-base">Daftar sekali, masukkan unit pertama, lalu pantau Dasbor Eksekutif dan lima agen di Kantor Virtual 3D.</p>
              </div>
              <Link href={ajakan.href} className="tombol tombol-emas px-6 py-3.5 text-sm sm:text-base">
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
