"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BENTUK_LOGO } from "@/components/logo";

let geometriKotak: THREE.BoxGeometry | null = null;
const daftarMaterial = new Map<string, THREE.MeshStandardMaterial>();

function ambilGeometri(): THREE.BoxGeometry {
  geometriKotak ??= new THREE.BoxGeometry(1, 1, 1);
  return geometriKotak;
}

function ambilMaterial(warna: string, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  const kunci = `${warna}|${roughness}|${metalness}`;
  let mat = daftarMaterial.get(kunci);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color: warna, roughness, metalness });
    daftarMaterial.set(kunci, mat);
  }
  return mat;
}

export function bersihkanSumberBalok(): void {
  geometriKotak?.dispose();
  geometriKotak = null;
  for (const mat of daftarMaterial.values()) mat.dispose();
  daftarMaterial.clear();
}

export type PropsBalok = {
  posisi: [number, number, number];
  ukuran: [number, number, number];
  warna: string;
  roughness?: number;
  metalness?: number;
  rotasi?: [number, number, number];
  bayangan?: boolean;
};

/** Balok dasar dengan geometri dan material bersama agar ratusan objek 3D tetap ringan. */
export function Balok({ posisi, ukuran, warna, roughness = 0.72, metalness = 0.05, rotasi, bayangan = true }: PropsBalok) {
  return (
    <mesh
      geometry={ambilGeometri()}
      material={ambilMaterial(warna, roughness, metalness)}
      position={posisi}
      scale={ukuran}
      rotation={rotasi}
      castShadow={bayangan}
      receiveShadow
    />
  );
}

/** Teks datar dari CanvasTexture (100% lokal tanpa unduh font dari internet). */
export function TeksPapan({
  posisi,
  lebar,
  tinggi,
  teks,
  subteks,
  warnaTeks = "#F7F6F2",
  warnaSub = "#EAB052",
  rata = "center",
}: {
  posisi: [number, number, number];
  lebar: number;
  tinggi: number;
  teks: string;
  subteks?: string;
  warnaTeks?: string;
  warnaSub?: string;
  rata?: "left" | "center";
}) {
  const tekstur = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = Math.max(96, Math.round((512 * tinggi) / Math.max(0.2, lebar)));
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    g.textAlign = rata;
    g.textBaseline = "middle";
    const x = rata === "left" ? 12 : c.width / 2;
    const ukuranUtama = subteks ? Math.round(c.height * 0.44) : Math.round(c.height * 0.56);
    g.fillStyle = warnaTeks;
    g.font = `800 ${ukuranUtama}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
    g.fillText(teks, x, subteks ? c.height * 0.36 : c.height * 0.52, c.width - 24);
    if (subteks) {
      g.fillStyle = warnaSub;
      g.font = `600 ${Math.round(c.height * 0.22)}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
      g.fillText(subteks, x, c.height * 0.74, c.width - 24);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [lebar, tinggi, teks, subteks, warnaTeks, warnaSub, rata]);

  useEffect(() => () => tekstur.dispose(), [tekstur]);

  return (
    <mesh position={posisi}>
      <planeGeometry args={[lebar, tinggi]} />
      <meshBasicMaterial map={tekstur} transparent toneMapped={false} />
    </mesh>
  );
}

/** Emblem Garasify (coupe emas di atas grafit) dari BENTUK_LOGO, dirender tajam via Path2D ke CanvasTexture. */
export function EmblemMerek3D({ posisi, ukuran }: { posisi: [number, number, number]; ukuran: number }) {
  const tekstur = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.scale(4, 4);

    const gradBg = g.createLinearGradient(0, 0, 64, 64);
    gradBg.addColorStop(0, BENTUK_LOGO.lencana[0]);
    gradBg.addColorStop(0.55, BENTUK_LOGO.lencana[1]);
    gradBg.addColorStop(1, BENTUK_LOGO.lencana[2]);
    g.beginPath();
    g.roundRect(1, 1, 62, 62, 15);
    g.fillStyle = gradBg;
    g.fill();
    const gradBingkai = g.createLinearGradient(0, 0, 64, 64);
    gradBingkai.addColorStop(0, BENTUK_LOGO.bingkai[0]);
    gradBingkai.addColorStop(1, BENTUK_LOGO.bingkai[1]);
    g.strokeStyle = gradBingkai;
    g.lineWidth = 1.2;
    g.stroke();

    const gradEmas = g.createLinearGradient(6, 24, 60, 38);
    gradEmas.addColorStop(0, BENTUK_LOGO.emas[0]);
    gradEmas.addColorStop(0.5, BENTUK_LOGO.emas[1]);
    gradEmas.addColorStop(1, BENTUK_LOGO.emas[2]);
    g.translate(0, BENTUK_LOGO.geserY);
    g.fillStyle = gradEmas;
    g.fill(new Path2D(BENTUK_LOGO.atap));
    g.strokeStyle = gradEmas;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const garis of BENTUK_LOGO.garis) {
      g.globalAlpha = garis.opasitas;
      g.lineWidth = garis.lebar;
      g.stroke(new Path2D(garis.d));
    }
    g.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);

  useEffect(() => () => tekstur.dispose(), [tekstur]);

  return (
    <mesh position={posisi}>
      <planeGeometry args={[ukuran, ukuran]} />
      <meshBasicMaterial map={tekstur} transparent toneMapped={false} />
    </mesh>
  );
}
