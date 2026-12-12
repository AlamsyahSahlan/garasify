import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/**
 * Logo (viewBox 64): mobil tampak depan berwarna tinta di atas lencana oranye, dengan lampu LED putih yang menyambung
 * dari kiri ke kanan seperti mobil listrik modern. Kaca depan dan lubang udara memakai warna lencana (potongan).
 * Bentuk yang sama dipakai di src/app/icon.svg dan papan logo Kantor Virtual 3D.
 */
export const BENTUK_LOGO = {
  lencana: "#FF7A2F",
  mobil: "#17140F",
  lampu: "#FFFFFF",
  kabin: "M17.6 30.6 L21.4 21.2 Q22.6 18.2 25.8 18.2 H38.2 Q41.4 18.2 42.6 21.2 L46.4 30.6 Z",
  kaca: "M22.4 29.3 L25 22.8 Q25.7 21.2 27.4 21.2 H36.6 Q38.3 21.2 39 22.8 L41.6 29.3 Z",
  bodi: "M8 36 Q8 29.8 14.2 29.8 H49.8 Q56 29.8 56 36 V41.2 Q56 45 52.2 45 H11.8 Q8 45 8 41.2 Z",
  /** Kotak membulat [x, y, lebar, tinggi, radius]. */
  roda: [[11.8, 42.6, 9.4, 7.4, 2.4], [42.8, 42.6, 9.4, 7.4, 2.4]],
  lampuDepan: [
    "M12.4 32.8 H21.6 Q22.7 32.8 22.3 33.8 L21.7 35.2 Q21.4 36 20.5 36 H12.4 Q11.4 36 11.4 35 V33.8 Q11.4 32.8 12.4 32.8 Z",
    "M51.6 32.8 H42.4 Q41.3 32.8 41.7 33.8 L42.3 35.2 Q42.6 36 43.5 36 H51.6 Q52.6 36 52.6 35 V33.8 Q52.6 32.8 51.6 32.8 Z",
  ],
  garisLampu: [21, 33.8, 22, 1.3, 0.65],
  lubangUdara: [22, 39.4, 20, 2.2, 1.1],
} as const;

const L = BENTUK_LOGO;

function KotakMembulat({ k, warna }: { k: readonly [number, number, number, number, number]; warna: string }) {
  return <rect x={k[0]} y={k[1]} width={k[2]} height={k[3]} rx={k[4]} fill={warna} />;
}

export function IkonMerek({ ukuran = 28 }: { ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="18" fill={L.lencana} />
      <path d={L.kabin} fill={L.mobil} />
      <path d={L.kaca} fill={L.lencana} />
      <path d={L.bodi} fill={L.mobil} />
      {L.roda.map((k) => <KotakMembulat key={k[0]} k={k} warna={L.mobil} />)}
      {L.lampuDepan.map((d) => <path key={d} d={d} fill={L.lampu} />)}
      <KotakMembulat k={L.garisLampu} warna={L.lampu} />
      <KotakMembulat k={L.lubangUdara} warna={L.lencana} />
    </svg>
  );
}

export function Logo({ ukuran = 28, teks = true, gelap = false }: { ukuran?: number; teks?: boolean; gelap?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label={NAMA_APLIKASI}>
      <IkonMerek ukuran={ukuran} />
      {teks && (
        <span className="font-extrabold tracking-tight" style={{ fontSize: Math.max(13, Math.round(ukuran * 0.68)) }}>
          <span className={gelap ? "text-white" : "text-teks"}>{MEREK.depan}</span>
          <span className={gelap ? "text-oranye" : "text-utama"}>{MEREK.belakang}</span>
        </span>
      )}
    </span>
  );
}
