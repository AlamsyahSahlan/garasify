import { formatTanggalKalender } from "@/lib/waktu";

export type TitikGrafik = { tanggal: string; chat: number; lead: number };

// Warna sama dengan grafik Dasbor: emas = chat masuk, grafit = calon pembeli baru.
const WARNA_CHAT = "#A9843F";
const WARNA_LEAD = "#2A2C31";

/** Grafik batang 7 hari (SVG polos): chat masuk dan calon pembeli baru. */
export function GrafikBatang({ data }: { data: TitikGrafik[] }) {
  const lebar = 640;
  const tinggi = 220;
  const kiri = 32;
  const bawah = 34;
  const atas = 12;
  const maks = Math.max(4, ...data.map((d) => Math.max(d.chat, d.lead)));
  const skala = (n: number) => ((tinggi - bawah - atas) * n) / maks;
  const kolom = (lebar - kiri - 8) / Math.max(1, data.length);
  const garis = [0, Math.round(maks / 2), maks];
  return (
    <figure>
      <svg viewBox={`0 0 ${lebar} ${tinggi}`} className="h-auto w-full" role="img" aria-label="Grafik chat masuk dan calon pembeli baru 7 hari terakhir">
        {garis.map((g) => {
          const y = tinggi - bawah - skala(g);
          return (
            <g key={g}>
              <line x1={kiri} x2={lebar - 4} y1={y} y2={y} stroke="#E4E1D8" strokeWidth="1" strokeDasharray={g === 0 ? undefined : "3 3"} />
              <text x={kiri - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#79807C">{g}</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const x = kiri + i * kolom + kolom / 2;
          const b = Math.min(22, kolom / 3.2);
          return (
            <g key={d.tanggal}>
              <rect x={x - b - 1.5} y={tinggi - bawah - skala(d.chat)} width={b} height={skala(d.chat)} rx="4" fill={WARNA_CHAT}>
                <title>{`${d.chat} chat masuk`}</title>
              </rect>
              <rect x={x + 1.5} y={tinggi - bawah - skala(d.lead)} width={b} height={skala(d.lead)} rx="4" fill={WARNA_LEAD}>
                <title>{`${d.lead} calon pembeli baru`}</title>
              </rect>
              <text x={x - b / 2 - 1.5} y={tinggi - bawah - skala(d.chat) - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill="#16171A">{d.chat}</text>
              {d.lead > 0 && <text x={x + b / 2 + 1.5} y={tinggi - bawah - skala(d.lead) - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill="#16171A">{d.lead}</text>}
              <text x={x} y={tinggi - bawah + 17} textAnchor="middle" fontSize="11" fill="#4E5552">{formatTanggalKalender(d.tanggal, { pendek: true }).replace(/ \d{4}$/, "")}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex gap-4 text-xs text-redup">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ backgroundColor: WARNA_CHAT }} aria-hidden="true" />Chat masuk</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ backgroundColor: WARNA_LEAD }} aria-hidden="true" />Calon pembeli baru</span>
      </figcaption>
    </figure>
  );
}
