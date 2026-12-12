import { MEREK, NAMA_APLIKASI } from "@/lib/merek";

/** Ikon merek (public/merek/ikon.png): monogram "M" dengan siluet atap mobil dan bintang emas (AI). */
export function IkonMerek({ ukuran = 28 }: { ukuran?: number }) {
  return (
    <img src="/merek/ikon.png" alt="" aria-hidden="true" width={ukuran} height={ukuran}
      className="shrink-0 shadow-[0_2px_8px_rgba(11,16,34,0.35)] ring-1 ring-white/15"
      style={{ width: ukuran, height: ukuran, borderRadius: Math.round(ukuran * 0.24) }} />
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
