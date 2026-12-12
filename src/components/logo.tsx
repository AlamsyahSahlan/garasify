import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/** Bentuk logo (viewBox 32): ban oranye (mobil) dengan bintang putih di tengah sebagai velg (AI). Dipakai juga oleh src/app/icon.svg. */
export const BENTUK_LOGO = {
  latar: "#17140F",
  ban: "#FF7A2F",
  velg: "#FFFFFF",
  bintang: "M16 10.4 Q16.95 15.05 21.6 16 Q16.95 16.95 16 21.6 Q15.05 16.95 10.4 16 Q15.05 15.05 16 10.4 Z",
} as const;

export function IkonMerek({ ukuran = 28 }: { ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="9" fill={BENTUK_LOGO.latar} />
      <circle cx="16" cy="16" r="9.4" fill="none" stroke={BENTUK_LOGO.ban} strokeWidth="4.2" />
      <path d={BENTUK_LOGO.bintang} fill={BENTUK_LOGO.velg} />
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
