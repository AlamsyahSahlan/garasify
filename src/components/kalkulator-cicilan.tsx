"use client";

import { useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import { TombolSalin } from "@/components/tombol-salin";
import { formatRupiah, persen } from "@/lib/format";
import { hitungCicilan, TENOR_TAHUN, teksPenawaranKredit } from "@/lib/kredit";

const PILIHAN_DP = [10, 20, 30, 40, 50];

/** Hitung cicilan cepat saat pembeli datang atau bertanya lewat telepon. Rumusnya sama dengan Fajar. */
export function KalkulatorCicilan({ namaMobil, harga, bunga }: { namaMobil: string; harga: number; bunga: number }) {
  const [dp, setDp] = useState(30);
  const [tenor, setTenor] = useState(3);
  const uangMuka = Math.round((harga * dp) / 100 / 1000) * 1000;
  const hasil = useMemo(() => hitungCicilan(harga, uangMuka, bunga, tenor * 12), [harga, uangMuka, bunga, tenor]);

  return (
    <section className="kartu overflow-hidden" aria-labelledby="j-cicilan">
      <div className="flex items-center gap-2 border-b border-garis px-4 py-3">
        <Calculator size={16} aria-hidden="true" className="text-utama" />
        <h2 id="j-cicilan" className="judul-bagian flex-1">Hitung cicilan</h2>
        <span className="text-xs text-samar">Bunga {persen(bunga)}/tahun</span>
      </div>
      <div className="space-y-4 p-4">
        <fieldset>
          <legend className="label">Uang muka (DP)</legend>
          <div className="flex flex-wrap gap-1.5">
            {PILIHAN_DP.map((p) => (
              <button key={p} type="button" onClick={() => setDp(p)} aria-pressed={dp === p}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${dp === p ? "border-[#141518] bg-[#141518] text-emas-terang" : "border-garis bg-panel text-redup hover:border-garis-kuat"}`}>
                {p}%
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-samar">{formatRupiah(uangMuka)}</p>
        </fieldset>
        <fieldset>
          <legend className="label">Lama cicilan</legend>
          <div className="flex flex-wrap gap-1.5">
            {TENOR_TAHUN.map((t) => (
              <button key={t} type="button" onClick={() => setTenor(t)} aria-pressed={tenor === t}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${tenor === t ? "border-[#141518] bg-[#141518] text-emas-terang" : "border-garis bg-panel text-redup hover:border-garis-kuat"}`}>
                {t} tahun
              </button>
            ))}
          </div>
        </fieldset>
        <div className="kartu-gelap rounded-xl px-4 py-3.5">
          <p className="text-xs text-white/55">Perkiraan cicilan per bulan</p>
          <p className="teks-emas mt-0.5 text-2xl font-extrabold tracking-tight">{formatRupiah(hasil.cicilan)}</p>
          <p className="mt-1 text-xs text-white/45">{tenor * 12} kali bayar · sisa pinjaman {formatRupiah(hasil.pokok)}</p>
        </div>
        <div className="flex items-center gap-2">
          <p className="flex-1 text-xs text-samar">Angka perkiraan. Rincian pasti mengikuti perusahaan pembiayaan.</p>
          <TombolSalin teks={teksPenawaranKredit(namaMobil, harga, uangMuka, bunga)} />
        </div>
      </div>
    </section>
  );
}
