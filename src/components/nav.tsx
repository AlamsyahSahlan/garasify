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
    <nav aria-label="Menu utama" className="flex flex-col gap-1.5">
      {MENU.map(({ href, label, Ikon }) => {
        const a = aktif(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={a ? "page" : undefined}
            className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-all ${
              a
                ? "bg-[#E5A93C] text-[#111312] font-bold shadow-[0_8px_22px_-8px_rgba(229,169,60,0.65)]"
                : "text-[#9BA29E] hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Ikon size={18} strokeWidth={a ? 2.3 : 1.8} aria-hidden="true" className={a ? "text-[#111312]" : "text-[#7B837F]"} />
            <span className="flex-1">{label}</span>
            {href === "/pembeli" && perluPemilik > 0 && (
              <span
                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  a ? "bg-[#111312] text-[#E5A93C]" : "bg-aksen text-white"
                }`}
                title="Perlu jawaban pemilik"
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

export function NavBawah() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#232725] bg-gelap text-white lg:hidden">
      <ul className="grid grid-cols-7">
        {MENU.map(({ href, pendek, Ikon }) => {
          const a = aktif(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={a ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${a ? "text-[#E5A93C]" : "text-[#8A918D]"}`}
              >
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
