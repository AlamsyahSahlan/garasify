"use client";

import dynamic from "next/dynamic";
import type { PropsKantorVirtual } from "@/components/kantor-3d/kantor-virtual-isi";

/** Kantor Virtual 3D: hanya dirender di browser (WebGL, keyboard, layar penuh). */
const KantorVirtualIsi = dynamic(() => import("@/components/kantor-3d/kantor-virtual-isi"), {
  ssr: false,
  loading: () => <div className="flex h-[min(620px,72dvh)] min-h-[420px] items-center justify-center rounded-k border-2 border-teks bg-latar text-sm font-semibold text-samar">Memuat kantor 3D...</div>,
});

export function KantorVirtual(props: PropsKantorVirtual) {
  return <KantorVirtualIsi {...props} />;
}
