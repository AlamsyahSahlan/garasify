"use client";

import { useState } from "react";
import Image from "next/image";
import { Building2, Calculator, Check, Clapperboard, Copy, MessagesSquare, Play, Sparkles } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { bulatkanRibuan, tabelSimulasi } from "@/lib/kredit";
import { NAMA_APLIKASI } from "@/lib/merek";

type TabPratinjau = "kantor" | "simulasi" | "video";

const MOBIL_CONTOH = [
  { id: "avanza", nama: "Toyota Avanza 1.5 G 2022", harga: 228_000_000, transmisi: "Matic · 28.000 km · Putih" },
  { id: "brio", nama: "Honda Brio Satya E 2020", harga: 158_000_000, transmisi: "Matic · 41.000 km · Abu-abu" },
  { id: "xpander", nama: "Mitsubishi Xpander Ultimate 2021", harga: 245_000_000, transmisi: "Matic · 34.000 km · Hitam" },
] as const;

const PERTANYAAN_CONTOH = [
  {
    id: "ada",
    tanya: "Mobil ini masih tersedia?",
    agen: "Dimas · Layanan Pembeli",
    jawab: "Masih tersedia, Bapak/Ibu. Unit siap dilihat di showroom hari ini pukul 08.00–17.00 WITA. Berikut video iklan dan rincian unitnya.",
  },
  {
    id: "dalam",
    tanya: "Boleh kirim video kabin dalamnya?",
    agen: "Dimas · Layanan Pembeli",
    jawab: "Baik, Bapak/Ibu. Berikut 2 klip asli bagian interior dan dasbor mobil dari stok showroom kami.",
  },
  {
    id: "jadwal",
    tanya: "Bisa lihat unit besok jam 10 pagi?",
    agen: "Sinta · Tindak Lanjut",
    jawab: "Jadwal kunjungan Bapak/Ibu besok pukul 10.00 WITA sudah tercatat. Kami akan mengirimkan pengingat dan titik lokasi showroom.",
  },
] as const;

const CAPTION_CONTOH = `DIJUAL CEPAT · Toyota Avanza 1.5 G Matic 2022
Warna Putih · Jarak tempuh 28.000 km · Pajak aktif

- Mesin halus, kabin bersih terawat, surat lengkap
- Bisa tukar tambah dan kredit tenor 1–5 tahun
- Harga: Rp 228.000.000 (simulasi uang muka mulai 20%)

Tanya langsung 24 jam lewat katalog & bot Telegram showroom.`;

const INFO_RUANG = [
  { nama: "Rara", peran: "Studio Promosi", status: "Merakit video 9:16 & teks iklan" },
  { nama: "Dimas", peran: "Layanan Pembeli", status: "Membalas chat Telegram 24 jam" },
  { nama: "Fajar", peran: "Simulasi Kredit", status: "Menghitung cicilan 1–5 tahun" },
  { nama: "Sinta", peran: "Tindak Lanjut", status: "Mengatur jadwal kunjungan" },
  { nama: "Lia", peran: "Laporan Harian", status: "Menyusun laporan jam 20.00 WITA" },
] as const;

/** Panggung Pratinjau Interaktif di Hero Beranda: pengunjung bisa klik ganti tab dan langsung mencoba fitur utama. */
export function PratinjauBeranda({ adaTangkapan }: { adaTangkapan: boolean }) {
  const [tab, setTab] = useState<TabPratinjau>("kantor");
  const [mobilIdx, setMobilIdx] = useState(0);
  const [persenDp, setPersenDp] = useState(20);
  const [tanyaId, setTanyaId] = useState<(typeof PERTANYAAN_CONTOH)[number]["id"]>("ada");
  const [agenSorot, setAgenSorot] = useState(0);
  const [tersalin, setTersalin] = useState(false);

  const unit = MOBIL_CONTOH[mobilIdx]!;
  const uangMuka = bulatkanRibuan((unit.harga * persenDp) / 100);
  const cicilan = tabelSimulasi(unit.harga, uangMuka, 5.5);
  const obrolan = PERTANYAAN_CONTOH.find((p) => p.id === tanyaId) ?? PERTANYAAN_CONTOH[0];
  const ruangAktif = INFO_RUANG[agenSorot]!;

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
    <div className="overflow-hidden rounded-2xl border border-garis bg-panel shadow-[0_24px_64px_-20px_rgba(16,36,29,0.22)]">
      {/* Bilah tab interaktif di bagian atas panggung */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-garis bg-latar/80 px-3 py-2.5 sm:px-4">
        <div role="tablist" aria-label="Pilih pratinjau fitur" className="flex flex-wrap gap-1">
          {(
            [
              ["kantor", "Kantor 3D", Building2],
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
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  aktif
                    ? "bg-utama text-white shadow-xs"
                    : "text-redup hover:bg-panel hover:text-teks"
                }`}
              >
                <Ikon size={13} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-utama-muda px-2.5 py-0.5 text-[11px] font-semibold text-utama sm:inline-flex">
          <span className="size-1.5 animate-pulse rounded-full bg-utama" aria-hidden="true" />
          Interaktif
        </span>
      </div>

      {/* Isi Tab 1: Kantor Virtual 3D */}
      {tab === "kantor" && (
        <div key="tab-kantor" className="animasi-muncul">
          <div className="relative bg-[#F3EEE3]">
            {adaTangkapan ? (
              <Image
                src="/demo/kantor-virtual.png"
                alt={`Tangkapan layar Kantor Virtual 3D ${NAMA_APLIKASI}: lima ruangan agen dan aula showroom mobil`}
                width={1440}
                height={900}
                priority
                className="h-auto w-full"
              />
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center text-sm text-samar">
                Pratinjau Kantor Virtual 3D
              </div>
            )}
          </div>
          <div className="border-t border-garis bg-panel px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {INFO_RUANG.map((r, i) => (
                <button
                  key={r.nama}
                  type="button"
                  onClick={() => setAgenSorot(i)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    agenSorot === i
                      ? "border-utama bg-utama-muda text-utama"
                      : "border-garis bg-latar text-redup hover:text-teks"
                  }`}
                >
                  {r.nama}
                </button>
              ))}
              <span className="ml-auto text-xs text-redup">
                <strong className="text-teks">{ruangAktif.nama} ({ruangAktif.peran}):</strong> {ruangAktif.status}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Isi Tab 2: Coba Simulasi Kredit & Chat Otomatis Langsung */}
      {tab === "simulasi" && (
        <div key="tab-simulasi" className="animasi-muncul grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          {/* Kiri: Kalkulator Kredit Fajar interaktif */}
          <div className="flex flex-col justify-between rounded-xl border border-garis bg-latar/65 p-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-utama">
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
                        ? "border-utama bg-utama text-white"
                        : "border-garis bg-panel text-redup hover:text-teks"
                    }`}
                  >
                    {m.nama.split(" ").slice(0, 2).join(" ")}
                  </button>
                ))}
              </div>
              <div className="mt-3">
                <p className="text-sm font-extrabold text-teks">{unit.nama}</p>
                <p className="text-xs text-samar">{unit.transmisi} · {formatRupiah(unit.harga)}</p>
              </div>
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="beranda-dp" className="font-semibold text-redup">Uang muka ({persenDp}%)</label>
                  <span className="font-extrabold text-utama">{formatRupiah(uangMuka)}</span>
                </div>
                <input
                  id="beranda-dp"
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={persenDp}
                  onChange={(e) => setPersenDp(Number(e.target.value))}
                  className="mt-1.5 h-2 w-full cursor-pointer accent-[#14533E]"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-1.5">
              {cicilan.filter((c) => [1, 3, 5].includes(c.tahun)).map((c) => (
                <div key={c.tahun} className={`rounded-lg border p-2 text-center ${c.tahun === 3 ? "border-utama-garis bg-utama-muda/80" : "border-garis bg-panel"}`}>
                  <p className="text-[10px] font-bold text-samar">{c.tahun} tahun</p>
                  <p className="mt-0.5 text-xs font-extrabold text-teks">{(c.cicilan / 1_000_000).toFixed(1).replace(".", ",")} jt</p>
                  <p className="text-[9.5px] text-samar">/bulan</p>
                </div>
              ))}
            </div>
          </div>

          {/* Kanan: Uji Chat Pembeli + Balasan Otomatis Dimas & Sinta */}
          <div className="flex flex-col justify-between rounded-xl border border-garis bg-latar/65 p-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-utama">
                <MessagesSquare size={13} aria-hidden="true" />
                Balas Chat 24 Jam · Dimas &amp; Sinta
              </p>
              <p className="mt-1 text-xs text-samar">Pilih pertanyaan pembeli di bawah:</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PERTANYAAN_CONTOH.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTanyaId(p.id)}
                    className={`rounded-lg border px-2.5 py-1 text-left text-[11px] font-semibold transition-colors ${
                      tanyaId === p.id
                        ? "border-utama bg-utama-muda text-utama"
                        : "border-garis bg-panel text-redup hover:text-teks"
                    }`}
                  >
                    {p.tanya}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="ml-auto max-w-[88%] rounded-xl rounded-tr-sm border border-garis bg-panel px-3 py-2 text-teks shadow-xs">
                <p className="text-[10px] font-bold text-samar">Calon Pembeli</p>
                <p className="mt-0.5">{obrolan.tanya}</p>
              </div>
              <div className="max-w-[92%] rounded-xl rounded-tl-sm border border-utama-garis bg-utama-muda/90 px-3 py-2 text-teks">
                <p className="inline-flex items-center gap-1 text-[10px] font-bold text-utama">
                  <Sparkles size={10} aria-hidden="true" />
                  {obrolan.agen}
                </p>
                <p className="mt-0.5 leading-relaxed text-redup">{obrolan.jawab}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Isi Tab 3: Pratinjau Video Iklan & Teks Siap Posting dari Rara */}
      {tab === "video" && (
        <div key="tab-video" className="animasi-muncul grid gap-4 p-4 sm:grid-cols-[175px_1fr] sm:p-5">
          {/* Mockup video vertikal 9:16 untuk Reels / TikTok */}
          <div className="relative mx-auto flex aspect-[9/16] w-44 flex-col justify-between overflow-hidden rounded-2xl border border-garis bg-[linear-gradient(160deg,#164F3C_0%,#0B261D_100%)] p-3 text-white shadow-md sm:w-full">
            <div className="flex items-center justify-between text-[10px]">
              <span className="rounded-full bg-white/15 px-2 py-0.5 font-semibold backdrop-blur">9:16 · Reels</span>
              <span className="rounded-full bg-[#E8A449] px-2 py-0.5 font-bold text-[#10241D]">24 dtk</span>
            </div>
            <div className="flex flex-col items-center text-center">
              <span className="inline-flex size-11 items-center justify-center rounded-full bg-white/15 backdrop-blur">
                <Play size={18} className="ml-0.5 fill-white text-white" aria-hidden="true" />
              </span>
              <p className="mt-2.5 text-xs font-extrabold leading-tight">Toyota Avanza 1.5 G 2022</p>
              <p className="mt-0.5 text-[11px] font-bold text-[#F6C775]">Rp 228 juta</p>
            </div>
            <div>
              <div className="h-1 overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-2/3 rounded-full bg-[#F6C775]" />
              </div>
              <p className="mt-1.5 text-[10px] text-white/75">Dirakit otomatis oleh Rara</p>
            </div>
          </div>

          {/* Teks iklan siap salin */}
          <div className="flex flex-col justify-between rounded-xl border border-garis bg-latar/65 p-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-utama">Teks Iklan Siap Pakai</p>
                <button type="button" onClick={salinCaption} className="tombol py-1 text-xs">
                  {tersalin ? <Check size={13} className="text-utama" aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                  {tersalin ? "Tersalin" : "Salin teks"}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                {["OLX", "Facebook Marketplace", "Instagram Reels", "Telegram"].map((k) => (
                  <span key={k} className="rounded-full border border-garis bg-panel px-2 py-0.5 text-redup">{k}</span>
                ))}
              </div>
              <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-garis bg-panel p-3 font-sans text-xs leading-relaxed text-redup">
                {CAPTION_CONTOH}
              </pre>
            </div>
            <p className="mt-3 text-[11px] text-samar">
              Cukup unggah 4–5 klip atau foto dari HP. Rara otomatis membuat video tegak, video mendatar, dan 4 teks iklan sekaligus.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
