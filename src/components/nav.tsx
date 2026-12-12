"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Building2, CalendarDays, CarFront, CreditCard, LayoutDashboard, MessagesSquare, Settings } from "lucide-react";
import type { Peran } from "@/lib/types";

type ItemMenu = { href: string; label: string; pendek: string; Ikon: typeof Building2; hanyaPemilik?: boolean; tanpaBawah?: boolean };

export const MENU: ItemMenu[] = [
  { href: "/dasbor", label: "Dasbor", pendek: "Dasbor", Ikon: LayoutDashboard },
  { href: "/kantor", label: "Kantor Virtual", pendek: "Kantor", Ikon: Building2 },
  { href: "/pembeli", label: "Pembeli", pendek: "Pembeli", Ikon: MessagesSquare },
  { href: "/mobil", label: "Mobil", pendek: "Mobil", Ikon: CarFront },
  { href: "/jadwal", label: "Jadwal", pendek: "Jadwal", Ikon: CalendarDays },
  { href: "/laporan", label: "Laporan", pendek: "Laporan", Ikon: BarChart3 },
  { href: "/langganan", label: "Langganan", pendek: "Paket", Ikon: CreditCard, hanyaPemilik: true, tanpaBawah: true },
  { href: "/pengaturan", label: "Pengaturan", pendek: "Atur", Ikon: Settings },
];

/** Karyawan tidak melihat menu khusus pemilik (server juga menolak aksesnya). */
export function menuUntuk(peran: Peran, bawah = false) {
  return MENU.filter((m) => (peran === "pemilik" || !m.hanyaPemilik) && (!bawah || !m.tanpaBawah));
}

function aktif(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavSamping({ perluPemilik, chatBaru, peran }: { perluPemilik: number; chatBaru: number; peran: Peran }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-0.5">
      {menuUntuk(peran).map(({ href, label, Ikon }) => {
        const a = aktif(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={a ? "page" : undefined}
            className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
              a
                ? "bg-[linear-gradient(90deg,rgba(201,163,90,0.2),rgba(201,163,90,0.04))] font-semibold text-white shadow-[inset_2px_0_0_#D9B46A]"
                : "font-medium text-white/55 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Ikon size={18} strokeWidth={a ? 2.2 : 1.8} aria-hidden="true" className={a ? "text-emas-terang" : "text-white/35"} />
            <span className="flex-1">{label}</span>
            {href === "/pembeli" && chatBaru > 0 && (
              <span
                className="inline-flex min-w-5 items-center justify-center rounded-full bg-emas px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#141518]"
                title="Chat baru belum dibuka"
              >
                {chatBaru}
              </span>
            )}
            {href === "/pembeli" && perluPemilik > 0 && (
              <span
                className="inline-flex min-w-5 items-center justify-center rounded-full bg-aksen px-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
                title="Perlu dijawab pemilik"
              >
                {perluPemilik}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavBawah({ peran, chatBaru = 0 }: { peran: Peran; chatBaru?: number }) {
  const pathname = usePathname();
  const menu = menuUntuk(peran, true);
  return (
    <nav aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#111215]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${menu.length}, minmax(0, 1fr))` }}>
        {menu.map(({ href, pendek, Ikon }) => {
          const a = aktif(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={a ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2 text-[10px] font-semibold transition-colors ${a ? "text-emas-terang" : "text-white/45 hover:text-white"}`}
              >
                <span className={`relative inline-flex h-6 w-10 items-center justify-center rounded-full ${a ? "bg-emas/15" : ""}`}>
                  <Ikon size={18} strokeWidth={a ? 2.2 : 1.8} aria-hidden="true" />
                  {href === "/pembeli" && chatBaru > 0 && (
                    <span className="absolute -right-0.5 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-emas px-1 text-[9px] font-bold leading-4 text-[#141518]">
                      {chatBaru}
                    </span>
                  )}
                </span>
                {pendek}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
