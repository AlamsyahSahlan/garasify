"use client";

import dynamic from "next/dynamic";
import type { PropsKantorVirtual } from "@/components/kantor-3d/kantor-virtual-isi";

/** Kantor Virtual 3D: hanya dirender di browser (WebGL, keyboard, layar penuh). */
const KantorVirtualIsi = dynamic(() => import("@/components/kantor-3d/kantor-virtual-isi"), {
  ssr: false,
  loading: () => <div className="flex h-[min(650px,74dvh)] min-h-[450px] items-center justify-center rounded-2xl border border-garis bg-[#F3EEE3] text-sm font-medium text-redup">Memuat Kantor Virtual 3D...</div>,
});

export function KantorVirtual(props: PropsKantorVirtual) {
  return <KantorVirtualIsi {...props} />;
}
