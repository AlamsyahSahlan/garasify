"use client";

import { useState } from "react";
import { Calculator, Check, Clapperboard, Copy, MessagesSquare, Play, Sparkles, TrendingUp } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { bulatkanRibuan, tabelSimulasi } from "@/lib/kredit";

type TabPratinjau = "showroom" | "simulasi" | "video";

const MOBIL_CONTOH = [
  { id: "xpander", nama: "Mitsubishi Xpander Cross 2022", harga: 278_000_000, transmisi: "Matic · 24.000 km · Putih Mutiara", foto: "/demo/photos/xpander.jpg" },
  { id: "avanza", nama: "Toyota Avanza 1.5 G 2022", harga: 228_000_000, transmisi: "Matic · 28.000 km · Silver", foto: "/demo/photos/avanza.jpg" },
  { id: "hrv", nama: "Honda HR-V E CVT 2021", harga: 265_000_000, transmisi: "Matic · 31.000 km · Abu Metalik", foto: "/demo/photos/hrv.jpg" },
] as const;

const PERTANYAAN_CONTOH = [
  {
    id: "ada",
    tanya: "Unit ini masih tersedia?",
    agen: "Dimas · Layanan Pembeli",
    jawab: "Masih tersedia, Bapak/Ibu. Unit siap dicek di showroom hari ini pukul 08.00–17.00 WITA lengkap dengan buku servis.",
  },
  {
    id: "dalam",
    tanya: "Boleh kirim video kabinnya?",
    agen: "Dimas · Layanan Pembeli",
    jawab: "Baik, Bapak/Ibu. Berikut 2 klip asli bagian interior, dasbor, dan baris belakang unit ini.",
  },
  {
    id: "jadwal",
    tanya: "Jadwalkan lihat besok jam 10?",
    agen: "Sinta · Tindak Lanjut",
    jawab: "Jadwal kunjungan Bapak/Ibu besok pukul 10.00 WITA sudah tercatat. Pengingat lokasi akan kami kirimkan otomatis.",
  },
] as const;

const CAPTION_CONTOH = `DIJUAL · Mitsubishi Xpander Cross Matic 2022
Warna Putih Mutiara · 24.000 km · Pajak panjang

- Mesin responsif, kabin bersih terawat, surat lengkap
- Tersedia tukar tambah & kredit bunga ringan 1–5 tahun
- Harga: Rp 278.000.000 (simulasi uang muka mulai 20%)

Chat otomatis 24 jam lewat katalog web & bot Telegram.`;

/** Panggung Sampul Showroom Mewah (tanpa tangkapan layar menu samping): foto studio mobil + kartu AI melayang + tab coba langsung. */
export function PratinjauBeranda() {
  const [tab, setTab] = useState<TabPratinjau>("showroom");
  const [mobilIdx, setMobilIdx] = useState(0);
  const [persenDp, setPersenDp] = useState(20);
  const [tanyaId, setTanyaId] = useState<(typeof PERTANYAAN_CONTOH)[number]["id"]>("ada");
  const [tersalin, setTersalin] = useState(false);

  const unit = MOBIL_CONTOH[mobilIdx]!;
  const uangMuka = bulatkanRibuan((unit.harga * persenDp) / 100);
  const cicilan = tabelSimulasi(unit.harga, uangMuka, 5.5);
  const cicilan5Thn = cicilan[4]!;
  const obrolan = PERTANYAAN_CONTOH.find((p) => p.id === tanyaId) ?? PERTANYAAN_CONTOH[0];

  const salinCaption = async () => {
    try {
      await navigator.clipboard.writeText(CAPTION_CONTOH);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 1800);
    } catch {
      /* abaikan */
    }
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-[#262B28] bg-[#111312] text-white shadow-[0_32px_80px_-24px_rgba(12,15,14,0.45)]">
      {/* Bilah tab gelap elegan */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151917] px-3.5 py-3 sm:px-4">
        <div role="tablist" aria-label="Pilih pratinjau fitur" className="flex flex-wrap gap-1.5">
          {(
            [
              ["showroom", "Etalase AI", Sparkles],
              ["simulasi", "Coba Kredit & Chat", Calculator],
              ["video", "Video Iklan Rara", Clapperboard],
            ] as const
          ).map(([kode, label, Ikon]) => {
            const aktif = tab === kode;
            return (
              <button
                key={kode}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => setTab(kode)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  aktif
                    ? "bg-[#E5A93C] text-[#111312] font-bold shadow-[0_6px_18px_-6px_rgba(229,169,60,0.6)]"
                    : "text-[#A6ADA9] hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <Ikon size={13} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-[#34D399] sm:inline-flex">
          <span className="size-1.5 animate-pulse rounded-full bg-[#34D399]" aria-hidden="true" />
          5 Agen Aktif
        </span>
      </div>

      {/* Tab 1: Sampul Visual Mobil Studio Mewah + Kartu Melayang AI */}
      {tab === "showroom" && (
        <div key="tab-showroom" className="animasi-muncul relative">
          <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#0C0E0D]">
            <img
              src={unit.foto}
              alt={`${unit.nama} di panggung showroom Garasify`}
              className="size-full object-cover object-center transition-all duration-500"
            />
            {/* Gradasi studio gelap halus agar kartu melayang terbaca tajam */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(12,14,13,0.45)_0%,rgba(12,14,13,0.06)_38%,rgba(12,14,13,0.86)_100%)]" />

            {/* Kartu melayang kanan atas: Rara Video Ready */}
            <div className="absolute right-3.5 top-3.5 flex items-center gap-2 rounded-full border border-white/15 bg-[#111312]/80 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
              <Clapperboard size={13} className="text-[#E5A93C]" aria-hidden="true" />
              <span>Rara · Video Reels 9:16 siap</span>
            </div>

            {/* Kartu melayang kiri atas: Pilih unit pratinjau */}
            <div className="absolute left-3.5 top-3.5 hidden items-center gap-1 rounded-full border border-white/15 bg-[#111312]/75 p-1 backdrop-blur-md sm:flex">
              {MOBIL_CONTOH.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMobilIdx(i)}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${
                    mobilIdx === i ? "bg-[#E5A93C] text-[#111312]" : "text-white/75 hover:text-white"
                  }`}
                >
                  {m.nama.split(" ")[1]}
                </button>
              ))}
            </div>

            {/* Lapisan informasi bawah: Kartu Chat AI + Instrumen Nilai Stok */}
            <div className="absolute inset-x-3.5 bottom-3.5 grid gap-2.5 sm:grid-cols-[1.25fr_0.9fr] sm:items-end">
              <div className="rounded-2xl border border-white/15 bg-[#111312]/82 p-3.5 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#E5A93C]">
                    <span className="size-1.5 rounded-full bg-[#34D399]" aria-hidden="true" />
                    Dimas · Balas otomatis 24 jam
                  </span>
                  <span className="text-[10px] font-semibold text-white/60">Baru saja</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-white">{unit.nama}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-white/75">
                  Tersedia di showroom · {formatRupiah(unit.harga)}. Cicilan 5 tahun mulai{" "}
                  <strong className="text-[#F0B954]">{formatRupiah(cicilan5Thn.cicilan)}/bln</strong>.
                </p>
              </div>

              <div className="hidden rounded-2xl border border-white/15 bg-white/95 p-3.5 text-[#121514] shadow-xl backdrop-blur-md sm:block">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#7C827E]">
                  <span>Nilai Stok Aktif</span>
                  <TrendingUp size={12} className="text-[#14533E]" aria-hidden="true" />
                </div>
                <p className="mt-1 text-lg font-extrabold tracking-tight text-[#121514]">Rp 1,8 Miliar</p>
                <div className="mt-2 flex gap-[2px]" aria-hidden="true">
                  {Array.from({ length: 14 }, (_, i) => (
                    <span key={i} className={`h-2.5 flex-1 rounded-[1.5px] ${i < 11 ? "bg-[#D99B38]" : "bg-[#E6E4DC]"}`} />
                  ))}
                </div>
                <p className="mt-1.5 text-[10px] font-semibold text-[#4E5451]">Kantor 3D · Dasbor · Telegram</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Coba Simulasi Kredit & Chat Otomatis Langsung */}
      {tab === "simulasi" && (
        <div key="tab-simulasi" className="animasi-muncul grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#181C1A] p-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E5A93C]">
                <Calculator size={13} aria-hidden="true" />
                Simulasi Langsung · Fajar
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {MOBIL_CONTOH.map((m, i) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMobilIdx(i)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      mobilIdx === i
                        ? "border-[#E5A93C] bg-[#E5A93C] text-[#111312]"
                        : "border-white/10 bg-white/[0.04] text-white/75 hover:text-white"
                    }`}
                  >
                    {m.nama.split(" ")[1]}
                  </button>
                ))}
              </div>
              <div className="mt-3">
                <p className="text-sm font-extrabold text-white">{unit.nama}</p>
                <p className="text-xs text-[#9BA29E]">{unit.transmisi} · {formatRupiah(unit.harga)}</p>
              </div>
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="beranda-dp" className="font-semibold text-white/80">Uang muka ({persenDp}%)</label>
                  <span className="font-extrabold text-[#F0B954]">{formatRupiah(uangMuka)}</span>
                </div>
                <input
                  id="beranda-dp"
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={persenDp}
                  onChange={(e) => setPersenDp(Number(e.target.value))}
                  className="mt-1.5 h-2 w-full cursor-pointer accent-[#E5A93C]"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-1.5">
              {cicilan.filter((c) => [1, 3, 5].includes(c.tahun)).map((c) => (
                <div key={c.tahun} className={`rounded-xl border p-2 text-center ${c.tahun === 3 ? "border-[#E5A93C]/60 bg-[#E5A93C]/12" : "border-white/10 bg-white/[0.03]"}`}>
                  <p className="text-[10px] font-bold text-[#9BA29E]">{c.tahun} tahun</p>
                  <p className="mt-0.5 text-xs font-extrabold text-white">{(c.cicilan / 1_000_000).toFixed(1).replace(".", ",")} jt</p>
                  <p className="text-[9.5px] text-[#9BA29E]">/bulan</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#181C1A] p-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
                <MessagesSquare size={13} aria-hidden="true" />
                Balas Chat 24 Jam · Dimas &amp; Sinta
              </p>
              <p className="mt-1 text-xs text-[#9BA29E]">Klik contoh pertanyaan pembeli:</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PERTANYAAN_CONTOH.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTanyaId(p.id)}
                    className={`rounded-lg border px-2.5 py-1 text-left text-[11px] font-semibold transition-colors ${
                      tanyaId === p.id
                        ? "border-[#34D399]/60 bg-[#34D399]/15 text-[#34D399]"
                        : "border-white/10 bg-white/[0.04] text-white/75 hover:text-white"
                    }`}
                  >
                    {p.tanya}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="ml-auto max-w-[88%] rounded-xl rounded-tr-sm border border-white/10 bg-white/10 px-3 py-2 text-white">
                <p className="text-[10px] font-bold text-white/60">Calon Pembeli</p>
                <p className="mt-0.5">{obrolan.tanya}</p>
              </div>
              <div className="max-w-[92%] rounded-xl rounded-tl-sm border border-[#E5A93C]/35 bg-[#E5A93C]/12 px-3 py-2 text-white">
                <p className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F0B954]">
                  <Sparkles size={10} aria-hidden="true" />
                  {obrolan.agen}
                </p>
                <p className="mt-0.5 leading-relaxed text-white/85">{obrolan.jawab}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Pratinjau Video Iklan & Teks Siap Posting dari Rara (memakai foto asli mobil di bingkai Reels!) */}
      {tab === "video" && (
        <div key="tab-video" className="animasi-muncul grid gap-4 p-4 sm:grid-cols-[175px_1fr] sm:p-5">
          <div className="relative mx-auto flex aspect-[9/16] w-44 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E0D] p-3 text-white shadow-lg sm:w-full">
            <img src={unit.foto} alt="" className="absolute inset-0 size-full object-cover opacity-55" />
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,14,13,0.7)_0%,rgba(12,14,13,0.15)_45%,rgba(12,14,13,0.92)_100%)]" />
            <div className="relative flex items-center justify-between text-[10px]">
              <span className="rounded-full bg-black/55 px-2 py-0.5 font-semibold backdrop-blur">9:16 · Reels</span>
              <span className="rounded-full bg-[#E5A93C] px-2 py-0.5 font-bold text-[#111312]">24 dtk</span>
            </div>
            <div className="relative flex flex-col items-center text-center">
              <span className="inline-flex size-11 items-center justify-center rounded-full border border-white/25 bg-black/45 backdrop-blur">
                <Play size={18} className="ml-0.5 fill-white text-white" aria-hidden="true" />
              </span>
              <p className="mt-2.5 text-xs font-extrabold leading-tight">{unit.nama}</p>
              <p className="mt-0.5 text-[11px] font-bold text-[#F0B954]">{formatRupiah(unit.harga)}</p>
            </div>
            <div className="relative">
              <div className="h-1 overflow-hidden rounded-full bg-white/25">
                <div className="h-full w-2/3 rounded-full bg-[#E5A93C]" />
              </div>
              <p className="mt-1.5 text-[10px] text-white/80">Dirakit otomatis oleh Rara</p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#181C1A] p-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#E5A93C]">Teks Iklan Siap Pakai</p>
                <button
                  type="button"
                  onClick={salinCaption}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/15"
                >
                  {tersalin ? <Check size={13} className="text-[#34D399]" aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                  {tersalin ? "Tersalin" : "Salin teks"}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                {["OLX", "Facebook Marketplace", "Instagram Reels", "Telegram"].map((k) => (
                  <span key={k} className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-white/75">{k}</span>
                ))}
              </div>
              <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-white/10 bg-[#111312] p-3 font-sans text-xs leading-relaxed text-white/85">
                {CAPTION_CONTOH}
              </pre>
            </div>
            <p className="mt-3 text-[11px] text-[#9BA29E]">
              Unggah 4–5 klip atau foto dari HP. Rara otomatis membuat video tegak, mendatar, dan 4 teks iklan sekaligus.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
