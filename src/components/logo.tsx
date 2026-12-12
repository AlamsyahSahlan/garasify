import { useId } from "react";
import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/**
 * Bentuk logo Garasify (viewBox 64): siluet mobil coupe modern menghadap kanan (putih)
 * di atas lencana hijau racing emerald dengan aksen emas metalik pada velg dan lampu depan.
 * Dipakai seragam oleh src/app/icon.svg dan papan merek Kantor Virtual 3D.
 */
export const BENTUK_LOGO = {
  lencanaAtas: "#1B654C",
  lencanaBawah: "#0D3225",
  lencanaSolid: "#14533E",
  kaca: "#124534",
  bodi: "#FFFFFF",
  emasTerang: "#F6C775",
  emasDalam: "#D6822A",
  emasSolid: "#E29B3B",
  pusatRoda: "#103B2C",
  siluetBodi:
    "M7.5 36.2 L8.4 32.2 C8.8 30.9 10 30.1 11.6 29.8 L14.4 29.3 C19.8 23.6 25.4 21.2 32.8 21.2 C38.8 21.2 42.6 23.4 46 28 L53.4 29.7 C55.8 30.3 57 31.9 57 34.2 L57 36.6 C57 38 55.9 39 54.4 39 L51.2 39 A6.4 6.4 0 0 0 38.8 39 L25.2 39 A6.4 6.4 0 0 0 12.8 39 L9.6 39 C8.1 39 7.2 37.8 7.5 36.2 Z",
  siluetKaca: "M18.6 28.9 C22.8 25 27.2 23.8 32.6 23.8 C37.2 23.8 40.4 25.3 43.2 28.9 Z",
  lampuDepan: "M49.6 31.1 L55.8 32.3 L55.2 34.1 L48.8 32.8 Z",
  roda: [
    { cx: 19, cy: 39 },
    { cx: 45, cy: 39 },
  ],
} as const;

const L = BENTUK_LOGO;

export function IkonMerek({ ukuran = 28 }: { ukuran?: number }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `g-bg-${uid}`;
  const goldId = `g-em-${uid}`;
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={bgId} x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={L.lencanaAtas} />
          <stop offset="100%" stopColor={L.lencanaBawah} />
        </linearGradient>
        <linearGradient id={goldId} x1="8" y1="24" x2="58" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={L.emasTerang} />
          <stop offset="100%" stopColor={L.emasDalam} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" fill="none" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1.5" />
      <path d={L.siluetBodi} fill={L.bodi} />
      <path d={L.siluetKaca} fill={L.kaca} />
      <path d={L.lampuDepan} fill={`url(#${goldId})`} />
      {L.roda.map(({ cx, cy }) => (
        <g key={cx}>
          <circle cx={cx} cy={cy} r="4.6" fill={L.pusatRoda} stroke={`url(#${goldId})`} strokeWidth="2.5" />
          <circle cx={cx} cy={cy} r="1.4" fill={L.bodi} />
        </g>
      ))}
    </svg>
  );
}

export function Logo({ ukuran = 28, teks = true, gelap = false }: { ukuran?: number; teks?: boolean; gelap?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label={NAMA_APLIKASI}>
      <IkonMerek ukuran={ukuran} />
      {teks && (
        <span className="font-extrabold tracking-tight" style={{ fontSize: Math.max(14, Math.round(ukuran * 0.68)) }}>
          <span className={gelap ? "text-white" : "text-teks"}>{MEREK.depan}</span>
          <span className={gelap ? "text-[#EAB052]" : "text-utama"}>{MEREK.belakang}</span>
        </span>
      )}
    </span>
  );
}
