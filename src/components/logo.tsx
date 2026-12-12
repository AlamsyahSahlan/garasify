import { useId } from "react";
import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/**
 * Bentuk logo Garasify (viewBox 64): garis coupe sport berwarna emas sampanye di atas lencana grafit.
 * Dipakai seragam oleh komponen ini, src/app/icon.svg, dan papan merek Kantor Virtual 3D (Path2D).
 */
export const BENTUK_LOGO = {
  lencana: ["#2A2C31", "#151619", "#0A0B0D"] as const,
  bingkai: ["#E9CC8A", "#5E4A24"] as const,
  emas: ["#8F6E33", "#F4D898", "#B98F45"] as const,
  /** Mobil digeser sedikit ke atas agar tepat di tengah lencana. */
  geserY: -3.2,
  /** Garis atap dan kap (bentuk terisi, menipis di kedua ujung). */
  atap: "M6.5 38C11 34 17.5 29.6 26 27C32.5 25 38.5 25.2 44.5 28.4C48.5 30.6 53.5 32.6 59.5 33.6C55 34.6 50.5 33.9 46.8 32.3C40.5 29.5 34 28.6 27.2 29.6C19.5 30.8 12.6 34.2 6.5 38Z",
  /** Garis tipis: jendela, garis samping, lampu depan, bodi bawah dengan lengkung roda, bayangan jalan. */
  garis: [
    { d: "M19.6 31.9C25.8 29.6 33.4 29.1 39.8 31", lebar: 0.95, opasitas: 0.8 },
    { d: "M55.5 36.6C42 36 27 36.4 12 39.2", lebar: 0.9, opasitas: 0.7 },
    { d: "M52.4 35.2L57.4 35.8", lebar: 1.3, opasitas: 1 },
    { d: "M8.6 42.4H14.2A6 6 0 0 1 26.2 42.4H39.8A6 6 0 0 1 51.8 42.4H56.8", lebar: 1.6, opasitas: 1 },
    { d: "M11 50.6H53", lebar: 0.8, opasitas: 0.35 },
  ],
} as const;

/** Garis mobil saja (tanpa lencana), dipakai di ikon dan ornamen latar. */
function GarisMobilSvg({ isi }: { isi: string }) {
  return (
    <g transform={`translate(0 ${BENTUK_LOGO.geserY})`}>
      <path fill={isi} d={BENTUK_LOGO.atap} />
      {BENTUK_LOGO.garis.map((g) => (
        <path key={g.d} d={g.d} fill="none" stroke={isi} strokeWidth={g.lebar} strokeOpacity={g.opasitas} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </g>
  );
}

/** Lencana logo: coupe emas di atas grafit. */
export function IkonMerek({ ukuran = 32, className = "" }: { ukuran?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 64 64" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={BENTUK_LOGO.lencana[0]} />
          <stop offset="0.55" stopColor={BENTUK_LOGO.lencana[1]} />
          <stop offset="1" stopColor={BENTUK_LOGO.lencana[2]} />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={BENTUK_LOGO.bingkai[0]} stopOpacity="0.85" />
          <stop offset="1" stopColor={BENTUK_LOGO.bingkai[1]} stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="0.25">
          <stop offset="0" stopColor={BENTUK_LOGO.emas[0]} />
          <stop offset="0.5" stopColor={BENTUK_LOGO.emas[1]} />
          <stop offset="1" stopColor={BENTUK_LOGO.emas[2]} />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="15" fill={`url(#${id}l)`} stroke={`url(#${id}b)`} strokeWidth="1.1" />
      <GarisMobilSvg isi={`url(#${id}e)`} />
    </svg>
  );
}

/** Ornamen besar garis mobil emas untuk latar (sampul beranda, panel masuk, banner dasbor). */
export function OrnamenMobil({ className = "", opasitas = 1 }: { className?: string; opasitas?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="4 20 58 33" aria-hidden="true" className={className} style={{ opacity: opasitas }} preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0" stopColor="#8F6E33" stopOpacity="0.2" />
          <stop offset="0.45" stopColor="#F4D898" />
          <stop offset="1" stopColor="#B98F45" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      <g transform={`translate(0 ${-BENTUK_LOGO.geserY})`}>
        <GarisMobilSvg isi={`url(#${id}e)`} />
      </g>
    </svg>
  );
}

/** Logo lengkap: lencana + tulisan GARASIFY berjarak lebar ala merek otomotif. gelap = untuk latar gelap. */
export function Logo({ ukuran = 28, teks = true, gelap = false }: { ukuran?: number; teks?: boolean; gelap?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label={NAMA_APLIKASI}>
      <IkonMerek ukuran={ukuran} />
      {teks && (
        <span
          className={`font-bold uppercase leading-none tracking-[0.2em] ${gelap ? "text-white" : "text-teks"}`}
          style={{ fontSize: Math.max(11, Math.round(ukuran * 0.52)) }}
        >
          {MEREK.depan}
          <span className={gelap ? "text-emas-terang" : "text-utama"}>{MEREK.belakang}</span>
        </span>
      )}
    </span>
  );
}
