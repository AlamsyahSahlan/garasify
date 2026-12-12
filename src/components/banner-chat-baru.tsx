"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare } from "lucide-react";

/** Pita pemberitahuan chat pembeli yang belum dibuka. Disembunyikan di halaman Pembeli karena daftarnya sudah terlihat. */
export function BannerChatBaru({ jumlah, leadId }: { jumlah: number; leadId?: number }) {
  const pathname = usePathname();
  if (jumlah <= 0 || pathname.startsWith("/pembeli")) return null;
  return (
    <Link
      href={jumlah === 1 && leadId ? `/pembeli?lead=${leadId}#percakapan` : "/pembeli?status=belum_dibaca"}
      role="status"
      className="flex items-center gap-2.5 border-b border-emas-garis bg-emas-muda px-4 py-2.5 text-sm text-utama-tua transition-colors hover:bg-[#F1E6CC] lg:px-8"
    >
      <span className="relative inline-flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emas opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-emas" />
      </span>
      <MessageSquare size={15} aria-hidden="true" />
      <span className="flex-1"><strong>{jumlah} chat baru</strong> dari calon pembeli belum Anda buka.</span>
      <span className="font-semibold underline-offset-2 hover:underline">Lihat chat</span>
    </Link>
  );
}
