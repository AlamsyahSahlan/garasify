"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Box,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Expand,
  Keyboard,
  LayoutGrid,
  RotateCcw,
  Shrink,
  UserRound,
} from "lucide-react";
import AdeganShowroom from "@/components/kantor-3d/adegan";
import {
  PengendaliKantor,
  type DataAgen3D,
  type DataMobil3D,
  type DataTugas3D,
  type ModeKamera,
  type PerintahKamera,
  type TargetKamera,
} from "@/components/kantor-3d/jenis";
import {
  agenTerdekat,
  bacaTombolGerak,
  TAMPILAN_AGEN,
  URUTAN_AGEN,
  type AjakanInteraksi,
  type ArahInput,
  type Titik,
} from "@/lib/kantor-3d";
import type { Agen } from "@/lib/types";

const KUNCI_TAMPILAN = "garasify_kantor_tampilan";

function cekWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function sedangMengetik(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function Tuts({ children }: { children: string }) {
  return (
    <kbd className="inline-flex min-w-5 items-center justify-center rounded-md border border-garis-kuat bg-latar px-1.5 py-0.5 font-mono text-[10px] font-bold text-teks">
      {children}
    </kbd>
  );
}

export type PropsKantorVirtual = {
  agen: DataAgen3D[];
  mobil: DataMobil3D[];
  tugas: DataTugas3D[];
  namaPemain: string;
  namaShowroom: string;
  dipilih: Agen | null;
  daftar: ReactNode;
};

export default function KantorVirtualIsi({
  agen,
  mobil,
  tugas,
  namaPemain,
  namaShowroom,
  dipilih,
  daftar,
}: PropsKantorVirtual) {
  const router = useRouter();
  const wadah = useRef<HTMLDivElement>(null);
  const [kendali] = useState(() => new PengendaliKantor(agen));
  const [webgl] = useState(cekWebGL);
  const [sentuh] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [tiga, setTiga] = useState(() => webgl && localStorage.getItem(KUNCI_TAMPILAN) !== "daftar");
  const [modeKamera, setModeKamera] = useState<ModeKamera>("pemain");
  const [kameraManual, setKameraManual] = useState(false);
  const [perintahKamera, setPerintahKamera] = useState<PerintahKamera>({ id: 1, target: { jenis: "pemain" } });
  const [ajakan, setAjakan] = useState<AjakanInteraksi>(null);
  const [penuh, setPenuh] = useState(false);
  const [konteksHilang, setKonteksHilang] = useState(false);
  const [kunciAdegan, setKunciAdegan] = useState(1);

  useEffect(() => {
    kendali.terapkanAgen(agen);
  }, [agen, kendali]);

  const gerakkanKamera = useCallback((target: TargetKamera) => {
    setKameraManual(false);
    if (target.jenis === "pemain" || target.jenis === "kantor") setModeKamera(target.jenis);
    setPerintahKamera((prev) => ({ id: prev.id + 1, target }));
  }, []);

  const pilihAgen = useCallback(
    (kode: Agen, fokusKamera = false) => {
      if (fokusKamera) gerakkanKamera({ jenis: "agen", kode });
      router.push(`/kantor?agen=${kode}`, { scroll: false });
      window.setTimeout(() => document.getElementById("panel-agen")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 200);
    },
    [router, gerakkanKamera],
  );

  const pilihMobil = useCallback((id: number) => router.push(`/mobil/${id}`), [router]);

  const jalankanInteraksi = useCallback(() => {
    if (kendali.gantiDuduk()) {
      const cek = kendali.cekAjakan();
      setAjakan(cek.nilai);
      return;
    }
    const terdekat = agenTerdekat(kendali.status);
    if (terdekat) pilihAgen(terdekat, false);
  }, [kendali, pilihAgen]);

  useEffect(() => {
    if (!tiga) return;
    const turun = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (dipilih) router.push("/kantor", { scroll: false });
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || sedangMengetik(e.target)) return;
      if (e.code === "KeyE") {
        if (e.repeat) return;
        const adaAksi = kendali.status.pemain.kursiId !== null || agenTerdekat(kendali.status) !== null || ajakan !== null;
        if (adaAksi) {
          e.preventDefault();
          jalankanInteraksi();
        }
        return;
      }
      const arah = bacaTombolGerak(e.code);
      if (!arah) return;
      e.preventDefault();
      kendali.setTombol(arah, true);
    };
    const naik = (e: KeyboardEvent) => {
      const arah = bacaTombolGerak(e.code);
      if (arah) kendali.setTombol(arah, false);
    };
    const lepas = () => kendali.lepasSemua();
    const sembunyi = () => { if (document.hidden) lepas(); };
    window.addEventListener("keydown", turun);
    window.addEventListener("keyup", naik);
    window.addEventListener("blur", lepas);
    document.addEventListener("visibilitychange", sembunyi);
    return () => {
      window.removeEventListener("keydown", turun);
      window.removeEventListener("keyup", naik);
      window.removeEventListener("blur", lepas);
      document.removeEventListener("visibilitychange", sembunyi);
      lepas();
    };
  }, [tiga, dipilih, kendali, router, jalankanInteraksi, ajakan]);

  useEffect(() => {
    const saatPenuh = () => setPenuh(document.fullscreenElement === wadah.current);
    document.addEventListener("fullscreenchange", saatPenuh);
    return () => document.removeEventListener("fullscreenchange", saatPenuh);
  }, []);

  const gantiTampilan = (v: "3d" | "daftar") => {
    setTiga(v === "3d");
    localStorage.setItem(KUNCI_TAMPILAN, v);
  };

  const layarPenuh = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wadah.current?.requestFullscreen?.();
  };

  const tekanSentuh = (arah: ArahInput, aktif: boolean) => () => kendali.setTombol(arah, aktif);

  if (!tiga) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-redup">
            {webgl ? "Menampilkan daftar meja 2D." : "Perangkat ini tidak mendukung tampilan 3D, jadi ruangan agen ditampilkan sebagai daftar."}
          </p>
          {webgl && (
            <button type="button" className="tombol tombol-utama" onClick={() => gantiTampilan("3d")}>
              <Box size={16} aria-hidden="true" />
              Masuk Kantor 3D
            </button>
          )}
        </div>
        {daftar}
      </div>
    );
  }

  const tombolHud =
    "inline-flex items-center gap-1.5 rounded-xl border border-garis bg-panel/92 px-3 py-1.5 text-xs font-semibold text-teks shadow-sm backdrop-blur transition-colors hover:bg-panel";
  const tombolHudAktif =
    "inline-flex items-center gap-1.5 rounded-xl border border-utama bg-utama px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-utama-tua";

  const namaAjakanAgen = ajakan?.jenis === "bicara" ? agen.find((a) => a.kode === ajakan.agen)?.nama : null;

  return (
    <div
      ref={wadah}
      className={`relative overflow-hidden rounded-2xl border border-garis bg-[#F3EEE3] shadow-[0_14px_36px_-16px_rgba(16,36,29,0.2)] ${
        penuh ? "h-dvh rounded-none border-0" : "h-[min(560px,65dvh)] min-h-[420px] sm:h-[min(650px,74dvh)]"
      }`}
    >
      {/* Lapisan 3D dengan z-0 agar label Html 3D tetap berada di bawah tombol HUD. */}
      <div className="absolute inset-0 z-0">
        {konteksHilang ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-latar p-6 text-center">
            <p className="text-sm font-semibold text-teks">Tampilan 3D terputus sementara oleh perangkat grafis.</p>
            <div className="flex gap-2">
              <button type="button" className="tombol tombol-utama" onClick={() => { setKonteksHilang(false); setKunciAdegan((n) => n + 1); }}>
                Muat ulang 3D
              </button>
              <button type="button" className="tombol" onClick={() => gantiTampilan("daftar")}>
                Lihat daftar meja
              </button>
            </div>
          </div>
        ) : (
          <AdeganShowroom
            key={kunciAdegan}
            agen={agen}
            mobil={mobil}
            tugas={tugas}
            namaPemain={namaPemain}
            namaShowroom={namaShowroom}
            dipilih={dipilih}
            kendali={kendali}
            perintahKamera={perintahKamera}
            sentuh={sentuh}
            onKontrolManual={() => setKameraManual(true)}
            onPilihAgen={(k) => pilihAgen(k, false)}
            onPilihMobil={pilihMobil}
            onFokusTitik={(titik: Titik) => gerakkanKamera({ jenis: "titik", titik })}
            onAjakan={setAjakan}
            onKonteksHilang={() => setKonteksHilang(true)}
          />
        )}
      </div>

      {/* Bilah atas: Alur 5 Agen Showroom + Daftar meja & Layar penuh */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
        <nav aria-label="Alur 5 agen showroom" className="pointer-events-auto max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="inline-flex items-center gap-1 rounded-xl border border-garis bg-panel/92 px-2.5 py-1.5 shadow-sm backdrop-blur">
            <span className="hidden pr-1 text-[10px] font-bold uppercase tracking-wider text-samar md:inline">Alur Agen</span>
            <ol className="flex items-center gap-1">
              {URUTAN_AGEN.map((kode, idx) => {
                const d = agen.find((a) => a.kode === kode);
                if (!d) return null;
                const warnaAgen = TAMPILAN_AGEN[kode].baju;
                const terpilih = dipilih === kode;
                return (
                  <li key={kode} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => pilihAgen(kode, true)}
                      title={`Fokus ke ruangan ${d.nama} (${d.peran})`}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-left transition-colors ${
                        d.aktif
                          ? "border-utama bg-utama text-white shadow-xs"
                          : terpilih
                            ? "border-utama bg-utama-muda text-utama"
                            : "border-transparent bg-latar/80 text-teks hover:border-garis hover:bg-panel"
                      }`}
                    >
                      <span
                        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: d.aktif ? "#EAB052" : warnaAgen, color: d.aktif ? "#10241D" : "#FFFFFF" }}
                      >
                        {idx + 1}
                      </span>
                      <span className="leading-tight">
                        <span className="block text-[11px] font-bold">{d.nama}</span>
                        <span className={`hidden text-[9.5px] sm:block ${d.aktif ? "text-white/85" : "text-samar"}`}>
                          {d.aktif ? "Aktif" : d.peran}
                        </span>
                      </span>
                      {(d.aktif || d.tanda) && (
                        <span
                          aria-hidden="true"
                          className={`size-2 shrink-0 rounded-full ${d.aktif ? "animate-pulse bg-[#F2C374]" : "bg-emas"}`}
                        />
                      )}
                    </button>
                    {idx < URUTAN_AGEN.length - 1 && <ArrowRight size={11} aria-hidden="true" className="hidden text-samar sm:block" />}
                  </li>
                );
              })}
            </ol>
          </div>
        </nav>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {kameraManual && (
            <span className="hidden rounded-full border border-utama-garis bg-utama-muda/95 px-2.5 py-1 text-[11px] font-semibold text-utama shadow-xs sm:inline-flex">
              Kamera manual
            </span>
          )}
          <button type="button" onClick={() => gantiTampilan("daftar")} className={tombolHud}>
            <LayoutGrid size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Daftar meja</span>
          </button>
          <button type="button" onClick={layarPenuh} className={tombolHud} aria-label={penuh ? "Keluar dari layar penuh" : "Layar penuh"}>
            {penuh ? <Shrink size={14} aria-hidden="true" /> : <Expand size={14} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Tombol aksi kontekstual (Bicara dengan agen / Duduk / Berdiri) */}
      {ajakan && (
        <button
          type="button"
          onClick={jalankanInteraksi}
          className={`absolute z-10 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-utama bg-utama px-4 py-2 text-sm font-semibold text-white shadow-lg transition-transform hover:bg-utama-tua active:scale-95 ${
            sentuh ? "bottom-4 right-4" : "bottom-16 left-1/2 -translate-x-1/2"
          }`}
        >
          {!sentuh && <kbd className="inline-flex size-5 items-center justify-center rounded bg-white/20 font-mono text-[11px] font-bold text-white">E</kbd>}
          {ajakan.jenis === "berdiri"
            ? "Berdiri"
            : ajakan.jenis === "duduk"
              ? `Duduk di ${ajakan.label}`
              : `Bicara dengan ${namaAjakanAgen ?? ajakan.agen}`}
        </button>
      )}

      {/* Bilah bawah: Tombol arah HP / Kontrol kamera / Panduan keyboard */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-end justify-between gap-2">
        <div className="pointer-events-auto">
          {sentuh ? (
            <div className="grid grid-cols-3 gap-1" aria-label="Tombol arah">
              {(
                [
                  ["maju", ChevronUp, "col-start-2"],
                  ["kiri", ChevronLeft, "col-start-1 row-start-2"],
                  ["mundur", ChevronDown, "col-start-2 row-start-2"],
                  ["kanan", ChevronRight, "col-start-3 row-start-2"],
                ] as const
              ).map(([arah, Ikon, letak]) => (
                <button
                  key={arah}
                  type="button"
                  aria-label={`Jalan ${arah}`}
                  className={`${letak} flex size-11 touch-none select-none items-center justify-center rounded-xl border border-garis bg-panel/92 text-teks shadow-sm active:border-utama active:bg-utama active:text-white`}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    tekanSentuh(arah, true)();
                  }}
                  onPointerUp={tekanSentuh(arah, false)}
                  onPointerCancel={tekanSentuh(arah, false)}
                  onLostPointerCapture={tekanSentuh(arah, false)}
                >
                  <Ikon size={20} aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <details className="rounded-xl border border-garis bg-panel/92 text-xs text-redup shadow-sm backdrop-blur">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-1.5 font-semibold text-teks">
                <Keyboard size={14} aria-hidden="true" className="text-utama" />
                Kontrol keyboard
              </summary>
              <ul className="space-y-1.5 border-t border-garis px-3 py-2.5 text-[11px]">
                <li className="flex items-center gap-1.5"><Tuts>W</Tuts><Tuts>A</Tuts><Tuts>S</Tuts><Tuts>D</Tuts> / panah: jalan searah kamera</li>
                <li>Klik lantai: jalan otomatis ke titik itu</li>
                <li className="flex items-center gap-1.5"><Tuts>E</Tuts> duduk/berdiri di kursi &amp; sofa, atau bicara dengan agen</li>
                <li>Seret mouse: putar kamera · Scroll: zoom hingga orang pertama</li>
                <li className="flex items-center gap-1.5">Klik agen atau mobil · <Tuts>Esc</Tuts> tutup panel</li>
              </ul>
            </details>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5" role="group" aria-label="Mode kamera">
            <button
              type="button"
              aria-pressed={modeKamera === "pemain" && !kameraManual}
              onClick={() => gerakkanKamera({ jenis: "pemain" })}
              className={modeKamera === "pemain" && !kameraManual ? tombolHudAktif : tombolHud}
            >
              <UserRound size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Orang ketiga</span>
            </button>
            <button
              type="button"
              aria-pressed={modeKamera === "kantor" && !kameraManual}
              onClick={() => gerakkanKamera({ jenis: "kantor" })}
              className={modeKamera === "kantor" && !kameraManual ? tombolHudAktif : tombolHud}
            >
              <Building2 size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Seluruh kantor</span>
            </button>
          </div>
          <button
            type="button"
            aria-label="Reset kamera"
            onClick={() => gerakkanKamera({ jenis: modeKamera })}
            className={tombolHud}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span className="hidden md:inline">Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
