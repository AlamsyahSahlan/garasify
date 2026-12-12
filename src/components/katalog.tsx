import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";
import { Logo, OrnamenMobil } from "@/components/logo";
import { tautanTelepon, tautanWhatsApp } from "@/lib/kontak";
import type { Showroom } from "@/lib/types";

/** Kepala katalog publik. `pesanWa` mengisi pesan pembuka WhatsApp (misalnya nama mobil yang sedang dilihat). */
export function KepalaKatalog({ s, bot, qr, pesanWa }: { s: Showroom; bot: string | null; qr?: string | null; pesanWa?: string }) {
  const wa = tautanWhatsApp(s.nomor_telepon, pesanWa ?? `Halo ${s.nama}, saya melihat katalog mobil Anda dan ingin bertanya.`);
  const telepon = tautanTelepon(s.nomor_telepon);
  return (
    <header className="latar-gelap overflow-hidden border-b border-black/40">
      <OrnamenMobil className="pointer-events-none absolute -right-10 top-1/2 -z-10 hidden w-[30rem] max-w-none -translate-y-1/2 md:block" opasitas={0.22} />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-7">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-emas-terang/85">Katalog resmi showroom</p>
          <Link href={`/katalog/${s.slug}`} className="mt-1 block text-2xl font-extrabold tracking-tight text-white hover:text-emas-terang">{s.nama}</Link>
          <p className="mt-1 text-sm text-white/55">{s.alamat}, {s.kota} · Buka {s.jam_buka} · {s.nomor_telepon}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {qr && bot && <div className="hidden size-16 rounded-xl border border-emas/40 bg-white p-1 sm:block" role="img" aria-label={`Kode QR bot Telegram @${bot}`} dangerouslySetInnerHTML={{ __html: qr }} />}
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="tombol tombol-emas"><MessageCircle size={15} aria-hidden="true" />Chat WhatsApp</a>}
          {telepon && <a href={telepon} className="tombol tombol-hantu"><Phone size={15} aria-hidden="true" />Telepon</a>}
          {bot && <a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer" className="tombol tombol-hantu">Telegram</a>}
        </div>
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