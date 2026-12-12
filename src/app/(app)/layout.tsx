import Link from "next/link";
import { connection } from "next/server";
import { LogOut } from "lucide-react";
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
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-garis bg-panel lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-5 lg:p-4">
        <Link href="/kantor" className="px-1.5 pt-1"><Logo ukuran={30} /></Link>
        <div className="rounded-xl border border-garis bg-latar/80 px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-samar">Showroom aktif</p>
          <p className="mt-0.5 truncate text-sm font-bold text-teks">{showroom.nama}</p>
          <p className="truncate text-xs text-redup">{showroom.kota} · {pengguna.nama}</p>
        </div>
        <NavSamping perluPemilik={perluPemilik} />
        <div className="mt-auto space-y-2.5 border-t border-garis px-2 pt-4 text-xs">
          <Link href={`/katalog/${showroom.slug}`} className="flex items-center justify-between rounded-lg bg-utama-muda/70 px-3 py-2 font-semibold text-utama transition-colors hover:bg-utama-muda" target="_blank">
            <span>Buka katalog publik</span>
            <span aria-hidden="true">↗</span>
          </Link>
          <form action={aksiKeluar}>
            <button className="inline-flex w-full items-center gap-2 rounded-lg px-3 py-1.5 font-semibold text-redup transition-colors hover:bg-netral hover:text-teks"><LogOut size={14} aria-hidden="true" />Keluar</button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-garis bg-panel/90 px-4 py-2.5 backdrop-blur lg:px-6">
          <Link href="/kantor" className="lg:hidden"><Logo ukuran={24} /></Link>
          <BilahPerintah slugShowroom={showroom.slug} />
          <div className="ml-auto flex flex-wrap items-center gap-2 text-xs font-medium">
            <Link href="/pengaturan" className="inline-flex items-center gap-1.5 rounded-full border border-garis bg-latar px-3 py-1 text-redup transition-colors hover:border-garis-kuat hover:text-teks">
              <Titik warna={tg.tersambung ? "hijau" : "abu"} />
              <span>{tg.tersambung ? `Telegram (@${tg.username})` : "Telegram belum tersambung"}</span>
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-garis bg-latar px-3 py-1 text-redup" title="Pekerja latar menjalankan agen, antrean, dan Telegram">
              <Titik warna={hidup ? "hijau" : "aksen"} />
              <span>{hidup ? "Agen aktif" : "Pekerja latar mati"}</span>
            </span>
            <form action={aksiKeluar} className="lg:hidden">
              <button className="rounded-lg px-2 py-1 font-semibold text-redup hover:bg-netral">Keluar</button>
            </form>
          </div>
        </header>
        {!hidup && (
          <div role="alert" className="border-b border-aksen-garis bg-aksen-muda px-4 py-2.5 text-sm text-aksen lg:px-6">
            Pekerja latar tidak berjalan, sehingga agen belum memproses antrean. Jalankan <code className="font-mono font-semibold">npm run demo</code> (web dan pekerja sekaligus).
          </div>
        )}
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-7">{children}</main>
      </div>
      <NavBawah />
    </div>
  );
}
