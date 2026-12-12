"use client";

import { useEffect, useRef, type ComponentRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { MOUSE, PerspectiveCamera, Vector3, type Camera } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { jarakBebasKamera, penghalangKamera, TINGGI_DINDING, TINGGI_POTONG_DINDING } from "@/lib/kantor-3d";
import type { PengendaliKantor, PerintahKamera, TargetKamera } from "@/components/kantor-3d/jenis";

const POSISI_KANTOR = new Vector3(0, 30, 22);
const FOKUS_KANTOR_Z = 1.6;
const GESER_FOKUS = new Vector3(0, 6.2, 7.2);
const JARAK_PEMAIN = 5.4;
const TINGGI_PEMAIN = 2.05;
const FOKUS_BERDIRI_Y = 1.5;
const FOKUS_DUDUK_Y = 1.25;
const JARAK_MIN_PEMAIN = 0.5;
const JARAK_MAKS_PEMAIN = 18;
const JARAK_ORANG_PERTAMA = 1.0;
const MARGIN_DINDING = 0.3;
const JARAK_MIN_TERHALANG = 0.3;
const PENGHALANG = penghalangKamera();

function bungkusSudut(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function geserIkutiPemain(arah: number): Vector3 {
  const yaw = arah + Math.PI;
  return new Vector3(Math.sin(yaw) * JARAK_PEMAIN, TINGGI_PEMAIN, Math.cos(yaw) * JARAK_PEMAIN);
}

function skalaIkhtisar(rasio: number, fovDerajat: number): number {
  const fovRad = (fovDerajat * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(fovRad / 2) * Math.max(0.5, rasio));
  const perluX = 24 / Math.max(0.25, Math.tan(hFov / 2));
  const perluZ = 16 / Math.max(0.25, Math.tan(fovRad / 2));
  const dasar = POSISI_KANTOR.length();
  return Math.max(0.92, Math.min(1.55, Math.max(perluX, perluZ) / dasar));
}

function titikFokus(target: TargetKamera, kendali: PengendaliKantor): Vector3 {
  if (target.jenis === "agen") {
    const p = kendali.status.agen[target.kode].posisi;
    return new Vector3(p.x, 1.0, p.z);
  }
  if (target.jenis === "titik") {
    return new Vector3(target.titik.x, 0.4, target.titik.z);
  }
  if (target.jenis === "kantor") {
    return new Vector3(0, 0, FOKUS_KANTOR_Z);
  }
  return new Vector3(0, 0, 0);
}

type MemoriKamera = {
  mode: TargetKamera | "bebas";
  loncat: boolean;
  seret: boolean;
  otomatis: boolean;
  siap: boolean;
  jarakPengguna: number;
  jarakTerpasang: number;
};

/** Fungsi tingkat modul untuk memutasi kamera/kontrol Three.js tanpa memicu aturan immutability React Compiler. */
function perbaruiKameraFrame(
  camera: Camera,
  kontrol: OrbitControlsImpl,
  mem: MemoriKamera,
  kendali: PengendaliKantor,
  lebar: number,
  tinggi: number,
  dt: number,
): void {
  const framePertama = !mem.siap;
  mem.siap = true;

  const rasio = tinggi > 0 ? lebar / tinggi : 1;
  const fov = rasio < 1 ? 54 : 45;
  if (camera instanceof PerspectiveCamera && camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  const mode = mem.mode;
  const ikutiPemain = mode !== "bebas" && mode.jenis === "pemain";
  kontrol.minDistance = ikutiPemain ? 0.05 : 4;
  kontrol.maxDistance = ikutiPemain ? JARAK_MAKS_PEMAIN : 44;
  kontrol.enablePan = !ikutiPemain;
  if (kontrol.mouseButtons) {
    kontrol.mouseButtons.RIGHT = ikutiPemain ? MOUSE.ROTATE : MOUSE.PAN;
  }

  const t = framePertama ? 1 : 1 - Math.exp(-dt * 7.2);
  if (ikutiPemain) {
    const pemain = kendali.status.pemain;
    const tinggiFokus = pemain.kursiId === null ? FOKUS_BERDIRI_Y : FOKUS_DUDUK_Y;
    const fokus = new Vector3(pemain.posisi.x, tinggiFokus, pemain.posisi.z);
    if (mem.loncat) {
      mem.jarakPengguna = 0;
      kontrol.target.lerp(fokus, t);
      const tujuan = kontrol.target.clone().add(geserIkutiPemain(pemain.arah));
      camera.position.lerp(tujuan, t);
      if (camera.position.distanceTo(tujuan) < 0.025) mem.loncat = false;
    } else {
      camera.position.add(fokus.clone().sub(kontrol.target));
      kontrol.target.copy(fokus);
      if (pemain.tujuan !== null && !mem.seret) {
        const geser = camera.position.clone().sub(kontrol.target);
        const radius = Math.hypot(geser.x, geser.z);
        const kini = Math.atan2(geser.x, geser.z);
        const targetYaw = pemain.arah + Math.PI;
        const berikut = kini + bungkusSudut(targetYaw - kini) * (1 - Math.exp(-dt * 2.5));
        camera.position.set(kontrol.target.x + Math.sin(berikut) * radius, camera.position.y, kontrol.target.z + Math.cos(berikut) * radius);
      }
    }
  } else if (mode !== "bebas") {
    const fokus = titikFokus(mode, kendali);
    const geser = mode.jenis === "kantor" ? POSISI_KANTOR.clone().multiplyScalar(skalaIkhtisar(rasio, fov)) : GESER_FOKUS;
    kontrol.target.lerp(fokus, t);
    camera.position.lerp(kontrol.target.clone().add(geser), t);
  }

  mem.otomatis = true;
  kontrol.update();
  mem.otomatis = false;

  if (ikutiPemain && !mem.loncat) {
    const geser = camera.position.clone().sub(kontrol.target);
    const jarak = geser.length();
    if (jarak > 1e-6) {
      if (mem.jarakPengguna === 0 || Math.abs(jarak - mem.jarakTerpasang) > 0.02) {
        mem.jarakPengguna = Math.min(JARAK_MAKS_PEMAIN, Math.max(JARAK_MIN_PEMAIN, jarak));
      }
      const arah = geser.divideScalar(jarak);
      const diAtasDinding = kontrol.target.y + arah.y * mem.jarakPengguna > TINGGI_POTONG_DINDING;
      const bebas = diAtasDinding
        ? Infinity
        : jarakBebasKamera(
            { x: kontrol.target.x, y: kontrol.target.y, z: kontrol.target.z },
            { x: arah.x, y: arah.y, z: arah.z },
            mem.jarakPengguna,
            PENGHALANG,
            TINGGI_DINDING,
          );
      const terpasang = Math.max(JARAK_MIN_TERHALANG, Math.min(mem.jarakPengguna, bebas - MARGIN_DINDING));
      camera.position.copy(kontrol.target).addScaledVector(arah, terpasang);
      mem.jarakTerpasang = terpasang;
      kendali.aturOrangPertama(terpasang < JARAK_ORANG_PERTAMA);
    }
  } else {
    mem.jarakPengguna = 0;
    kendali.aturOrangPertama(false);
  }

  kendali.aturDepanKamera({
    x: kontrol.target.x - camera.position.x,
    z: kontrol.target.z - camera.position.z,
  });
}

/** Kamera bergaya Roblox: ikuti pundak avatar, anti-tembus dinding, zoom hingga orang pertama, dan potongan denah. */
export function PengaturKamera({
  kendali,
  perintah,
  onKontrolManual,
}: {
  kendali: PengendaliKantor;
  perintah: PerintahKamera;
  onKontrolManual: () => void;
}) {
  const kontrolRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const memRef = useRef<MemoriKamera>({
    mode: perintah.target,
    loncat: true,
    seret: false,
    otomatis: false,
    siap: false,
    jarakPengguna: 0,
    jarakTerpasang: 0,
  });

  useEffect(() => {
    memRef.current.mode = perintah.target;
    memRef.current.loncat = true;
  }, [perintah]);

  useFrame((state, dt) => {
    const kontrol = kontrolRef.current as OrbitControlsImpl | null;
    if (!kontrol) return;
    perbaruiKameraFrame(state.camera, kontrol, memRef.current, kendali, state.size.width, state.size.height, Math.min(dt, 0.1));
  });

  return (
    <OrbitControls
      ref={kontrolRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={4}
      maxDistance={44}
      maxPolarAngle={Math.PI / 2.05}
      onStart={() => {
        memRef.current.seret = true;
        memRef.current.loncat = false;
      }}
      onChange={() => {
        const mem = memRef.current;
        if (!mem.seret || mem.otomatis) return;
        if (mem.mode !== "bebas" && mem.mode.jenis !== "pemain") {
          mem.mode = "bebas";
          onKontrolManual();
        }
      }}
      onEnd={() => {
        memRef.current.seret = false;
      }}
    />
  );
}
