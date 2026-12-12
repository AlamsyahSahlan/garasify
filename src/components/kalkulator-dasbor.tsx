"use client";

import { useState } from "react";
import Link from "next/link";
import { Calculator, Check, Copy, Plus } from "lucide-react";
import { formatRupiah, persen } from "@/lib/format";
import { bulatkanRibuan, tabelSimulasi, teksPenawaranKredit } from "@/lib/kredit";
import type { MobilKalkulator } from "@/server/kueri";

const PILIHAN_DP = [20, 25, 30, 40] as const;

/** Kalkulator cicilan cepat untuk pemilik showroom memakai stok mobil asli dan rumus resmi agen Fajar. */
export function KalkulatorDasbor({ mobil, bunga }: { mobil: MobilKalkulator[]; bunga: number }) {
  const [idDipilih, setIdDipilih] = useState<number>(mobil[0]?.id ?? 0);
  const [persenDp, setPersenDp] = useState<number>(25);
  const [tersalin, setTersalin] = useState(false);

  const unit = mobil.find((m) => m.id === idDipilih) ?? mobil[0];

  if (!unit) {
    return (
      <section className="kartu flex flex-col justify-between p-5" aria-labelledby="j-kalkulator">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-utama">
            <Calculator size={14} aria-hidden="true" />
            Kalkulator Cicilan Cepat
          </p>
          <h2 id="j-kalkulator" className="mt-1 text-base font-extrabold text-teks">Hitung simulasi kredit untuk pembeli</h2>
          <p className="mt-2 text-sm text-redup">Tambahkan minimal satu mobil terlebih dahulu agar Anda bisa langsung menghitung cicilan dan menyalin penawaran di sini.</p>
        </div>
        <Link href="/mobil/baru" className="tombol tombol-utama mt-5 w-fit">
          <Plus size={15} aria-hidden="true" />
          Tambah mobil pertama
        </Link>
      </section>
    );
  }

  const uangMuka = bulatkanRibuan((unit.harga * persenDp) / 100);
  const simulasi = tabelSimulasi(unit.harga, uangMuka, bunga);

  const salin = async () => {
    const teks = teksPenawaranKredit(unit.nama, unit.harga, uangMuka, bunga);
    try {
      await navigator.clipboard.writeText(teks);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 2000);
    } catch {
      /* abaikan bila clipboard diblokir */
    }
  };

  return (
    <section className="kartu flex min-w-0 flex-col p-5" aria-labelledby="j-kalkulator">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-utama">
            <Calculator size={14} aria-hidden="true" />
            Kalkulator Cicilan Cepat
          </p>
          <h2 id="j-kalkulator" className="mt-0.5 text-base font-extrabold text-teks">Bunga showroom {persen(bunga)} / tahun</h2>
        </div>
        <button type="button" onClick={salin} className="tombol py-1.5 text-xs">
          {tersalin ? <Check size={14} className="text-utama" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {tersalin ? "Penawaran tersalin" : "Salin penawaran"}
        </button>
      </div>

      <div className="mt-4 space-y-3.5">
        <div>
          <label htmlFor="pilih-unit-kalkulator" className="label">Pilih unit mobil</label>
          <select
            id="pilih-unit-kalkulator"
            value={unit.id}
            onChange={(e) => setIdDipilih(Number(e.target.value))}
            className="masukan text-sm font-semibold"
          >
            {mobil.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nama} — {formatRupiah(m.harga)}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-garis bg-latar/70 p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label htmlFor="geser-dp" className="font-semibold text-redup">Uang muka ({persenDp}%)</label>
            <span className="font-extrabold text-teks">{formatRupiah(uangMuka)}</span>
          </div>
          <input
            id="geser-dp"
            type="range"
            min={10}
            max={50}
            step={5}
            value={persenDp}
            onChange={(e) => setPersenDp(Number(e.target.value))}
            className="mt-2 h-2 w-full cursor-pointer accent-[#D99B38]"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex gap-1">
              {PILIHAN_DP.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPersenDp(p)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition-colors ${
                    persenDp === p ? "bg-gelap text-[#EAB44D]" : "border border-garis bg-panel text-redup hover:text-teks"
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
            <span className="text-[11px] text-samar">Pokok: {formatRupiah(unit.harga - uangMuka)}</span>
          </div>
        </div>

        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-5" aria-label="Pilihan cicilan per bulan">
          {simulasi.map((s) => {
            const favorit = s.tahun === 3 || s.tahun === 5;
            return (
              <li
                key={s.tahun}
                className={`rounded-xl border p-2 text-center ${
                  favorit ? "border-emas-garis bg-emas-muda/70" : "border-garis bg-panel"
                }`}
              >
                <p className={`text-[10px] font-bold uppercase ${favorit ? "text-[#9A6314]" : "text-samar"}`}>{s.tahun} thn</p>
                <p className="mt-1 text-xs font-extrabold tracking-tight text-teks">
                  {(s.cicilan / 1_000_000).toFixed(1).replace(".", ",")} jt
                </p>
                <p className="text-[9.5px] text-samar">/bln</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
