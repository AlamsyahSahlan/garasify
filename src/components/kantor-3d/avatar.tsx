"use client";

import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { TampilanAgen } from "@/lib/kantor-3d";
import { Balok } from "@/components/kantor-3d/balok";

/** Tinggi pinggul saat berdiri dan duduk relatif terhadap lantai. */
export const TINGGI_BERDIRI = 0.6;
export const TINGGI_DUDUK = 0.45;

export type PoseFigur = "berdiri" | "jalan" | "duduk" | "ketik" | "angkat-tangan";

const WARNA_SEPATU = "#22201D";
const WARNA_MATA = "#24201C";
const WARNA_MULUT = "#8C4238";
const WARNA_KACAMATA = "#282623";

type RefBagian = {
  badan: Group | null;
  kepala: Group | null;
  lenganKiri: Group | null;
  lenganKanan: Group | null;
  kakiKiri: Group | null;
  kakiKanan: Group | null;
};

/** Animasi figur dihitung langsung dari waktu agar tidak memicu re-render React setiap frame. */
function terapkanPose(ref: RefBagian, pose: PoseFigur, t: number): void {
  if (ref.lenganKanan) ref.lenganKanan.rotation.z = pose === "angkat-tangan" ? -0.15 : 0;

  if (pose === "angkat-tangan") {
    if (ref.kakiKiri) ref.kakiKiri.rotation.x = 0;
    if (ref.kakiKanan) ref.kakiKanan.rotation.x = 0;
    if (ref.lenganKanan) ref.lenganKanan.rotation.x = -2.65 + Math.sin(t * 5) * 0.14;
    if (ref.lenganKiri) ref.lenganKiri.rotation.x = Math.sin(t * 1.6) * 0.04;
    if (ref.badan) ref.badan.position.y = Math.sin(t * 2) * 0.015;
    if (ref.kepala) ref.kepala.rotation.set(-0.05, 0, 0);
    return;
  }

  if (pose === "jalan") {
    const ayun = Math.sin(t * 7.8);
    if (ref.kakiKiri) ref.kakiKiri.rotation.x = ayun * 0.6;
    if (ref.kakiKanan) ref.kakiKanan.rotation.x = -ayun * 0.6;
    if (ref.lenganKiri) ref.lenganKiri.rotation.x = -ayun * 0.5;
    if (ref.lenganKanan) ref.lenganKanan.rotation.x = ayun * 0.5;
    if (ref.badan) ref.badan.position.y = Math.abs(Math.sin(t * 15.6)) * 0.03;
    if (ref.kepala) ref.kepala.rotation.set(0, 0, 0);
    return;
  }

  if (pose === "duduk" || pose === "ketik") {
    if (ref.kakiKiri) ref.kakiKiri.rotation.x = -Math.PI / 2;
    if (ref.kakiKanan) ref.kakiKanan.rotation.x = -Math.PI / 2;
    if (ref.badan) ref.badan.position.y = Math.sin(t * 2) * 0.01;
    if (pose === "duduk") {
      if (ref.lenganKiri) ref.lenganKiri.rotation.x = -1.05;
      if (ref.lenganKanan) ref.lenganKanan.rotation.x = -1.05;
      if (ref.kepala) ref.kepala.rotation.set(0, Math.sin(t * 0.5) * 0.2, 0);
    } else {
      if (ref.lenganKiri) ref.lenganKiri.rotation.x = -1.1 + Math.sin(t * 14) * 0.08;
      if (ref.lenganKanan) ref.lenganKanan.rotation.x = -1.1 + Math.sin(t * 14 + Math.PI) * 0.08;
      if (ref.kepala) ref.kepala.rotation.set(0.12, 0, 0);
    }
    return;
  }

  if (ref.kakiKiri) ref.kakiKiri.rotation.x = 0;
  if (ref.kakiKanan) ref.kakiKanan.rotation.x = 0;
  if (ref.lenganKiri) ref.lenganKiri.rotation.x = Math.sin(t * 1.6) * 0.04;
  if (ref.lenganKanan) ref.lenganKanan.rotation.x = -Math.sin(t * 1.6) * 0.04;
  if (ref.badan) ref.badan.position.y = Math.sin(t * 2) * 0.015;
  if (ref.kepala) ref.kepala.rotation.set(0, Math.sin(t * 0.7) * 0.22, 0);
}

function Rambut({ gaya, warna }: { gaya: TampilanAgen["gayaRambut"]; warna: string }) {
  const dasar = (
    <>
      <Balok posisi={[0, 0.5, 0]} ukuran={[0.48, 0.1, 0.46]} warna={warna} roughness={0.85} />
      <Balok posisi={[0, 0.43, 0.215]} ukuran={[0.44, 0.08, 0.05]} warna={warna} roughness={0.85} />
      <Balok posisi={[-0.235, 0.34, -0.02]} ukuran={[0.05, 0.24, 0.38]} warna={warna} roughness={0.85} />
      <Balok posisi={[0.235, 0.34, -0.02]} ukuran={[0.05, 0.24, 0.38]} warna={warna} roughness={0.85} />
      <Balok posisi={[0, 0.34, -0.215]} ukuran={[0.48, 0.28, 0.06]} warna={warna} roughness={0.85} />
    </>
  );
  if (gaya === "panjang") {
    return (
      <group>
        {dasar}
        <Balok posisi={[0, 0.08, -0.225]} ukuran={[0.48, 0.68, 0.06]} warna={warna} roughness={0.85} />
        <Balok posisi={[-0.235, 0.12, 0]} ukuran={[0.05, 0.48, 0.3]} warna={warna} roughness={0.85} />
        <Balok posisi={[0.235, 0.12, 0]} ukuran={[0.05, 0.48, 0.3]} warna={warna} roughness={0.85} />
      </group>
    );
  }
  if (gaya === "sanggul") {
    return (
      <group>
        {dasar}
        <mesh position={[0, 0.64, -0.06]} castShadow>
          <sphereGeometry args={[0.14, 12, 10]} />
          <meshStandardMaterial color={warna} roughness={0.85} />
        </mesh>
      </group>
    );
  }
  if (gaya === "runcing") {
    return (
      <group>
        {dasar}
        {[-0.15, -0.05, 0.05, 0.15].map((x, i) => (
          <Balok key={x} posisi={[x, 0.59 + (i % 2) * 0.04, 0]} ukuran={[0.1, 0.13 + (i % 2) * 0.04, 0.34]} warna={warna} roughness={0.85} />
        ))}
      </group>
    );
  }
  if (gaya === "bob") {
    return (
      <group>
        {dasar}
        <Balok posisi={[0, 0.2, -0.225]} ukuran={[0.5, 0.44, 0.06]} warna={warna} roughness={0.85} />
        <Balok posisi={[-0.245, 0.24, 0]} ukuran={[0.05, 0.35, 0.34]} warna={warna} roughness={0.85} />
        <Balok posisi={[0.245, 0.24, 0]} ukuran={[0.05, 0.35, 0.34]} warna={warna} roughness={0.85} />
      </group>
    );
  }
  return <group>{dasar}</group>;
}

function Wajah({ rambut, kacamata }: { rambut: string; kacamata: boolean }) {
  return (
    <group>
      {kacamata && (
        <>
          <Balok posisi={[-0.1, 0.28, 0.212]} ukuran={[0.15, 0.11, 0.02]} warna={WARNA_KACAMATA} bayangan={false} />
          <Balok posisi={[0.1, 0.28, 0.212]} ukuran={[0.15, 0.11, 0.02]} warna={WARNA_KACAMATA} bayangan={false} />
          <Balok posisi={[0, 0.29, 0.212]} ukuran={[0.06, 0.025, 0.02]} warna={WARNA_KACAMATA} bayangan={false} />
        </>
      )}
      <Balok posisi={[-0.1, 0.28, 0.222]} ukuran={[0.058, 0.075, 0.02]} warna={WARNA_MATA} bayangan={false} />
      <Balok posisi={[0.1, 0.28, 0.222]} ukuran={[0.058, 0.075, 0.02]} warna={WARNA_MATA} bayangan={false} />
      <Balok posisi={[-0.1, 0.36, 0.212]} ukuran={[0.1, 0.024, 0.02]} warna={rambut} bayangan={false} />
      <Balok posisi={[0.1, 0.36, 0.212]} ukuran={[0.1, 0.024, 0.02]} warna={rambut} bayangan={false} />
      <Balok posisi={[0, 0.13, 0.212]} ukuran={[0.12, 0.024, 0.02]} warna={WARNA_MULUT} bayangan={false} />
      <Balok posisi={[-0.072, 0.148, 0.212]} ukuran={[0.028, 0.028, 0.02]} warna={WARNA_MULUT} bayangan={false} />
      <Balok posisi={[0.072, 0.148, 0.212]} ukuran={[0.028, 0.028, 0.02]} warna={WARNA_MULUT} bayangan={false} />
    </group>
  );
}

/** Figur karakter balok bergaya Roblox menghadap +z. */
export function FigurAvatar({ poseRef, tampilan }: { poseRef: RefObject<PoseFigur>; tampilan: TampilanAgen }) {
  const badanRef = useRef<Group>(null);
  const kepalaRef = useRef<Group>(null);
  const lenganKiriRef = useRef<Group>(null);
  const lenganKananRef = useRef<Group>(null);
  const kakiKiriRef = useRef<Group>(null);
  const kakiKananRef = useRef<Group>(null);

  useFrame((state) => {
    terapkanPose(
      {
        badan: badanRef.current,
        kepala: kepalaRef.current,
        lenganKiri: lenganKiriRef.current,
        lenganKanan: lenganKananRef.current,
        kakiKiri: kakiKiriRef.current,
        kakiKanan: kakiKananRef.current,
      },
      poseRef.current,
      state.clock.elapsedTime,
    );
  });

  return (
    <group>
      {[
        { ref: kakiKiriRef, x: -0.13 },
        { ref: kakiKananRef, x: 0.13 },
      ].map(({ ref, x }) => (
        <group key={x} ref={ref} position={[x, 0, 0]}>
          <Balok posisi={[0, -0.28, 0]} ukuran={[0.18, 0.56, 0.2]} warna={tampilan.celana} roughness={0.8} />
          <Balok posisi={[0, -0.57, 0.03]} ukuran={[0.2, 0.1, 0.27]} warna={WARNA_SEPATU} roughness={0.7} />
        </group>
      ))}
      <group ref={badanRef}>
        <Balok posisi={[0, 0.28, 0]} ukuran={[0.5, 0.56, 0.3]} warna={tampilan.baju} roughness={0.62} />
        <Balok posisi={[0, 0.03, 0]} ukuran={[0.51, 0.06, 0.31]} warna={WARNA_SEPATU} roughness={0.6} />
        <Balok posisi={[0, 0.54, 0.01]} ukuran={[0.28, 0.05, 0.3]} warna={tampilan.aksen} roughness={0.55} />
        <mesh position={[0, 0.31, 0.16]}>
          <boxGeometry args={[0.26, 0.1, 0.02]} />
          <meshStandardMaterial color={tampilan.aksen} emissive={tampilan.aksen} emissiveIntensity={0.22} />
        </mesh>
        {[
          { ref: lenganKiriRef, x: -0.33 },
          { ref: lenganKananRef, x: 0.33 },
        ].map(({ ref, x }) => (
          <group key={x} ref={ref} position={[x, 0.52, 0]}>
            <Balok posisi={[0, -0.14, 0]} ukuran={[0.17, 0.28, 0.17]} warna={tampilan.baju} roughness={0.62} />
            <Balok posisi={[0, -0.39, 0]} ukuran={[0.14, 0.24, 0.14]} warna={tampilan.kulit} roughness={0.72} />
          </group>
        ))}
        <group ref={kepalaRef} position={[0, 0.6, 0]}>
          <Balok posisi={[0, 0.24, 0]} ukuran={[0.42, 0.44, 0.4]} warna={tampilan.kulit} roughness={0.72} />
          <Wajah rambut={tampilan.rambut} kacamata={tampilan.kacamata === true} />
          <Rambut gaya={tampilan.gayaRambut} warna={tampilan.rambut} />
        </group>
      </group>
    </group>
  );
}
