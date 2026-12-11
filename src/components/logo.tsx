export function IkonSetir({ ukuran = 28, warna = "#1F5F4A" }: { ukuran?: number; warna?: string }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="12.5" stroke={warna} strokeWidth="3" />
      <circle cx="16" cy="16" r="3.2" fill={warna} />
      <path d="M4.5 14.2 L12.9 15.2 M27.5 14.2 L19.1 15.2 M16 19.2 L16 28" stroke={warna} strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}

export function Logo({ ukuran = 26, teks = true }: { ukuran?: number; teks?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label="Kemudi">
      <IkonSetir ukuran={ukuran} />
      {teks && <span className="text-[1.15rem] font-extrabold tracking-tight text-utama">Kemudi</span>}
    </span>
  );
}
