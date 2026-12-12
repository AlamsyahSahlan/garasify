import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/** Ikon merek: mobil tampak depan (mobil bekas) dan bintang kecil (AI) di kotak bergradasi. */
export function IkonMerek({ ukuran = 28 }: { ukuran?: number }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center bg-[linear-gradient(135deg,#2B50E8_0%,#6D4BFF_100%)] shadow-[0_2px_6px_rgba(43,80,232,0.35)]"
      style={{ width: ukuran, height: ukuran, borderRadius: Math.round(ukuran * 0.28) }}>
      <svg width={ukuran} height={ukuran} viewBox="0 0 32 32" fill="none">
        <g transform="translate(4 5.5)" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8" />
          <rect width="18" height="8" x="3" y="10" rx="2" fill="rgba(255,255,255,0.18)" />
          <path d="M5 18v2M19 18v2" />
        </g>
        <circle cx="11" cy="19.5" r="1.3" fill="#fff" />
        <circle cx="21" cy="19.5" r="1.3" fill="#fff" />
        <path d="M25 3.4 L25.9 5.6 L28.1 6.5 L25.9 7.4 L25 9.6 L24.1 7.4 L21.9 6.5 L24.1 5.6 Z" fill="#FFD166" />
      </svg>
    </span>
  );
}

export function Logo({ ukuran = 28, teks = true, gelap = false }: { ukuran?: number; teks?: boolean; gelap?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label={NAMA_APLIKASI}>
      <IkonMerek ukuran={ukuran} />
      {teks && (
        <span className="font-extrabold tracking-tight" style={{ fontSize: Math.max(13, Math.round(ukuran * 0.68)) }}>
          <span className={gelap ? "text-white" : "text-teks"}>{MEREK.depan}</span>
          <span className={gelap ? "text-[#A9B8FF]" : "text-utama"}>{MEREK.belakang}</span>
        </span>
      )}
    </span>
  );
}
