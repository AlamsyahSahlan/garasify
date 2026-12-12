import Link from "next/link";
import { connection } from "next/server";
import { ExternalLink, LogOut, Sparkles } from "lucide-react";
import { aksiKeluar } from "@/app/aksi";
import { BilahPerintah } from "@/components/bilah-perintah";
import { Logo } from "@/components/logo";
import { NavBawah, NavSamping } from "@/components/nav";
import { Titik } from "@/components/ui";
import { angkaDasbor, statusTelegram, workerHidup } from "@/server/kueri";
import { ambilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export default async function LayoutAplikasi({ children }: { children: React.ReactNode }) {
  await connection();
  const pengguna = await wajibMasuk();
  const showroom = ambilShowroom();
  const tg = statusTelegram();
  const hidup = workerHidup();
  const { perluPemilik } = angkaDasbor();
  const inisialPemilik = pengguna.nama.trim().slice(0, 1).toUpperCase() || "P";

  return (
    <div className="min-h-dvh bg-latar lg:grid lg:grid-cols-[256px_1fr]">
      {/* Menu samping obsidian gelap elegan — kontras mewah terhadap kanvas terang. */}
      <aside className="hidden bg-gelap text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:px-4 lg:py-5">
        <div className="flex items-center justify-between px-2 pt-0.5">
          <Link href="/kantor"><Logo ukuran={32} gelap /></Link>
        </div>

        <NavSamping perluPemilik={perluPemilik} />

        {/* Kartu katalog putih kontras di dasar menu samping. */}
        <div className="mt-auto space-y-3">
          <div className="rounded-2xl bg-white p-4 text-teks shadow-[0_14px_30px_-14px_rgba(0,0,0,0.65)]">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-xl bg-emas-muda text-[#9E6514]">
                <Sparkles size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-teks">{showroom.nama}</p>
                <p className="truncate text-[11px] text-samar">{showroom.kota} · 5 agen aktif</p>
              </div>
            </div>
            <Link
              href={`/katalog/${showroom.slug}`}
              target="_blank"
              className="tombol tombol-emas mt-3.5 w-full py-2 text-xs"
            >
              Buka Katalog Publik
              <ExternalLink size={13} aria-hidden="true" />
            </Link>
          </div>

          <form action={aksiKeluar} className="px-1">
            <button className="inline-flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#9BA29E] transition-colors hover:bg-white/[0.06] hover:text-white">
              <LogOut size={14} aria-hidden="true" />
              Keluar dari akun
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-garis/80 bg-latar/90 px-4 py-3 backdrop-blur-md lg:px-7">
          <Link href="/kantor" className="lg:hidden"><Logo ukuran={24} /></Link>
          <BilahPerintah slugShowroom={showroom.slug} />
          <div className="ml-auto flex flex-wrap items-center gap-2 text-xs font-medium">
            <Link
              href="/pengaturan"
              className="inline-flex items-center gap-1.5 rounded-full border border-garis bg-panel px-3 py-1.5 text-redup shadow-2xs transition-colors hover:border-garis-kuat hover:text-teks"
            >
              <Titik warna={tg.tersambung ? "hijau" : "abu"} />
              <span className="hidden sm:inline">{tg.tersambung ? `Telegram (@${tg.username})` : "Telegram belum tersambung"}</span>
              <span className="sm:hidden">{tg.tersambung ? "Telegram" : "Off"}</span>
            </Link>
            <span
              className="hidden items-center gap-1.5 rounded-full border border-garis bg-panel px-3 py-1.5 text-redup shadow-2xs md:inline-flex"
              title="Pekerja latar menjalankan agen, antrean, dan Telegram"
            >
              <Titik warna={hidup ? "hijau" : "aksen"} />
              <span>{hidup ? "Agen aktif" : "Pekerja mati"}</span>
            </span>
            <Link
              href="/pengaturan"
              title={`${pengguna.nama} · ${showroom.nama}`}
              className="hidden size-8 items-center justify-center rounded-full bg-gelap text-xs font-extrabold text-[#EAB44D] ring-2 ring-panel shadow-xs sm:inline-flex"
            >
              {inisialPemilik}
            </Link>
            <form action={aksiKeluar} className="lg:hidden">
              <button className="rounded-lg px-2 py-1 font-semibold text-redup hover:bg-netral">Keluar</button>
            </form>
          </div>
        </header>

        {!hidup && (
          <div role="alert" className="border-b border-aksen-garis bg-aksen-muda px-4 py-2.5 text-sm text-aksen lg:px-7">
            Pekerja latar tidak berjalan, sehingga agen belum memproses antrean. Jalankan <code className="font-mono font-semibold">npm run demo</code> (web dan pekerja sekaligus).
          </div>
        )}

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 lg:px-7">{children}</main>
      </div>
      <NavBawah />
    </div>
  );
}
