"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { AdaptiveDpr, Html, useCursor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { NeutralToneMapping, type Group, type Mesh } from "three";
import {
  AWAL_PEMAIN,
  KURSI_DARI_ID,
  rintanganPemain,
  TAMPILAN_AGEN,
  TAMPILAN_PEMAIN,
  URUTAN_AGEN,
  type AjakanInteraksi,
  type KondisiAgen,
  type Titik,
} from "@/lib/kantor-3d";
import type { Agen } from "@/lib/types";
import { FigurAvatar, TINGGI_BERDIRI, TINGGI_DUDUK, type PoseFigur } from "@/components/kantor-3d/avatar";
import { bersihkanSumberBalok } from "@/components/kantor-3d/balok";
import { FurniturShowroom } from "@/components/kantor-3d/furnitur";
import { PengaturKamera } from "@/components/kantor-3d/kamera";
import { LingkunganShowroom } from "@/components/kantor-3d/lingkungan";
import type { DataAgen3D, DataMobil3D, DataTugas3D, PengendaliKantor, PerintahKamera } from "@/components/kantor-3d/jenis";

const RINTANGAN = rintanganPemain();
const WARNA_LANGIT = "#F3EEE3";
const LingkunganStatis = memo(LingkunganShowroom);

function poseUntukAgen(agen: KondisiAgen, aktif: boolean): PoseFigur {
  if (agen.berjalan) return "jalan";
  if (agen.menyapa) return "angkat-tangan";
  if (agen.lokasi === "meja") return aktif ? "ketik" : "duduk";
  return agen.dudukSantai ? "duduk" : "berdiri";
}

function sedangDuduk(agen: KondisiAgen): boolean {
  return !agen.berjalan && !agen.menyapa && (agen.lokasi === "meja" || agen.dudukSantai);
}

/** Avatar agen otonom: jalan-jalan di ruangannya saat siaga, duduk mengetik saat bekerja, dan melambai menyapa di pintu. */
function AvatarAgen3D({
  data,
  dipilih,
  kendali,
  onPilih,
}: {
  data: DataAgen3D;
  dipilih: boolean;
  kendali: PengendaliKantor;
  onPilih: (k: Agen) => void;
}) {
  const tampilan = TAMPILAN_AGEN[data.kode];
  const grupRef = useRef<Group>(null);
  const cincinRef = useRef<Group>(null);
  const penandaRef = useRef<Mesh>(null);
  const poseRef = useRef<PoseFigur>("berdiri");
  const menetapRef = useRef(false);
  const [sorot, setSorot] = useState(false);
  const [menyapaLayar, setMenyapaLayar] = useState(false);
  const menyapaTerakhir = useRef(false);
  useCursor(sorot);

  useFrame((state, dt) => {
    const dtAman = Math.min(dt, 0.1);
    kendali.majukanAgen(data.kode, dtAman);
    const agen = kendali.status.agen[data.kode];
    const t = state.clock.elapsedTime;

    const g = grupRef.current;
    if (g) {
      const targetY = sedangDuduk(agen) ? TINGGI_DUDUK : TINGGI_BERDIRI;
      g.position.x = agen.posisi.x;
      g.position.z = agen.posisi.z;
      g.rotation.y = agen.arah;
      if (menetapRef.current) {
        g.position.y += (targetY - g.position.y) * Math.min(1, dtAman * 8);
      } else {
        g.position.y = targetY;
        menetapRef.current = true;
      }
    }

    poseRef.current = poseUntukAgen(agen, data.aktif);

    if (menyapaTerakhir.current !== agen.menyapa) {
      menyapaTerakhir.current = agen.menyapa;
      setMenyapaLayar(agen.menyapa);
    }

    if (cincinRef.current) {
      const denyut = data.aktif ? Math.sin(t * 5) * 0.1 + 0.14 : 0;
      cincinRef.current.scale.setScalar(1 + denyut + (dipilih ? 0.12 : 0));
    }
    if (penandaRef.current) {
      penandaRef.current.position.y = 2.08 + Math.sin(t * 4) * 0.08;
      penandaRef.current.rotation.y = t * 1.8;
    }
  });

  const warnaCincin = data.aktif ? "#C9A35A" : data.tanda ? "#D9822B" : "#9BA09D";
  const balon = data.aktif
    ? data.status
    : menyapaLayar
      ? data.tanda
        ? "Ada yang menunggu persetujuan Anda!"
        : `Halo! Tekan E untuk bicara dengan ${data.nama}.`
      : null;

  return (
    <group ref={grupRef}>
      <group
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onPointerOver={(e) => { e.stopPropagation(); setSorot(true); }}
        onPointerOut={() => setSorot(false)}
        onClick={(e) => { e.stopPropagation(); if (e.delta <= 5) onPilih(data.kode); }}
      >
        <mesh position={[0, 0.7, 0]}>
          <cylinderGeometry args={[0.48, 0.48, 1.6, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <FigurAvatar poseRef={poseRef} tampilan={tampilan} />
      </group>

      <group ref={cincinRef} position={[0, -0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.48, 0.62, 28]} />
          <meshBasicMaterial color={warnaCincin} transparent opacity={data.aktif || dipilih ? 0.95 : 0.65} depthWrite={false} />
        </mesh>
      </group>

      {data.tanda && (
        <mesh ref={penandaRef} position={[0, 2.08, 0]}>
          <octahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial color="#EAB052" emissive="#C9A35A" emissiveIntensity={0.45} />
        </mesh>
      )}

      <Html position={[0, data.tanda ? 2.38 : 1.78, 0]} center distanceFactor={7.6} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <div className="flex flex-col items-center gap-1">
          {balon && (
            <div className={`w-max max-w-52 rounded-lg px-2.5 py-1 text-center text-[11px] font-semibold leading-snug shadow-md ring-1 ${data.aktif ? "bg-[#16171A] text-[#E2C07A] ring-[#C9A35A]/60" : "bg-white/95 text-[#16171A] ring-[#E4E0D7]"}`}>
              {balon}
            </div>
          )}
          <div className={`flex flex-col items-center whitespace-nowrap rounded-md border px-2 py-0.5 shadow-sm backdrop-blur ${dipilih || data.aktif ? "border-utama bg-panel text-teks" : "border-garis bg-panel/92 text-teks"}`}>
            <p className="text-[11px] font-bold leading-tight">{data.nama}</p>
            <p className={`text-[9.5px] font-semibold leading-tight ${data.aktif ? "text-utama" : data.tanda ? "text-emas" : "text-samar"}`}>
              {data.aktif ? "Bekerja di meja" : data.tanda ? "Menunggu Anda" : data.peran}
            </p>
          </div>
        </div>
      </Html>
    </group>
  );
}

/** Avatar pemain: digerakkan lewat WASD/panah atau klik lantai, bisa duduk di kursi/sofa, dan sembunyi saat zoom orang pertama. */
function AvatarPemain3D({
  kendali,
  nama,
  onAjakan,
}: {
  kendali: PengendaliKantor;
  nama: string;
  onAjakan: (a: AjakanInteraksi) => void;
}) {
  const grupRef = useRef<Group>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const poseRef = useRef<PoseFigur>("berdiri");

  useFrame((_, dt) => {
    const dtAman = Math.min(dt, 0.1);
    kendali.majukanPemain(dtAman, RINTANGAN);
    const p = kendali.status.pemain;
    const kursi = p.kursiId === null ? undefined : KURSI_DARI_ID.get(p.kursiId);
    const g = grupRef.current;
    if (g) {
      const targetY = kursi ? TINGGI_DUDUK : TINGGI_BERDIRI;
      g.position.x = p.posisi.x;
      g.position.z = p.posisi.z;
      g.position.y += (targetY - g.position.y) * Math.min(1, dtAman * 10);
      g.rotation.y = p.arah;
      g.visible = !kendali.status.orangPertama;
    }
    if (labelRef.current) {
      labelRef.current.style.display = kendali.status.orangPertama ? "none" : "block";
    }
    poseRef.current = kursi ? (kursi.jenis === "meja" ? "ketik" : "duduk") : p.berjalan ? "jalan" : "berdiri";
    const cek = kendali.cekAjakan();
    if (cek.berubah) onAjakan(cek.nilai);
  });

  return (
    <group ref={grupRef} position={[AWAL_PEMAIN.x, TINGGI_BERDIRI, AWAL_PEMAIN.z]}>
      <FigurAvatar poseRef={poseRef} tampilan={TAMPILAN_PEMAIN} />
      <Html position={[0, 1.66, 0]} center distanceFactor={5.8} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <div ref={labelRef} className="whitespace-nowrap rounded-full border border-utama-garis bg-utama px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
          {nama}
        </div>
      </Html>
    </group>
  );
}

function PemantauWebGL({ onHilang }: { onHilang: () => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const el = gl.domElement;
    const tangani = (e: Event) => {
      e.preventDefault();
      onHilang();
    };
    el.addEventListener("webglcontextlost", tangani);
    return () => el.removeEventListener("webglcontextlost", tangani);
  }, [gl, onHilang]);
  return null;
}

function PembersihBalok() {
  useEffect(() => bersihkanSumberBalok, []);
  return null;
}

export type PropsAdegan = {
  agen: readonly DataAgen3D[];
  mobil: readonly DataMobil3D[];
  tugas: readonly DataTugas3D[];
  namaPemain: string;
  namaShowroom: string;
  dipilih: Agen | null;
  kendali: PengendaliKantor;
  perintahKamera: PerintahKamera;
  sentuh: boolean;
  onKontrolManual: () => void;
  onPilihAgen: (k: Agen) => void;
  onPilihMobil: (id: number) => void;
  onFokusTitik: (t: Titik) => void;
  onAjakan: (a: AjakanInteraksi) => void;
  onKonteksHilang: () => void;
};

export default function AdeganShowroom({
  agen,
  mobil,
  tugas,
  namaPemain,
  namaShowroom,
  dipilih,
  kendali,
  perintahKamera,
  sentuh,
  onKontrolManual,
  onPilihAgen,
  onPilihMobil,
  onFokusTitik,
  onAjakan,
  onKonteksHilang,
}: PropsAdegan) {
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  const klikLantai = useCallback((titik: Titik) => kendali.aturTujuan(titik), [kendali]);

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: [-6, 4.5, 0], fov: 45, near: 0.1, far: 220 }}
      gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
    >
      <color attach="background" args={[WARNA_LANGIT]} />
      <fog attach="fog" args={[WARNA_LANGIT, 48, 115]} />
      <AdaptiveDpr pixelated={false} />
      <PembersihBalok />
      <PemantauWebGL onHilang={onKonteksHilang} />
      <PengaturKamera kendali={kendali} perintah={perintahKamera} onKontrolManual={onKontrolManual} />
      <LingkunganStatis namaShowroom={namaShowroom} onKlikLantai={klikLantai} ukuranBayangan={sentuh ? 1024 : 2048} />
      <FurniturShowroom
        agen={agen}
        mobil={mobil}
        tugas={tugas}
        namaShowroom={namaShowroom}
        onFokus={onFokusTitik}
        onPilihMobil={onPilihMobil}
      />
      {URUTAN_AGEN.map((kode) => {
        const data = agen.find((a) => a.kode === kode);
        if (!data) return null;
        return <AvatarAgen3D key={kode} data={data} dipilih={dipilih === kode} kendali={kendali} onPilih={onPilihAgen} />;
      })}
      <AvatarPemain3D kendali={kendali} nama={namaPemain} onAjakan={onAjakan} />
    </Canvas>
  );
}
