import Link from "next/link";
import { connection } from "next/server";
import { LogOut } from "lucide-react";
import { aksiKeluar } from "@/app/aksi";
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
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden bg-gelap text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:p-4">
        <Link href="/kantor" className="px-1.5 pt-1"><Logo gelap /></Link>
        <div className="rounded-k border border-white/10 bg-white/5 px-3 py-2.5">
          <p className="truncate text-sm font-bold">{showroom.nama}</p>
          <p className="truncate text-xs text-slate-400">{showroom.kota} · {pengguna.nama}</p>
        </div>
        <NavSamping perluPemilik={perluPemilik} />
        <div className="mt-auto space-y-2 px-2.5 text-xs">
          <Link href={`/katalog/${showroom.slug}`} className="block font-semibold text-[#A9B8FF] hover:text-white" target="_blank">Buka katalog publik ↗</Link>
          <form action={aksiKeluar}>
            <button className="inline-flex items-center gap-1.5 font-semibold text-slate-400 hover:text-white"><LogOut size={14} aria-hidden="true" />Keluar</button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-garis bg-latar/85 px-4 py-2.5 backdrop-blur lg:px-6">
          <Link href="/kantor" className="lg:hidden"><Logo ukuran={22} /></Link>
          <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
            <Link href="/pengaturan" className="inline-flex items-center gap-1.5">
              <Titik warna={tg.tersambung ? "hijau" : "abu"} />
              {tg.tersambung ? `Telegram tersambung (@${tg.username})` : "Telegram belum tersambung"}
            </Link>
            <span className="inline-flex items-center gap-1.5" title="Pekerja latar menjalankan agen, antrean, dan Telegram">
              <Titik warna={hidup ? "hijau" : "aksen"} />
              {hidup ? "Agen aktif" : "Pekerja latar mati"}
            </span>
            <form action={aksiKeluar} className="lg:hidden">
              <button className="text-redup">Keluar</button>
            </form>
          </div>
        </header>
        {!hidup && (
          <div role="alert" className="border-b border-garis bg-aksen-muda px-4 py-2 text-sm text-aksen lg:px-6">
            Pekerja latar tidak berjalan, sehingga agen belum memproses antrean. Jalankan <code className="font-mono">npm run demo</code> (web dan pekerja sekaligus).
          </div>
        )}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 lg:px-6">{children}</main>
      </div>
      <NavBawah />
    </div>
  );
}
