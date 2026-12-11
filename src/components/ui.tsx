import type { StatusLead } from "@/lib/types";
import { LABEL_STATUS_LEAD, WARNA_STATUS_LEAD } from "@/lib/agen";

const WARNA_TITIK = { hijau: "bg-[#2E8B57]", abu: "bg-[#B5B2AA]", aksen: "bg-aksen", kuning: "bg-[#D4A017]", utama: "bg-utama" } as const;

export function Titik({ warna }: { warna: keyof typeof WARNA_TITIK }) {
  return <span aria-hidden="true" className={`inline-block size-2 shrink-0 rounded-full ${WARNA_TITIK[warna]}`} />;
}

export function Lencana({ children, nada = "netral", className = "" }: { children: React.ReactNode; nada?: "netral" | "utama" | "aksen" | "hijau"; className?: string }) {
  const warna = {
    netral: "border-garis bg-netral text-redup",
    utama: "border-[#BFD6CC] bg-utama-muda text-utama",
    aksen: "border-[#EBC7AE] bg-aksen-muda text-aksen",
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

export function Inisial({ huruf, ukuran = "md" }: { huruf: string; ukuran?: "sm" | "md" | "lg" }) {
  const u = { sm: "size-7 text-xs", md: "size-10 text-sm", lg: "size-12 text-base" }[ukuran];
  return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full border border-garis bg-netral font-bold text-teks ${u}`}>{huruf}</span>;
}

export function Kosong({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-sm text-samar">{children}</p>;
}
