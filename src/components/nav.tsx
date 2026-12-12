"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Building2, CalendarDays, CarFront, LayoutDashboard, MessagesSquare, Settings } from "lucide-react";

export const MENU = [
  { href: "/kantor", label: "Kantor Virtual", pendek: "Kantor", Ikon: Building2 },
  { href: "/dasbor", label: "Dasbor", pendek: "Dasbor", Ikon: LayoutDashboard },
  { href: "/pembeli", label: "Pembeli", pendek: "Pembeli", Ikon: MessagesSquare },
  { href: "/mobil", label: "Mobil", pendek: "Mobil", Ikon: CarFront },
  { href: "/jadwal", label: "Jadwal", pendek: "Jadwal", Ikon: CalendarDays },
  { href: "/laporan", label: "Laporan", pendek: "Laporan", Ikon: BarChart3 },
  { href: "/pengaturan", label: "Pengaturan", pendek: "Atur", Ikon: Settings },
];

function aktif(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavSamping({ perluPemilik }: { perluPemilik: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-1">
      {MENU.map(({ href, label, Ikon }) => {
        const a = aktif(pathname, href);
        return (
          <Link key={href} href={href} aria-current={a ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${a ? "bg-utama-muda text-utama shadow-[inset_3px_0_0_var(--color-utama)]" : "text-redup hover:bg-netral/70 hover:text-teks"}`}>
            <Ikon size={17} strokeWidth={a ? 2.2 : 1.85} aria-hidden="true" className={a ? "text-utama" : "text-samar"} />
            <span className="flex-1">{label}</span>
            {href === "/pembeli" && perluPemilik > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-aksen px-1.5 py-0.5 text-[11px] font-bold text-white" title="Perlu jawaban pemilik">{perluPemilik}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavBawah() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-30 border-t border-garis bg-panel lg:hidden">
      <ul className="grid grid-cols-7">
        {MENU.map(({ href, pendek, Ikon }) => {
          const a = aktif(pathname, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={a ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${a ? "text-utama" : "text-samar"}`}>
                <Ikon size={18} aria-hidden="true" />
                {pendek}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
