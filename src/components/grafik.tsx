import { formatTanggal } from "@/lib/waktu";

export type TitikGrafik = { tanggal: string; chat: number; lead: number };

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
              <line x1={kiri} x2={lebar - 4} y1={y} y2={y} stroke="#E6E1D7" strokeWidth="1" />
              <text x={kiri - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#8A847A">{g}</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const x = kiri + i * kolom + kolom / 2;
          const b = Math.min(22, kolom / 3.2);
          return (
            <g key={d.tanggal}>
              <rect x={x - b - 1} y={tinggi - bawah - skala(d.chat)} width={b} height={skala(d.chat)} fill="#FF7A2F">
                <title>{`${d.chat} chat masuk`}</title>
              </rect>
              <rect x={x + 1} y={tinggi - bawah - skala(d.lead)} width={b} height={skala(d.lead)} fill="#17140F">
                <title>{`${d.lead} calon pembeli baru`}</title>
              </rect>
              <text x={x - b / 2 - 1} y={tinggi - bawah - skala(d.chat) - 4} textAnchor="middle" fontSize="11" fontWeight="600" fill="#17140F">{d.chat}</text>
              <text x={x} y={tinggi - bawah + 16} textAnchor="middle" fontSize="11" fill="#57524A">{formatTanggal(`${d.tanggal}T12:00:00+08:00`, { pendek: true }).replace(/ \d{4}$/, "")}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex gap-4 text-xs text-redup">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 bg-oranye" aria-hidden="true" />Chat masuk</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 bg-[#17140F]" aria-hidden="true" />Calon pembeli baru</span>
      </figcaption>
    </figure>
  );
}
