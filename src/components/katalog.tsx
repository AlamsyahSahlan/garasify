import Link from "next/link";
import { Send } from "lucide-react";
import { Logo, OrnamenMobil } from "@/components/logo";
import type { Showroom } from "@/lib/types";

/** Kepala katalog publik. Pembeli bertanya lewat chat Dimas di halaman ini, atau lewat bot Telegram bila showroom menyambungkannya. */
export function KepalaKatalog({ s, bot, qr }: { s: Showroom; bot: string | null; qr?: string | null }) {
  return (
    <header className="latar-gelap overflow-hidden border-b border-black/40">
      <OrnamenMobil className="pointer-events-none absolute -right-10 top-1/2 -z-10 hidden w-[30rem] max-w-none -translate-y-1/2 md:block" opasitas={0.22} />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-7">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-emas-terang/85">Katalog resmi showroom</p>
          <Link href={`/katalog/${s.slug}`} className="mt-1 block text-2xl font-extrabold tracking-tight text-white hover:text-emas-terang">{s.nama}</Link>
          <p className="mt-1 text-sm text-white/55">{s.alamat}, {s.kota} · Buka {s.jam_buka} · {s.nomor_telepon}</p>
        </div>
        {bot && (
          <div className="flex items-center gap-3">
            {qr && <div className="hidden size-16 shrink-0 rounded-xl border border-emas/40 bg-white p-1 sm:block" role="img" aria-label={`Kode QR untuk chat di Telegram @${bot}`} dangerouslySetInnerHTML={{ __html: qr }} />}
            <div>
              <a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer" className="tombol tombol-emas"><Send size={15} aria-hidden="true" />Chat lewat Telegram</a>
              {qr && <p className="mt-1.5 hidden text-[11px] text-white/45 sm:block">Atau pindai kode QR dengan kamera HP</p>}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export function KakiKatalog() {
  return (
    <footer className="mt-10 border-t border-white/[0.06] bg-[#0B0C0E]">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-6 text-xs text-white/45">
        Katalog ini dikelola dengan <Logo ukuran={16} gelap />
      </div>
    </footer>
  );
}