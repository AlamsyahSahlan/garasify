"use client";

import { useState } from "react";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "type" | "name"> & {
  name: string;
  /** Mode terkendali: nilai berupa angka polos tanpa titik, mis. "195000000". */
  nilai?: string;
  onUbah?: (angka: string) => void;
  awal?: string | number | null;
  awalan?: string;
};

/**
 * Kolom angka dengan titik ribuan (195.000.000) agar mudah dibaca. Nilai yang dikirim ke server tetap angka polos
 * lewat input tersembunyi bernama `name`.
 */
export function MasukanAngka({ name, nilai, onUbah, awal, awalan, className = "", ...props }: Props) {
  const [sendiri, setSendiri] = useState(awal == null ? "" : String(Math.round(Number(awal)) || ""));
  const angka = nilai ?? sendiri;
  const tampil = angka ? Number(angka).toLocaleString("id-ID") : "";
  return (
    <div className="relative">
      {awalan && <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-samar">{awalan}</span>}
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className={`masukan ${awalan ? "pl-9" : ""} ${className}`}
        value={tampil}
        onChange={(e) => {
          const bersih = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 13);
          if (onUbah) onUbah(bersih);
          else setSendiri(bersih);
        }}
        {...props}
      />
      <input type="hidden" name={name} value={angka} />
    </div>
  );
}
