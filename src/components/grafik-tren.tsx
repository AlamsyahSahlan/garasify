"use client";

import { useId, useState } from "react";
import { formatTanggal } from "@/lib/waktu";
import type { TitikTrenHarian } from "@/server/kueri";

function jalurHalus(titik: { x: number; y: number }[]): string {
  if (titik.length === 0) return "";
  if (titik.length === 1) return `M ${titik[0]!.x} ${titik[0]!.y}`;
  let d = `M ${titik[0]!.x.toFixed(1)} ${titik[0]!.y.toFixed(1)}`;
  for (let i = 0; i < titik.length - 1; i += 1) {
    const p0 = titik[i]!;
    const p1 = titik[i + 1]!;
    const mx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${mx} ${p0.y.toFixed(1)}, ${mx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

/** Grafik garis mini (sparkline) untuk kartu indikator di Dasbor. */
export function GrafikMini({ nilai, warna = "#14533E" }: { nilai: number[]; warna?: string }) {
  const uid = useId().replace(/:/g, "");
  const w = 120;
  const h = 36;
  const maks = Math.max(2, ...nilai);
  const titik = nilai.map((v, i) => ({
    x: nilai.length > 1 ? (i / (nilai.length - 1)) * (w - 6) + 3 : w / 2,
    y: h - 4 - ((h - 10) * v) / maks,
  }));
  const garis = jalurHalus(titik);
  const area = titik.length ? `${garis} L ${titik[titik.length - 1]!.x.toFixed(1)} ${h} L ${titik[0]!.x.toFixed(1)} ${h} Z` : "";
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-28 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={warna} stopOpacity="0.24" />
          <stop offset="100%" stopColor={warna} stopOpacity="0" />
        </linearGradient>
      </defs>
      {area && <path d={area} fill={`url(#spark-${uid})`} />}
      {garis && <path d={garis} fill="none" stroke={warna} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** Grafik area interaktif 7 hari untuk membandingkan chat masuk dan calon pembeli baru. */
export function GrafikTren({ data }: { data: TitikTrenHarian[] }) {
  const uid = useId().replace(/:/g, "");
  const [sorot, setSorot] = useState<number>(Math.max(0, data.length - 1));

  const lebar = 620;
  const tinggi = 228;
  const kiri = 34;
  const kanan = 28;
  const atas = 18;
  const bawah = 34;
  const areaW = lebar - kiri - kanan;
  const areaH = tinggi - atas - bawah;

  const maks = Math.max(4, ...data.map((d) => Math.max(d.chat, d.lead)));
  const xDari = (i: number) => (data.length > 1 ? kiri + (i / (data.length - 1)) * areaW : kiri + areaW / 2);
  const yDari = (v: number) => atas + areaH - (areaH * v) / maks;

  const titikChat = data.map((d, i) => ({ x: xDari(i), y: yDari(d.chat) }));
  const titikLead = data.map((d, i) => ({ x: xDari(i), y: yDari(d.lead) }));
  const garisChat = jalurHalus(titikChat);
  const garisLead = jalurHalus(titikLead);
  const bawahY = atas + areaH;
  const areaChat = titikChat.length ? `${garisChat} L ${titikChat[titikChat.length - 1]!.x.toFixed(1)} ${bawahY} L ${titikChat[0]!.x.toFixed(1)} ${bawahY} Z` : "";
  const areaLead = titikLead.length ? `${garisLead} L ${titikLead[titikLead.length - 1]!.x.toFixed(1)} ${bawahY} L ${titikLead[0]!.x.toFixed(1)} ${bawahY} Z` : "";

  const aktif = data[sorot] ?? data[data.length - 1];
  const tanggalPendek = (t: string) => formatTanggal(`${t}T12:00:00+08:00`, { pendek: true }).replace(/ \d{4}$/, "");

  return (
    <div>
      {aktif && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-garis bg-latar/70 px-3.5 py-2 text-xs">
          <span className="font-bold text-teks">{formatTanggal(`${aktif.tanggal}T12:00:00+08:00`, { hari: true })}</span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-utama">
              <span className="size-2 rounded-full bg-utama" aria-hidden="true" />
              {aktif.chat} chat masuk
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#995C16]">
              <span className="size-2 rounded-full bg-emas" aria-hidden="true" />
              {aktif.lead} pembeli baru
            </span>
          </div>
        </div>
      )}

      <svg viewBox={`0 0 ${lebar} ${tinggi}`} className="h-auto w-full select-none" role="img" aria-label="Grafik tren 7 hari chat masuk dan calon pembeli baru">
        <defs>
          <linearGradient id={`chat-g-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14533E" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#14533E" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id={`lead-g-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D6822A" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#D6822A" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, Math.round(maks / 2), maks].map((g) => {
          const y = yDari(g);
          return (
            <g key={g}>
              <line x1={kiri} x2={lebar - kanan} y1={y} y2={y} stroke="#E4E1D8" strokeWidth="1" strokeDasharray={g === 0 ? undefined : "4 4"} />
              <text x={kiri - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#79807C">{g}</text>
            </g>
          );
        })}

        {areaChat && <path d={areaChat} fill={`url(#chat-g-${uid})`} />}
        {areaLead && <path d={areaLead} fill={`url(#lead-g-${uid})`} />}
        {garisChat && <path d={garisChat} fill="none" stroke="#14533E" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />}
        {garisLead && <path d={garisLead} fill="none" stroke="#D6822A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}

        {data.map((d, i) => {
          const x = xDari(i);
          const yc = yDari(d.chat);
          const yl = yDari(d.lead);
          const dipilih = i === sorot;
          const lebarKolom = areaW / Math.max(1, data.length);
          return (
            <g key={d.tanggal} className="cursor-pointer" onMouseEnter={() => setSorot(i)} onClick={() => setSorot(i)}>
              <rect x={x - lebarKolom / 2} y={atas} width={lebarKolom} height={areaH + bawah} fill="transparent" />
              {dipilih && <line x1={x} x2={x} y1={atas} y2={bawahY} stroke="#14533E" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 3" />}
              <circle cx={x} cy={yc} r={dipilih ? 5.5 : 3.5} fill="#FFFFFF" stroke="#14533E" strokeWidth={dipilih ? 3 : 2} />
              <circle cx={x} cy={yl} r={dipilih ? 5 : 3} fill="#FFFFFF" stroke="#D6822A" strokeWidth={dipilih ? 2.8 : 2} />
              <text x={x} y={tinggi - 10} textAnchor="middle" fontSize="11" fontWeight={dipilih ? "700" : "500"} fill={dipilih ? "#141716" : "#79807C"}>
                {tanggalPendek(d.tanggal)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
