"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function TombolSalin({ teks, label = "Salin teks", className = "tombol", ukuranIkon = 15 }: {
  teks: string; label?: string; className?: string; ukuranIkon?: number;
}) {
  const [sudah, setSudah] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => {
      try {
        await navigator.clipboard.writeText(teks);
      } catch {
        const area = document.createElement("textarea");
        area.value = teks;
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      setSudah(true);
      setTimeout(() => setSudah(false), 1800);
    }}>
      {sudah ? <Check size={ukuranIkon} aria-hidden="true" /> : <Copy size={ukuranIkon} aria-hidden="true" />}
      {sudah ? "Tersalin" : label}
    </button>
  );
}
