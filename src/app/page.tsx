import Image from "next/image";
import Link from "next/link";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { adaAkun } from "@/server/auth";
import { getDb } from "@/server/db";

const MANFAAT = [
  { judul: "Chat dibalas 24 jam", isi: "Dimas menjawab dari data mobil Anda dengan bahasa sopan, tidak memberi potongan harga, dan meneruskan pertanyaan sulit kepada Anda." },
  { judul: "Video iklan dari klip ponsel", isi: "Unggah 4–5 klip. Rara memilih bagian paling terang, membuat video tegak dan mendatar, serta teks untuk OLX, Facebook, dan Instagram." },
  { judul: "Pembeli datang ke showroom", isi: "Fajar menghitung simulasi kredit, Sinta mengingatkan dan mengatur jadwal kunjungan, Lia mengirim laporan setiap malam." },
];

const PAKET = [
  { nama: "Dasar", harga: "Rp 299.000", isi: ["Dimas: balas chat Telegram dan katalog", "Fajar: simulasi kredit", "Katalog publik dengan kode QR", "Kotak masuk pembeli"] },
  { nama: "Lengkap", harga: "Rp 699.000", isi: ["Semua fitur Dasar", "Rara: video iklan tegak dan mendatar", "Sinta: tindak lanjut dan jadwal kunjungan", "Lia: laporan harian ke Telegram pemilik"], utama: true },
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
      <header className="border-b border-garis bg-panel">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Logo />
          <nav className="ml-auto flex items-center gap-2 text-sm font-semibold">
            {showroom && <Link href={`/katalog/${showroom.slug}`} className="hidden px-2 text-redup hover:text-teks sm:inline">Katalog</Link>}
            {terbuka && <Link href="/masuk" className="tombol">Masuk</Link>}
            <Link href={ajakan.href} className="tombol tombol-utama">{ajakan.teks}</Link>
          </nav>
        </div>
      </header>
      <main>
        <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_1.35fr] lg:items-center lg:py-14">
          <div>
            <p className="text-sm font-semibold text-utama">Kantor virtual untuk showroom mobil bekas.</p>
            <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Lima petugas yang menjaga showroom Anda, dari iklan sampai pembeli datang.</h1>
            <p className="mt-4 text-base text-redup">Kemudi membalas chat calon pembeli 24 jam, membuat video iklan dari klip ponsel, menghitung cicilan, dan mencatat jadwal kunjungan ke showroom Anda.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href={ajakan.href} className="tombol tombol-utama px-5 py-2.5 text-base">{terbuka ? "Daftarkan showroom" : "Masuk"}</Link>
              {showroom && <Link href={`/katalog/${showroom.slug}`} className="tombol px-5 py-2.5 text-base">Lihat katalog</Link>}
            </div>
            <p className="mt-3 text-xs text-samar">{terbuka ? "Daftar sekali dengan data showroom Anda, lalu langsung tambahkan mobil." : "Masuk dengan akun pemilik showroom."}</p>
          </div>
          <figure className="kartu overflow-hidden">
            {adaTangkapan ? (
              <Image src="/demo/kantor-virtual.png" alt="Tangkapan layar Kantor Virtual Kemudi: lima meja agen dengan status kerja dan linimasa aktivitas" width={1440} height={900} priority className="h-auto w-full" />
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center bg-netral text-sm text-samar">Tangkapan layar Kantor Virtual</div>
            )}
            <figcaption className="border-t border-garis px-3 py-2 text-xs text-redup">Kantor Virtual: status setiap agen diperbarui otomatis.</figcaption>
          </figure>
        </section>
        <section className="border-y border-garis bg-panel">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:grid-cols-3">
            {MANFAAT.map((m, i) => (
              <div key={m.judul}>
                <p className="text-sm font-bold text-utama">{String(i + 1).padStart(2, "0")}</p>
                <h2 className="mt-1 text-lg font-extrabold">{m.judul}</h2>
                <p className="mt-1.5 text-sm text-redup">{m.isi}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="mx-auto max-w-6xl px-4 py-10" aria-labelledby="j-harga">
          <h2 id="j-harga" className="text-2xl font-extrabold tracking-tight">Harga</h2>
          <p className="mt-1 text-sm text-redup">Bayar bulanan. Berhenti kapan saja.</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {PAKET.map((p) => (
              <div key={p.nama} className={`kartu p-5 ${p.utama ? "border-utama" : ""}`}>
                <h3 className="font-bold">{p.nama}</h3>
                <p className="mt-1"><span className="text-3xl font-extrabold">{p.harga}</span><span className="text-sm text-redup">/bulan</span></p>
                <ul className="mt-4 space-y-1.5 text-sm">{p.isi.map((x) => <li key={x} className="flex gap-2"><span aria-hidden="true" className="mt-2 inline-block size-1.5 shrink-0 bg-utama" />{x}</li>)}</ul>
                <Link href={ajakan.href} className={`tombol mt-5 w-full ${p.utama ? "tombol-utama" : ""}`}>{terbuka ? "Daftar" : "Masuk"}</Link>
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-garis">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-xs text-samar">
          <Logo ukuran={18} />
          <span>Kantor virtual untuk showroom mobil bekas.</span>
          <span className="ml-auto">Chat uji coba melalui Telegram.</span>
        </div>
      </footer>
    </div>
  );
}
