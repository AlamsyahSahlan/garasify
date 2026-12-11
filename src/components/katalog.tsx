import Link from "next/link";
import { Logo } from "@/components/logo";
import type { Showroom } from "@/lib/types";

export function KepalaKatalog({ s, bot, qr }: { s: Showroom; bot: string | null; qr?: string | null }) {
  return (
    <header className="border-b border-garis bg-panel">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-4">
        <div className="min-w-0 flex-1">
          <Link href={`/katalog/${s.slug}`} className="text-xl font-extrabold tracking-tight text-utama">{s.nama}</Link>
          <p className="text-sm text-redup">{s.alamat}, {s.kota} · Buka {s.jam_buka} · {s.nomor_telepon}</p>
        </div>
        {bot && (
          <div className="flex items-center gap-3">
            {qr && <div className="hidden size-16 rounded-k border border-garis bg-white p-0.5 sm:block" role="img" aria-label={`Kode QR bot Telegram @${bot}`} dangerouslySetInnerHTML={{ __html: qr }} />}
            <a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer" className="tombol tombol-utama">Tanya lewat Telegram</a>
          </div>
        )}
      </div>
    </header>
  );
}

export function KakiKatalog() {
  return (
    <footer className="mt-10 border-t border-garis">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-5 text-xs text-samar">
        Katalog ini dikelola dengan <Logo ukuran={14} />
      </div>
    </footer>
  );
}
