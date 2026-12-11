"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function TombolSalin({ teks, label = "Salin teks" }: { teks: string; label?: string }) {
  const [sudah, setSudah] = useState(false);
  return (
    <button type="button" className="tombol" onClick={async () => {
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
      {sudah ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      {sudah ? "Tersalin" : label}
    </button>
  );
}
