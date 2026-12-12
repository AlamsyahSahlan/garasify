import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/** Ikon merek: speedometer dengan jarum di angka maksimal ("gas pol") dan bintang kecil (AI) di kotak bergradasi. */
export function IkonMerek({ ukuran = 28 }: { ukuran?: number }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center bg-[linear-gradient(135deg,#2B50E8_0%,#6D4BFF_100%)] shadow-[0_2px_6px_rgba(43,80,232,0.35)]"
      style={{ width: ukuran, height: ukuran, borderRadius: Math.round(ukuran * 0.28) }}>
      <svg width={ukuran} height={ukuran} viewBox="0 0 32 32" fill="none">
        <path d="M9.99 24.5 A8.5 8.5 0 1 1 22.01 24.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M16 18.5 L22.2 20.1" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="16" cy="18.5" r="2.1" fill="#fff" />
        <path d="M24 4.9 L25 7.5 L27.6 8.5 L25 9.5 L24 12.1 L23 9.5 L20.4 8.5 L23 7.5 Z" fill="#FFD166" />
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
