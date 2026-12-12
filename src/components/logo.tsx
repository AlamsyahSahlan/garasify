import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/** Ikon merek: mobil tampak samping yang melaju (garis kecepatan) dan bintang kecil (AI) di kotak bergradasi. */
export function IkonMerek({ ukuran = 28 }: { ukuran?: number }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center bg-[linear-gradient(135deg,#2B50E8_0%,#6D4BFF_100%)] shadow-[0_2px_6px_rgba(43,80,232,0.35)]"
      style={{ width: ukuran, height: ukuran, borderRadius: Math.round(ukuran * 0.28) }}>
      <svg width={ukuran} height={ukuran} viewBox="0 0 32 32" fill="none">
        <g transform="translate(0 -1.2)">
          <path d="M3 13.6H8.4M2 16.6H7.4M3.6 19.6H7" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="8" y="17" width="21" height="5.6" rx="2.4" fill="#fff" />
          <path d="M11.6 17.2 L14.5 13.2 Q15 12.6 15.8 12.6 H22.2 Q23 12.6 23.6 13.3 L26.8 17.2 Z" fill="#fff" />
          <path d="M14.9 16.4 L16.4 14.1 Q16.6 13.8 17 13.8 H18.7 V16.4 Z M19.9 16.4 V13.8 H22 Q22.4 13.8 22.7 14.1 L24.6 16.4 Z" fill="#B9C6FF" />
          <rect x="27.2" y="18.3" width="1.8" height="1.3" rx="0.6" fill="#FFD166" />
          <circle cx="13.2" cy="22.6" r="2.9" fill="#151C36" />
          <circle cx="24" cy="22.6" r="2.9" fill="#151C36" />
          <circle cx="13.2" cy="22.6" r="1.1" fill="#fff" />
          <circle cx="24" cy="22.6" r="1.1" fill="#fff" />
        </g>
        <path d="M26.5 3 L27.4 5.3 L29.7 6.2 L27.4 7.1 L26.5 9.4 L25.6 7.1 L23.3 6.2 L25.6 5.3 Z" fill="#FFD166" />
      </svg>
    </span>
  );
}

export function Logo({ ukuran = 28, teks = true, gelap = false }: { ukuran?: number; teks?: boolean; gelap?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label={NAMA_APLIKASI}>
      <IkonMerek ukuran={ukuran} />
      {teks && (
        <span className="font-extrabold lowercase tracking-tight" style={{ fontSize: Math.max(13, Math.round(ukuran * 0.68)) }}>
          <span className={gelap ? "text-white" : "text-teks"}>{MEREK.depan}</span>
          <span className={gelap ? "text-[#A9B8FF]" : "text-utama"}>{MEREK.belakang}</span>
        </span>
      )}
    </span>
  );
}
