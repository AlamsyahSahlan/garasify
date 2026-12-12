"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Expand, LayoutGrid, Shrink, Box, UserRound } from "lucide-react";
import { bacaTombol, type TombolGerak } from "@/lib/kantor-3d";
import type { Agen } from "@/lib/types";
import { PengendaliKantor, type DataAgen3D, type DataMobil3D, type ModeKamera } from "@/components/kantor-3d/jenis";

const Adegan = dynamic(() => import("@/components/kantor-3d/adegan"), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-sm font-semibold text-samar">Memuat kantor 3D...</p>,
});

function webglTersedia() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

function Tuts({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-b-2 border-teks bg-panel px-1 font-mono text-[10px] font-bold">{children}</kbd>;
}

export type PropsKantorVirtual = {
  agen: DataAgen3D[];
  mobil: DataMobil3D[];
  namaPemain: string;
  dipilih: Agen | null;
  /** Tampilan daftar meja biasa (dirender server), dipakai bila 3D dimatikan atau tidak didukung. */
  daftar: React.ReactNode;
};

export default function KantorVirtualIsi({ agen, mobil, namaPemain, dipilih, daftar }: PropsKantorVirtual) {
  const router = useRouter();
  // Komponen ini hanya dirender di browser (ssr: false), jadi aman membaca localStorage dan WebGL saat inisialisasi.
  const [tampilan, setTampilan] = useState<"3d" | "daftar">(() => (localStorage.getItem("kantor_tampilan") === "daftar" ? "daftar" : "3d"));
  const [webgl] = useState(webglTersedia);
  const [sentuh] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [mode, setMode] = useState<ModeKamera>("ikuti");
  const [dekat, setDekat] = useState<Agen | null>(null);
  const [penuh, setPenuh] = useState(false);
  const wadah = useRef<HTMLDivElement>(null);
  const [kendali] = useState(() => new PengendaliKantor());
  const dipilihRef = useRef(dipilih);
  const tiga = tampilan === "3d" && webgl;

  const pilihAgen = useCallback((kode: Agen) => router.push(`/kantor?agen=${kode}`, { scroll: false }), [router]);
  const pilihMobil = useCallback((id: number) => router.push(`/mobil/${id}`), [router]);

  useEffect(() => {
    dipilihRef.current = dipilih;
    // Di layar sempit panel agen ada di bawah kantor 3D; gulir agar terlihat.
    if (dipilih && window.innerWidth < 1280) document.getElementById("panel-agen")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [dipilih]);

  useEffect(() => {
    if (!tiga) return;
    const abaikan = (e: KeyboardEvent) => e.ctrlKey || e.metaKey || e.altKey
      || (e.target instanceof HTMLElement && (e.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)));
    const terlihat = () => {
      const r = wadah.current?.getBoundingClientRect();
      return !!r && r.bottom > 120 && r.top < window.innerHeight - 120;
    };
    const turun = (e: KeyboardEvent) => {
      if (abaikan(e)) return;
      if (e.key === "Escape" && dipilihRef.current) {
        router.push("/kantor", { scroll: false });
        return;
      }
      const t = bacaTombol(e.key);
      if (!t || !terlihat()) return;
      e.preventDefault();
      if (t === "bicara") {
        if (!e.repeat && kendali.dekat) pilihAgen(kendali.dekat);
        return;
      }
      kendali.setTombol(t, true);
    };
    const naik = (e: KeyboardEvent) => {
      const t = bacaTombol(e.key);
      if (t && t !== "bicara") kendali.setTombol(t, false);
    };
    const lepas = () => kendali.lepasSemua();
    const layar = () => setPenuh(document.fullscreenElement === wadah.current);
    window.addEventListener("keydown", turun);
    window.addEventListener("keyup", naik);
    window.addEventListener("blur", lepas);
    document.addEventListener("visibilitychange", lepas);
    document.addEventListener("fullscreenchange", layar);
    return () => {
      window.removeEventListener("keydown", turun);
      window.removeEventListener("keyup", naik);
      window.removeEventListener("blur", lepas);
      document.removeEventListener("visibilitychange", lepas);
      document.removeEventListener("fullscreenchange", layar);
      lepas();
    };
  }, [tiga, pilihAgen, router, kendali]);

  const gantiTampilan = (t: "3d" | "daftar") => {
    localStorage.setItem("kantor_tampilan", t);
    setTampilan(t);
  };
  const gantiMode = (m: ModeKamera) => {
    kendali.setMode(m);
    setMode(m);
  };
  const layarPenuh = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wadah.current?.requestFullscreen();
  };
  const tekan = (arah: keyof TombolGerak, nilai: boolean) => () => kendali.setTombol(arah, nilai);
  const namaDekat = agen.find((a) => a.kode === dekat)?.nama;

  if (!tiga) {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-redup">{webgl ? "Tampilan daftar meja." : "Perangkat ini tidak mendukung tampilan 3D, jadi meja agen ditampilkan sebagai daftar."}</p>
          {webgl && <button type="button" className="tombol tombol-utama" onClick={() => gantiTampilan("3d")}><Box size={16} aria-hidden="true" />Masuk kantor 3D</button>}
        </div>
        {daftar}
      </div>
    );
  }

  const tombolHud = "inline-flex items-center gap-1.5 rounded-lg border-2 border-teks px-2.5 py-1.5 text-xs font-bold shadow-[2px_2px_0_#17140F] transition-transform active:translate-y-px";
  return (
    <div ref={wadah} className={`relative overflow-hidden rounded-k border-2 border-teks bg-latar shadow-[6px_6px_0_#17140F] ${penuh ? "h-dvh rounded-none" : "h-[min(620px,72dvh)] min-h-[420px]"}`}>
      {/* Lapisan sendiri agar label 3D (z-index) tidak menutupi tombol layar. */}
      <div className="absolute inset-0 z-0">
        <Adegan agen={agen} mobil={mobil} namaPemain={namaPemain} dipilih={dipilih} mode={mode} kendali={kendali}
          onPilihAgen={pilihAgen} onPilihMobil={pilihMobil} onDekat={setDekat} />
      </div>

      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex gap-1.5" role="group" aria-label="Mode kamera">
          <button type="button" aria-pressed={mode === "ikuti"} onClick={() => gantiMode("ikuti")} className={`${tombolHud} ${mode === "ikuti" ? "bg-oranye" : "bg-panel"}`}>
            <UserRound size={14} aria-hidden="true" />Ikuti pemain
          </button>
          <button type="button" aria-pressed={mode === "kantor"} onClick={() => gantiMode("kantor")} className={`${tombolHud} ${mode === "kantor" ? "bg-oranye" : "bg-panel"}`}>
            <Building2 size={14} aria-hidden="true" />Seluruh kantor
          </button>
        </div>
        <div className="pointer-events-auto flex gap-1.5">
          <button type="button" onClick={() => gantiTampilan("daftar")} className={`${tombolHud} bg-panel`}><LayoutGrid size={14} aria-hidden="true" />Daftar meja</button>
          <button type="button" onClick={layarPenuh} className={`${tombolHud} bg-panel`} aria-label={penuh ? "Keluar dari layar penuh" : "Layar penuh"}>
            {penuh ? <Shrink size={14} aria-hidden="true" /> : <Expand size={14} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {dekat && namaDekat && (
        <button type="button" onClick={() => pilihAgen(dekat)}
          className={`${tombolHud} absolute whitespace-nowrap bg-oranye px-4 py-2 text-sm ${sentuh ? "bottom-4 right-4" : "bottom-14 left-1/2 -translate-x-1/2"}`}>
          {!sentuh && <Tuts>E</Tuts>}Bicara dengan {namaDekat}
        </button>
      )}

      {sentuh ? (
        <div className="absolute bottom-4 left-4 grid grid-cols-3 gap-1" aria-label="Tombol arah">
          {([["maju", ChevronUp, "col-start-2"], ["kiri", ChevronLeft, "col-start-1 row-start-2"], ["mundur", ChevronDown, "col-start-2 row-start-2"], ["kanan", ChevronRight, "col-start-3 row-start-2"]] as const).map(([arah, Ikon, letak]) => (
            <button key={arah} type="button" aria-label={`Jalan ${arah}`} className={`${letak} flex size-12 touch-none select-none items-center justify-center rounded-xl border-2 border-teks bg-panel/90 shadow-[2px_2px_0_#17140F] active:bg-oranye`}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); tekan(arah, true)(); }}
              onPointerUp={tekan(arah, false)} onPointerCancel={tekan(arah, false)} onLostPointerCapture={tekan(arah, false)}>
              <Ikon size={22} aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : (
        <p className="pointer-events-none absolute bottom-3 left-3 hidden flex-wrap items-center gap-1 rounded-lg border border-garis bg-panel/90 px-2 py-1 text-[11px] font-semibold text-redup md:flex">
          <Tuts>W</Tuts><Tuts>A</Tuts><Tuts>S</Tuts><Tuts>D</Tuts> jalan · seret: putar kamera · scroll: zoom · <Tuts>E</Tuts> bicara · klik agen atau mobil
        </p>
      )}
    </div>
  );
}
