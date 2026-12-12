"use client";

import { useId, useState } from "react";
import { formatTanggalKalender } from "@/lib/waktu";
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

/** Grafik area interaktif 7 hari: chat masuk (emerald) dan calon pembeli baru (emas). */
export function GrafikTren({ data }: { data: TitikTrenHarian[] }) {
  const uid = useId().replace(/:/g, "");
  const [sorot, setSorot] = useState<number>(Math.max(0, data.length - 1));

  const lebar = 560;
  const tinggi = 216;
  const kiri = 30;
  const kanan = 26;
  const atas = 18;
  const bawah = 32;
  const areaW = lebar - kiri - kanan;
  const areaH = tinggi - atas - bawah;

  const warnaChat = "#A9843F";
  const warnaLead = "#55575D";
  const teksLead = "#9A6512";
  const warnaGaris = "#E3E8E5";
  const warnaSumbu = "#7A8680";
  const warnaAktif = "#16171A";
  const isiTitik = "#FFFFFF";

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
  const labelHari = (t: string) => {
    // Tanggal kalender showroom (sudah dihitung menurut zona showroom di server), jadi cukup dibaca sebagai UTC.
    const nama = new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" }).format(new Date(`${t}T12:00:00Z`));
    const tgl = t.slice(8, 10).replace(/^0/, "");
    return `${nama} ${tgl}`;
  };

  return (
    <div>
      {aktif && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-garis bg-latar px-3 py-2 text-xs text-teks">
          <span className="font-semibold">{formatTanggalKalender(aktif.tanggal, { hari: true })}</span>
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: warnaChat }}>
              <span className="size-2 rounded-full" style={{ backgroundColor: warnaChat }} aria-hidden="true" />
              {aktif.chat} chat
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: teksLead }}>
              <span className="size-2 rounded-full" style={{ backgroundColor: warnaLead }} aria-hidden="true" />
              {aktif.lead} pembeli
            </span>
          </div>
        </div>
      )}

      <svg viewBox={`0 0 ${lebar} ${tinggi}`} className="h-auto w-full select-none" role="img" aria-label="Grafik tren 7 hari chat masuk dan calon pembeli baru">
        <defs>
          <linearGradient id={`chat-g-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={warnaChat} stopOpacity="0.18" />
            <stop offset="100%" stopColor={warnaChat} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`lead-g-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={warnaLead} stopOpacity="0.1" />
            <stop offset="100%" stopColor={warnaLead} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, Math.round(maks / 2), maks].map((g) => {
          const y = yDari(g);
          return (
            <g key={g}>
              <line x1={kiri} x2={lebar - kanan} y1={y} y2={y} stroke={warnaGaris} strokeWidth="1" strokeDasharray={g === 0 ? undefined : "4 4"} />
              <text x={kiri - 8} y={y + 4} textAnchor="end" fontSize="11" fill={warnaSumbu}>{g}</text>
            </g>
          );
        })}

        {areaChat && <path d={areaChat} fill={`url(#chat-g-${uid})`} />}
        {areaLead && <path d={areaLead} fill={`url(#lead-g-${uid})`} />}
        {garisChat && <path d={garisChat} fill="none" stroke={warnaChat} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
        {garisLead && <path d={garisLead} fill="none" stroke={warnaLead} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}

        {data.map((d, i) => {
          const x = xDari(i);
          const yc = yDari(d.chat);
          const yl = yDari(d.lead);
          const dipilih = i === sorot;
          const lebarKolom = areaW / Math.max(1, data.length);
          return (
            <g key={d.tanggal} className="cursor-pointer" onMouseEnter={() => setSorot(i)} onClick={() => setSorot(i)}>
              <rect x={x - lebarKolom / 2} y={atas} width={lebarKolom} height={areaH + bawah} fill="transparent" />
              {dipilih && <line x1={x} x2={x} y1={atas} y2={bawahY} stroke={warnaAktif} strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="3 3" />}
              <circle cx={x} cy={yc} r={dipilih ? 5.5 : 3.2} fill={isiTitik} stroke={warnaChat} strokeWidth={dipilih ? 3 : 2} />
              <circle cx={x} cy={yl} r={dipilih ? 5 : 2.8} fill={isiTitik} stroke={warnaLead} strokeWidth={dipilih ? 2.6 : 1.8} />
              <text x={x} y={tinggi - 8} textAnchor="middle" fontSize="10.5" fontWeight={dipilih ? "700" : "500"} fill={dipilih ? warnaAktif : warnaSumbu}>
                {labelHari(d.tanggal)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
