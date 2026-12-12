import Link from "next/link";
import { connection } from "next/server";
import { Building2, ExternalLink, LogOut, Store } from "lucide-react";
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
  const sid = pengguna.showroom_id;
  const showroom = ambilShowroom(sid);
  const tg = statusTelegram(sid);
  const hidup = workerHidup();
  const { perluPemilik } = angkaDasbor(sid);
  const inisialPemilik = pengguna.nama.trim().slice(0, 1).toUpperCase() || "P";

  return (
    <div className="min-h-dvh bg-latar lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-garis bg-panel lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:px-3 lg:py-4">
        <div className="flex h-10 items-center px-3">
          <Link href="/kantor"><Logo ukuran={28} /></Link>
        </div>

        <div className="mt-6">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-samar">Menu</p>
          <NavSamping perluPemilik={perluPemilik} peran={pengguna.peran} />
        </div>

        <div className="mt-auto space-y-1">
          <div className="rounded-xl border border-garis bg-latar p-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-garis bg-panel text-utama">
                <Store size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-teks">{showroom.nama}</p>
                <p className="truncate text-xs text-samar">{showroom.kota}</p>
              </div>
            </div>
            <Link href={`/katalog/${showroom.slug}`} target="_blank" className="tombol mt-3 w-full py-1.5 text-xs">
              Buka katalog publik
              <ExternalLink size={13} aria-hidden="true" />
            </Link>
          </div>

          <form action={aksiKeluar}>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-redup transition-colors hover:bg-latar hover:text-teks">
              <LogOut size={18} strokeWidth={1.8} aria-hidden="true" className="text-samar" />
              Keluar
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-garis bg-panel/85 px-4 backdrop-blur-md lg:px-8">
          <Link href="/kantor" className="lg:hidden" aria-label="Kantor Virtual"><Logo ukuran={28} teks={false} /></Link>
          <BilahPerintah slugShowroom={showroom.slug} />
          <div className="ml-auto flex items-center gap-2 text-xs font-medium">
            <Link
              href="/pengaturan"
              className="inline-flex items-center gap-1.5 rounded-full border border-garis bg-panel px-3 py-1.5 text-redup transition-colors hover:border-garis-kuat hover:text-teks"
            >
              <Titik warna={tg.tersambung ? "hijau" : "abu"} />
              <span className="hidden xl:inline">{tg.tersambung ? `Telegram (@${tg.username})` : "Telegram belum tersambung"}</span>
              <span className="xl:hidden">{tg.tersambung ? "Telegram" : "Telegram off"}</span>
            </Link>
            <span
              className="hidden items-center gap-1.5 rounded-full border border-garis bg-panel px-3 py-1.5 text-redup lg:inline-flex"
              title="Pekerja latar menjalankan agen, antrean, dan Telegram"
            >
              <Titik warna={hidup ? "hijau" : "aksen"} />
              <span>{hidup ? "Agen aktif" : "Pekerja mati"}</span>
            </span>
            <Link href="/kantor" className="tombol tombol-utama hidden px-3 py-1.5 text-xs md:inline-flex">
              <Building2 size={14} aria-hidden="true" />
              Kantor Virtual
            </Link>
            <Link
              href="/pengaturan"
              title={`${pengguna.nama} · ${showroom.nama}`}
              className="hidden size-8 items-center justify-center rounded-full border border-utama-garis bg-utama-muda text-xs font-bold text-utama sm:inline-flex"
            >
              {inisialPemilik}
            </Link>
            <form action={aksiKeluar} className="lg:hidden">
              <button className="rounded-lg px-2 py-1.5 font-semibold text-redup hover:bg-netral">Keluar</button>
            </form>
          </div>
        </header>

        {!hidup && (
          <div role="alert" className="border-b border-aksen-garis bg-aksen-muda px-4 py-2.5 text-sm text-aksen lg:px-8">
            Pekerja latar tidak berjalan, sehingga agen belum memproses antrean. Jalankan <code className="font-mono font-semibold">npm run demo</code> (web dan pekerja sekaligus).
          </div>
        )}

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
      <NavBawah peran={pengguna.peran} />
    </div>
  );
}