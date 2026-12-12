import type { StatusLead } from "@/lib/types";
import { LABEL_STATUS_LEAD, WARNA_STATUS_LEAD } from "@/lib/agen";

const WARNA_TITIK = { hijau: "bg-[#12A374]", abu: "bg-garis-kuat", aksen: "bg-aksen", kuning: "bg-emas", utama: "bg-utama" } as const;

export function Titik({ warna }: { warna: keyof typeof WARNA_TITIK }) {
  return <span aria-hidden="true" className={`inline-block size-2 shrink-0 rounded-full ${WARNA_TITIK[warna]}`} />;
}

export function Lencana({ children, nada = "netral", className = "" }: { children: React.ReactNode; nada?: "netral" | "utama" | "aksen" | "hijau" | "kuning"; className?: string }) {
  const warna = {
    netral: "border-garis bg-netral/80 text-redup",
    utama: "border-utama-garis bg-utama-muda text-utama",
    aksen: "border-aksen-garis bg-aksen-muda text-aksen",
    hijau: "border-emerald-200 bg-emerald-50 text-emerald-800",
    kuning: "border-amber-300 bg-amber-50 text-amber-800",
  }[nada];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${warna} ${className}`}>{children}</span>;
}

export function StatusLeadLencana({ status }: { status: StatusLead }) {
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${WARNA_STATUS_LEAD[status]}`}>{LABEL_STATUS_LEAD[status]}</span>;
}

export function JudulHalaman({ judul, keterangan, aksi }: { judul: string; keterangan?: string; aksi?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-teks">{judul}</h1>
        {keterangan && <p className="mt-1 text-sm text-redup">{keterangan}</p>}
      </div>
      {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
    </div>
  );
}

/** Warna khas tiap agen (huruf awal), serasi dengan ruangan di Kantor Virtual 3D. */
const WARNA_INISIAL: Record<string, string> = {
  R: "border-[#DDD3F5] bg-[#F3EFFC] text-[#5B3EB8]",
  D: "border-utama-garis bg-utama-muda text-utama",
  F: "border-emas-garis bg-emas-muda text-[#995C16]",
  S: "border-[#BFE3DF] bg-[#E8F6F4] text-[#0E6E64]",
  L: "border-[#F0CBD8] bg-[#FBF0F4] text-[#9E2B57]",
};

export function Inisial({ huruf, ukuran = "md" }: { huruf: string; ukuran?: "sm" | "md" | "lg" }) {
  const u = { sm: "size-7 text-xs", md: "size-10 text-sm", lg: "size-12 text-base" }[ukuran];
  const warna = WARNA_INISIAL[huruf] ?? "border-garis bg-netral text-teks";
  return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full border font-bold ${warna} ${u}`}>{huruf}</span>;
}

export function Kosong({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-sm text-samar">{children}</p>;
}
