import Link from "next/link";
import { connection } from "next/server";
import { Building2, ExternalLink, LogOut, Store } from "lucide-react";
import { aksiKeluar } from "@/app/aksi";
import { BannerChatBaru } from "@/components/banner-chat-baru";
import { BilahPerintah } from "@/components/bilah-perintah";
import { Logo, OrnamenMobil } from "@/components/logo";
import { NavBawah, NavSamping } from "@/components/nav";
import { TombolBagikanKatalog } from "@/components/tombol-bagikan";
import { Titik } from "@/components/ui";
import { angkaDasbor, daftarLead, jumlahChatBelumDibaca, statusTelegram, workerHidup } from "@/server/kueri";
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
  const chatBaru = jumlahChatBelumDibaca(sid);
  const leadBaru = chatBaru === 1 ? daftarLead(sid, { status: "belum_dibaca" })[0]?.id : undefined;
  const inisialPemilik = pengguna.nama.trim().slice(0, 1).toUpperCase() || "P";

  return (
    <div className="latar-aplikasi min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="latar-gelap hidden overflow-hidden border-r border-black/40 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:px-3 lg:py-4">
        <OrnamenMobil className="pointer-events-none absolute -left-24 bottom-28 -z-10 w-[26rem] max-w-none" opasitas={0.08} />
        <div className="flex h-10 items-center px-3">
          <Link href="/dasbor"><Logo ukuran={30} gelap /></Link>
        </div>
        <div className="garis-emas mx-3 mt-5" />

        <div className="mt-5">
          <p className="px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/35">Menu</p>
          <NavSamping perluPemilik={perluPemilik} chatBaru={chatBaru} peran={pengguna.peran} />
        </div>

        <div className="mt-auto space-y-1">
          <div className="kaca-gelap p-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-emas/30 bg-emas/10 text-emas-terang">
                <Store size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{showroom.nama}</p>
                <p className="truncate text-xs text-white/45">{showroom.kota}</p>
              </div>
            </div>
            <Link href={`/katalog/${showroom.slug}`} target="_blank" className="tombol tombol-emas mt-3 w-full py-1.5 text-xs">
              Lihat katalog Anda
              <ExternalLink size={13} aria-hidden="true" />
            </Link>
            <p className="mt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/35">Bagikan ke pembeli</p>
            <div className="mt-1.5 flex gap-1.5">
              <TombolBagikanKatalog slug={showroom.slug} namaShowroom={showroom.nama} gelap ringkas />
            </div>
          </div>

          <form action={aksiKeluar}>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white">
              <LogOut size={18} strokeWidth={1.8} aria-hidden="true" className="text-white/35" />
              Keluar
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-garis/70 bg-[#F8F6F1]/80 px-4 backdrop-blur-xl lg:px-8">
          <Link href="/dasbor" className="lg:hidden" aria-label="Dasbor"><Logo ukuran={28} teks={false} /></Link>
          <BilahPerintah slugShowroom={showroom.slug} />
          <div className="ml-auto flex items-center gap-2 text-xs font-medium">
            <Link
              href="/pengaturan"
              className="inline-flex items-center gap-1.5 rounded-full border border-garis bg-panel px-3 py-1.5 text-redup transition-colors hover:border-garis-kuat hover:text-teks"
            >
              <Titik warna={tg.tersambung ? "hijau" : "abu"} />
              <span className="hidden xl:inline">{tg.tersambung ? `Telegram (@${tg.username})` : "Telegram belum disambungkan"}</span>
              <span className="xl:hidden">{tg.tersambung ? "Telegram" : "Telegram belum"}</span>
            </Link>
            <span
              className="hidden items-center gap-1.5 rounded-full border border-garis bg-panel px-3 py-1.5 text-redup lg:inline-flex"
              title={hidup ? "Kelima agen siap bekerja dan membalas chat" : "Agen sedang berhenti, chat belum dibalas"}
            >
              <Titik warna={hidup ? "hijau" : "aksen"} />
              <span>{hidup ? "5 agen siap" : "Agen berhenti"}</span>
            </span>
            <Link href="/kantor" className="tombol tombol-utama hidden px-3 py-1.5 text-xs md:inline-flex">
              <Building2 size={14} aria-hidden="true" />
              Kantor Virtual
            </Link>
            <Link
              href="/pengaturan"
              title={`${pengguna.nama} · ${showroom.nama}`}
              className="hidden size-8 items-center justify-center rounded-full bg-[linear-gradient(145deg,#2A2C31,#111215)] text-xs font-bold text-emas-terang ring-2 ring-emas/40 sm:inline-flex"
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
            Agen sedang berhenti, jadi chat pembeli dan video iklan belum diproses. Hubungi admin Garasify.
            {process.env.NODE_ENV !== "production" && <> (Untuk pengembang: jalankan <code className="font-mono font-semibold">npm run demo</code>.)</>}
          </div>
        )}
        <BannerChatBaru jumlah={chatBaru} leadId={leadBaru} />

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
      <NavBawah peran={pengguna.peran} chatBaru={chatBaru + perluPemilik} />
    </div>
  );
}