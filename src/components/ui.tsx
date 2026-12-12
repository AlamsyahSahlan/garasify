import type { StatusLead } from "@/lib/types";
import { LABEL_STATUS_LEAD, WARNA_STATUS_LEAD } from "@/lib/agen";

const WARNA_TITIK = { hijau: "bg-[#2E8B57]", abu: "bg-[#BDB6AA]", aksen: "bg-aksen", kuning: "bg-[#D4A017]", utama: "bg-utama" } as const;

export function Titik({ warna }: { warna: keyof typeof WARNA_TITIK }) {
  return <span aria-hidden="true" className={`inline-block size-2 shrink-0 rounded-full ${WARNA_TITIK[warna]}`} />;
}

export function Lencana({ children, nada = "netral", className = "" }: { children: React.ReactNode; nada?: "netral" | "utama" | "aksen" | "hijau"; className?: string }) {
  const warna = {
    netral: "border-garis bg-netral text-redup",
    utama: "border-utama-garis bg-utama-muda text-utama",
    aksen: "border-aksen-garis bg-aksen-muda text-aksen",
    hijau: "border-emerald-200 bg-emerald-50 text-emerald-800",
  }[nada];
  return <span className={`inline-flex items-center gap-1 rounded-k border px-1.5 py-px text-[11px] font-semibold whitespace-nowrap ${warna} ${className}`}>{children}</span>;
}

export function StatusLeadLencana({ status }: { status: StatusLead }) {
  return <span className={`inline-flex rounded-k border px-1.5 py-px text-[11px] font-semibold whitespace-nowrap ${WARNA_STATUS_LEAD[status]}`}>{LABEL_STATUS_LEAD[status]}</span>;
}

export function JudulHalaman({ judul, keterangan, aksi }: { judul: string; keterangan?: string; aksi?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">{judul}</h1>
        {keterangan && <p className="mt-0.5 text-sm text-redup">{keterangan}</p>}
      </div>
      {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
    </div>
  );
}

/** Warna khas tiap agen (huruf awal), sama dengan kartu agen di beranda. */
const WARNA_INISIAL: Record<string, string> = {
  R: "border-[#DCD0FF] bg-[#F1EBFF] text-[#6D4BFF]",
  D: "border-utama-garis bg-utama-muda text-utama",
  F: "border-[#FBE2B5] bg-[#FFF4E0] text-[#B26A00]",
  S: "border-[#BFE8DA] bg-[#E6F7F2] text-[#0F8A68]",
  L: "border-[#F7C9DD] bg-[#FDEBF3] text-[#C02672]",
};

export function Inisial({ huruf, ukuran = "md" }: { huruf: string; ukuran?: "sm" | "md" | "lg" }) {
  const u = { sm: "size-7 text-xs", md: "size-10 text-sm", lg: "size-12 text-base" }[ukuran];
  const warna = WARNA_INISIAL[huruf] ?? "border-garis bg-netral text-teks";
  return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full border font-bold ${warna} ${u}`}>{huruf}</span>;
}

export function Kosong({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-sm text-samar">{children}</p>;
}
