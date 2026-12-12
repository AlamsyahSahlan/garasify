"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import {
  agenTerdekat, arahGerak, AWAL_PEMAIN, daftarRintangan, langkah, RADIUS_PANGGUNG, TANAMAN, TATA_MEJA, TATA_MOBIL,
  type TataMeja, type Titik,
} from "@/lib/kantor-3d";
import type { Agen } from "@/lib/types";
import { BENTUK_LOGO } from "@/components/logo";
import type { DataAgen3D, DataMobil3D, ModeKamera, PengendaliKantor } from "@/components/kantor-3d/jenis";

type AnimasiAvatar = { jalan: number; ketik: boolean; toleh: number };
type Aksesori = "baret" | "headset" | "sanggul" | "dasi" | "kacamata" | null;

const TINTA = "#17140F";
const ORANYE = "#FF7A2F";
const WARNA_MOBIL = ["#B42318", "#F4F1EA", "#2B2620"];
const AKSESORI: Record<Agen, Aksesori> = { rara: "baret", dimas: "headset", sinta: "sanggul", fajar: "dasi", lia: "kacamata" };

/** Sudut terdekat (melewati -π/π) agar avatar berputar lewat jalur terpendek. */
function lerpSudut(a: number, b: number, t: number) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
}

function kursor(e: ThreeEvent<PointerEvent>, aktif: boolean) {
  e.stopPropagation();
  document.body.style.cursor = aktif ? "pointer" : "";
}

/** Klik, bukan seret kamera: OrbitControls juga memakai seret mouse. */
function klik(fn: () => void) {
  return (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    fn();
  };
}

function Balok({ ukuran, posisi, warna, bayangan = true, ...bahan }: {
  ukuran: [number, number, number]; posisi: [number, number, number]; warna: string; bayangan?: boolean;
  emissive?: string; emissiveIntensity?: number; metalness?: number; roughness?: number;
}) {
  return (
    <mesh position={posisi} castShadow={bayangan} receiveShadow={bayangan}>
      <boxGeometry args={ukuran} />
      <meshStandardMaterial color={warna} {...bahan} />
    </mesh>
  );
}

/** Avatar balok bergaya Roblox. Titik nol di telapak kaki, menghadap +z. */
function AvatarBalok({ baju, celana, kulit, rambut, rambutPanjang, aksesori, animasi }: {
  baju: string; celana: string; kulit: string; rambut: string; rambutPanjang: boolean; aksesori: Aksesori;
  animasi: React.RefObject<AnimasiAvatar>;
}) {
  const kakiKiri = useRef<THREE.Group>(null);
  const kakiKanan = useRef<THREE.Group>(null);
  const lenganKiri = useRef<THREE.Group>(null);
  const lenganKanan = useRef<THREE.Group>(null);
  const kepala = useRef<THREE.Group>(null);

  useFrame((state) => {
    const a = animasi.current;
    const t = state.clock.elapsedTime;
    const ayun = Math.sin(t * 10) * 0.75 * a.jalan;
    if (kakiKiri.current) kakiKiri.current.rotation.x = ayun;
    if (kakiKanan.current) kakiKanan.current.rotation.x = -ayun;
    const santai = Math.sin(t * 1.6) * 0.04;
    if (lenganKiri.current) lenganKiri.current.rotation.x = a.ketik ? -1.15 + Math.sin(t * 16) * 0.12 : -ayun * 0.8 + santai;
    if (lenganKanan.current) lenganKanan.current.rotation.x = a.ketik ? -1.15 + Math.sin(t * 16 + 1.7) * 0.12 : ayun * 0.8 - santai;
    if (kepala.current) kepala.current.rotation.y = THREE.MathUtils.lerp(kepala.current.rotation.y, a.toleh, 0.08);
  });

  return (
    <group>
      <group ref={kakiKiri} position={[-0.17, 0.8, 0]}><Balok ukuran={[0.32, 0.8, 0.36]} posisi={[0, -0.4, 0]} warna={celana} /></group>
      <group ref={kakiKanan} position={[0.17, 0.8, 0]}><Balok ukuran={[0.32, 0.8, 0.36]} posisi={[0, -0.4, 0]} warna={celana} /></group>
      <Balok ukuran={[0.7, 0.8, 0.4]} posisi={[0, 1.2, 0]} warna={baju} />
      {aksesori === "dasi" && <Balok ukuran={[0.11, 0.5, 0.02]} posisi={[0, 1.27, 0.21]} warna="#8E1B1B" bayangan={false} />}
      {[{ ref: lenganKiri, x: -0.49 }, { ref: lenganKanan, x: 0.49 }].map(({ ref, x }) => (
        <group key={x} ref={ref} position={[x, 1.56, 0]}>
          <Balok ukuran={[0.26, 0.62, 0.32]} posisi={[0, -0.3, 0]} warna={baju} />
          <Balok ukuran={[0.24, 0.16, 0.3]} posisi={[0, -0.68, 0]} warna={kulit} />
        </group>
      ))}
      <group ref={kepala} position={[0, 1.6, 0]}>
        <Balok ukuran={[0.56, 0.56, 0.56]} posisi={[0, 0.31, 0]} warna={kulit} />
        <Balok ukuran={[0.07, 0.09, 0.02]} posisi={[-0.12, 0.36, 0.285]} warna={TINTA} bayangan={false} />
        <Balok ukuran={[0.07, 0.09, 0.02]} posisi={[0.12, 0.36, 0.285]} warna={TINTA} bayangan={false} />
        <Balok ukuran={[0.18, 0.035, 0.02]} posisi={[0, 0.2, 0.285]} warna="#7A3B2A" bayangan={false} />
        <Balok ukuran={[0.6, 0.14, 0.62]} posisi={[0, 0.62, -0.01]} warna={rambut} />
        <Balok ukuran={[0.6, 0.1, 0.06]} posisi={[0, 0.54, 0.28]} warna={rambut} bayangan={false} />
        <Balok ukuran={[0.6, rambutPanjang ? 0.66 : 0.4, 0.1]} posisi={[0, rambutPanjang ? 0.22 : 0.38, -0.27]} warna={rambut} />
        {aksesori === "baret" && <mesh position={[0.04, 0.72, 0]} rotation-z={0.14} castShadow><boxGeometry args={[0.66, 0.09, 0.66]} /><meshStandardMaterial color="#B42318" /></mesh>}
        {aksesori === "sanggul" && <Balok ukuran={[0.28, 0.24, 0.24]} posisi={[0, 0.66, -0.3]} warna={rambut} />}
        {aksesori === "headset" && (
          <>
            <Balok ukuran={[0.66, 0.06, 0.12]} posisi={[0, 0.7, 0]} warna={TINTA} />
            <Balok ukuran={[0.08, 0.2, 0.2]} posisi={[-0.31, 0.32, 0]} warna={TINTA} />
            <Balok ukuran={[0.08, 0.2, 0.2]} posisi={[0.31, 0.32, 0]} warna={TINTA} />
            <Balok ukuran={[0.04, 0.04, 0.22]} posisi={[-0.26, 0.18, 0.16]} warna={TINTA} bayangan={false} />
          </>
        )}
        {aksesori === "kacamata" && (
          <>
            <Balok ukuran={[0.18, 0.13, 0.02]} posisi={[-0.12, 0.36, 0.3]} warna={TINTA} bayangan={false} />
            <Balok ukuran={[0.18, 0.13, 0.02]} posisi={[0.12, 0.36, 0.3]} warna={TINTA} bayangan={false} />
          </>
        )}
      </group>
    </group>
  );
}

function Label({ judul, sub, sorot = false }: { judul: string; sub?: string; sorot?: boolean }) {
  return (
    <div className={`max-w-[190px] whitespace-nowrap rounded-lg border-2 border-[#17140F] px-2 py-1 text-center shadow-[2px_2px_0_#17140F] ${sorot ? "bg-[#FF7A2F]" : "bg-white"}`}>
      <p className="truncate text-[13px] font-extrabold leading-tight text-[#17140F]">{judul}</p>
      {sub && <p className="truncate text-[10px] font-semibold leading-tight text-[#57524A]">{sub}</p>}
    </div>
  );
}

function PropMeja({ kode }: { kode: Agen }) {
  if (kode === "rara") return (
    <group position={[-0.65, 1.1, 0.05]}>
      <Balok ukuran={[0.36, 0.22, 0.22]} posisi={[0, 0.05, 0]} warna={TINTA} />
      <mesh position={[0, 0.05, 0.14]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.08, 0.08, 0.1, 16]} /><meshStandardMaterial color="#3D3A35" /></mesh>
    </group>
  );
  if (kode === "dimas") return <Balok ukuran={[0.2, 0.03, 0.38]} posisi={[-0.65, 1.06, 0.1]} warna={TINTA} />;
  if (kode === "fajar") return (
    <group position={[-0.65, 1.07, 0.05]}>
      <Balok ukuran={[0.3, 0.05, 0.4]} posisi={[0, 0, 0]} warna="#57524A" />
      <Balok ukuran={[0.22, 0.02, 0.1]} posisi={[0, 0.035, -0.1]} warna="#A3E635" emissive="#A3E635" emissiveIntensity={0.4} bayangan={false} />
    </group>
  );
  if (kode === "sinta") return <Balok ukuran={[0.42, 0.4, 0.06]} posisi={[-0.65, 1.24, 0.05]} warna="#FFFFFF" />;
  return (
    <group position={[-0.65, 1.04, 0.05]}>
      {[0, 1, 2].map((i) => <Balok key={i} ukuran={[0.36, 0.04, 0.46]} posisi={[0, i * 0.045 + 0.02, 0]} warna={i % 2 ? "#F4F1EA" : "#E6E1D7"} />)}
    </group>
  );
}

function MejaAgen({ tata, aktif }: { tata: TataMeja; aktif: boolean }) {
  return (
    <group position={[tata.meja.x, 0, tata.meja.z]}>
      <Balok ukuran={[2.3, 0.08, 1.1]} posisi={[0, 1.0, 0]} warna="#F3EEE6" />
      <Balok ukuran={[2.3, 0.92, 0.06]} posisi={[0, 0.5, 0.52]} warna={tata.warnaBaju} />
      <Balok ukuran={[0.08, 1, 1.0]} posisi={[-1.1, 0.5, 0]} warna="#D9D1C3" />
      <Balok ukuran={[0.08, 1, 1.0]} posisi={[1.1, 0.5, 0]} warna="#D9D1C3" />
      <group position={[0.6, 0, -0.05]} rotation-y={-0.3}>
        <Balok ukuran={[0.08, 0.26, 0.08]} posisi={[0, 1.16, 0]} warna={TINTA} />
        <Balok ukuran={[0.95, 0.58, 0.06]} posisi={[0, 1.55, 0]} warna={TINTA} />
        <mesh position={[0, 1.55, 0.032]}>
          <planeGeometry args={[0.85, 0.48]} />
          <meshStandardMaterial color="#0E0C0A" emissive={tata.warnaBaju} emissiveIntensity={aktif ? 1.1 : 0.15} />
        </mesh>
      </group>
      <PropMeja kode={tata.kode} />
    </group>
  );
}

function AgenNPC({ tata, data, dipilih, kendali, onPilih }: {
  tata: TataMeja; data: DataAgen3D | undefined; dipilih: boolean; kendali: PengendaliKantor; onPilih: (k: Agen) => void;
}) {
  const animasi = useRef<AnimasiAvatar>({ jalan: 0, ketik: false, toleh: 0 });
  const tubuh = useRef<THREE.Group>(null);
  const tanda = useRef<THREE.Mesh>(null);
  const x = tata.meja.x;
  const z = tata.meja.z - 0.95;
  const aktif = !!data?.aktif;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    animasi.current.ketik = aktif;
    const p = kendali.posisi;
    const dx = p.x - x;
    const dz = p.z - z;
    // Menoleh ke pemain yang mendekat, seperti NPC di game.
    animasi.current.toleh = !aktif && Math.hypot(dx, dz) < 6 ? THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.9, 0.9) : 0;
    if (tubuh.current) tubuh.current.position.y = aktif ? 0 : Math.abs(Math.sin(t * 2 + x)) * 0.03;
    if (tanda.current) {
      tanda.current.rotation.y = t * 2.2;
      tanda.current.position.y = 2.95 + Math.sin(t * 3) * 0.08;
    }
  });

  return (
    <group position={[x, 0, z]} onClick={klik(() => onPilih(tata.kode))}
      onPointerOver={(e) => kursor(e, true)} onPointerOut={(e) => kursor(e, false)}>
      <group ref={tubuh}>
        <AvatarBalok baju={tata.warnaBaju} celana="#2E2A24" kulit={tata.kulit} rambut={tata.warnaRambut}
          rambutPanjang={tata.rambutPanjang} aksesori={AKSESORI[tata.kode]} animasi={animasi} />
      </group>
      {data?.tanda && (
        <mesh ref={tanda} position={[0, 2.95, 0]} castShadow>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#FFC53D" emissive="#FFB020" emissiveIntensity={0.5} />
        </mesh>
      )}
      <Html position={[0, data?.tanda ? 3.45 : 2.75, 0]} center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <Label judul={data?.nama ?? tata.kode} sub={aktif ? data?.status : data?.peran} sorot={dipilih} />
      </Html>
    </group>
  );
}

function Mobil({ warna }: { warna: string }) {
  const cat = { metalness: 0.35, roughness: 0.3 };
  return (
    <group>
      <Balok ukuran={[1.8, 0.55, 3.9]} posisi={[0, 0.62, 0]} warna={warna} {...cat} />
      <Balok ukuran={[1.56, 0.5, 2.1]} posisi={[0, 1.13, -0.2]} warna="#2B3036" metalness={0.5} roughness={0.15} />
      <Balok ukuran={[1.62, 0.07, 1.9]} posisi={[0, 1.41, -0.25]} warna={warna} {...cat} />
      <Balok ukuran={[0.7, 0.14, 0.03]} posisi={[0, 0.56, 1.96]} warna={TINTA} bayangan={false} />
      {[-0.6, 0.6].map((x) => (
        <group key={x}>
          <Balok ukuran={[0.38, 0.12, 0.04]} posisi={[x, 0.7, 1.96]} warna="#FFF6D6" emissive="#FFE7A3" emissiveIntensity={0.7} bayangan={false} />
          <Balok ukuran={[0.38, 0.12, 0.04]} posisi={[x, 0.7, -1.96]} warna="#C0261A" emissive="#C0261A" emissiveIntensity={0.4} bayangan={false} />
        </group>
      ))}
      {[[-0.9, 1.25], [0.9, 1.25], [-0.9, -1.25], [0.9, -1.25]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.36, z]}>
          <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.36, 0.36, 0.28, 20]} /><meshStandardMaterial color="#1E1C1A" /></mesh>
          <mesh rotation-z={Math.PI / 2} position={[x > 0 ? 0.145 : -0.145, 0, 0]}><cylinderGeometry args={[0.19, 0.19, 0.02, 16]} /><meshStandardMaterial color="#CFCAC0" metalness={0.6} roughness={0.3} /></mesh>
        </group>
      ))}
    </group>
  );
}

function MobilPajangan({ posisi, putar, warna, data, onPilih }: {
  posisi: Titik; putar: number; warna: string; data?: DataMobil3D; onPilih: (id: number) => void;
}) {
  const meja = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (meja.current) meja.current.rotation.y += dt * 0.18;
  });
  const bisaKlik = !!data;
  return (
    <group position={[posisi.x, 0, posisi.z]}>
      <mesh position={[0, 0.07, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[RADIUS_PANGGUNG - 0.3, RADIUS_PANGGUNG - 0.2, 0.14, 48]} />
        <meshStandardMaterial color="#E9E2D6" />
      </mesh>
      <mesh position={[0, 0.145, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[RADIUS_PANGGUNG - 0.48, RADIUS_PANGGUNG - 0.32, 64]} />
        <meshBasicMaterial color={ORANYE} />
      </mesh>
      <group ref={meja} rotation-y={putar} position={[0, 0.14, 0]}
        onClick={bisaKlik ? klik(() => onPilih(data.id)) : undefined}
        onPointerOver={bisaKlik ? (e) => kursor(e, true) : undefined} onPointerOut={bisaKlik ? (e) => kursor(e, false) : undefined}>
        <Mobil warna={warna} />
      </group>
      {data && (
        <Html position={[0, 2.35, 0]} center distanceFactor={11} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <Label judul={data.nama} sub={data.harga} />
        </Html>
      )}
    </group>
  );
}

function Lantai() {
  const tekstur = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#EFEAE1";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#DDD5C7";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(13, 9);
    t.anisotropy = 4;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tekstur.dispose(), [tekstur]);
  return (
    <group>
      {/* Halaman luar showroom: kamera "ikuti" mulai di luar pintu, jadi tanah di sana tidak boleh kosong. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} receiveShadow>
        <planeGeometry args={[140, 140]} />
        <meshStandardMaterial color="#E2D9C9" />
      </mesh>
      <Balok ukuran={[26.6, 0.05, 0.14]} posisi={[0, 0.025, 9.07]} warna={TINTA} bayangan={false} />
      <Balok ukuran={[2.8, 0.02, 1]} posisi={[0, 0.012, 8.3]} warna={ORANYE} bayangan={false} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[26, 18]} />
        <meshStandardMaterial map={tekstur} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-7, 0.004, -1]} receiveShadow>
        <planeGeometry args={[11.4, 15.4]} />
        <meshStandardMaterial color="#E6DFD3" />
      </mesh>
    </group>
  );
}

function Dinding() {
  const tinggi = 3.4;
  const dinding = "#FBF9F4";
  return (
    <group>
      <Balok ukuran={[26.6, tinggi, 0.3]} posisi={[0, tinggi / 2, -9.15]} warna={dinding} />
      <Balok ukuran={[0.3, tinggi, 18.3]} posisi={[-13.15, tinggi / 2, 0]} warna={dinding} />
      <Balok ukuran={[0.3, tinggi, 18.3]} posisi={[13.15, tinggi / 2, 0]} warna={dinding} />
      <Balok ukuran={[26.6, 0.14, 0.02]} posisi={[0, 0.95, -8.99]} warna={ORANYE} bayangan={false} />
      <Balok ukuran={[0.02, 0.14, 18.3]} posisi={[-12.99, 0.95, 0]} warna={ORANYE} bayangan={false} />
      <Balok ukuran={[0.02, 0.14, 18.3]} posisi={[12.99, 0.95, 0]} warna={ORANYE} bayangan={false} />
      {[-5, 0, 5].map((z) => (
        <Balok key={z} ukuran={[0.02, 1.5, 3.2]} posisi={[-12.98, 2.15, z]} warna="#D5E6EC" emissive="#CFE4EC" emissiveIntensity={0.25} bayangan={false} />
      ))}
    </group>
  );
}

/** Logo mobil di dinding belakang. Bentuknya dibaca dari BENTUK_LOGO (sama persis dengan ikon web), lalu ditumpuk berlapis. */
function PapanMerek() {
  const lapisan = useMemo(() => {
    const L = BENTUK_LOGO;
    const kotak = (k: readonly number[]) => `<rect x="${k[0]}" y="${k[1]}" width="${k[2]}" height="${k[3]}" rx="${k[4]}"/>`;
    const bentuk = (isi: string) =>
      new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${isi}</svg>`).paths.flatMap((p) => p.toShapes());
    return [
      { warna: TINTA, z: 0, tebal: 0.02, bentuk: bentuk(`<rect x="2.6" y="2.6" width="64" height="64" rx="18"/>`) },
      { warna: L.lencana, z: 0.02, tebal: 0.04, bentuk: bentuk(`<rect width="64" height="64" rx="18"/>`) },
      { warna: L.mobil, z: 0.06, tebal: 0.03, bentuk: bentuk(`<path d="${L.kabin}"/><path d="${L.bodi}"/>${L.roda.map(kotak).join("")}`) },
      { warna: L.lencana, z: 0.09, tebal: 0.004, bentuk: bentuk(`<path d="${L.kaca}"/>${kotak(L.lubangUdara)}`) },
      { warna: L.lampu, z: 0.09, tebal: 0.008, nyala: true, bentuk: bentuk(`${L.lampuDepan.map((d) => `<path d="${d}"/>`).join("")}${kotak(L.garisLampu)}`) },
    ];
  }, []);
  const skala = 1.9 / 64;
  return (
    <group position={[-0.95, 2.45 + 0.95, -8.97]} scale={[skala, -skala, 1]}>
      {lapisan.map((l, i) => (
        <mesh key={i} position={[0, 0, l.z]}>
          <extrudeGeometry args={[l.bentuk, { depth: l.tebal, bevelEnabled: false }]} />
          <meshStandardMaterial color={l.warna} emissive={l.warna} emissiveIntensity={"nyala" in l ? 0.6 : 0} />
        </mesh>
      ))}
    </group>
  );
}

function Tanaman({ p }: { p: Titik }) {
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.32, 0.26, 0.6, 16]} /><meshStandardMaterial color="#C2410C" /></mesh>
      <mesh position={[0, 0.95, 0]} castShadow><icosahedronGeometry args={[0.5, 0]} /><meshStandardMaterial color="#2F8F5B" flatShading /></mesh>
      <mesh position={[0.14, 1.36, 0.05]} castShadow><icosahedronGeometry args={[0.32, 0]} /><meshStandardMaterial color="#3BA36B" flatShading /></mesh>
    </group>
  );
}

/** Kamera ikut bergeser sejauh langkah pemain, jadi sudut dan jarak zoom tetap (fungsi di luar komponen: mutasi objek three.js). */
function geserKamera(camera: THREE.Camera, kontrol: OrbitControlsImpl, dx: number, dz: number) {
  camera.position.x += dx;
  camera.position.z += dz;
  kontrol.target.x += dx;
  kontrol.target.z += dz;
}

/** Mode "ikuti": kamera orang ketiga di belakang pemain. Mode "kantor": pandangan luas seluruh kantor. */
function aturKamera(camera: THREE.Camera, kontrol: OrbitControlsImpl, mode: ModeKamera, p: Titik) {
  if (mode === "kantor") {
    kontrol.minDistance = 8;
    kontrol.maxDistance = 42;
    kontrol.target.set(0, 0.5, -1);
    camera.position.set(0, 19, 18);
  } else {
    kontrol.minDistance = 3.5;
    kontrol.maxDistance = 18;
    kontrol.target.set(p.x, 1.1, p.z);
    camera.position.set(p.x, 6.4, p.z + 8.5);
  }
  kontrol.update();
}

function Pemain({ kendali, nama, onDekat }: { kendali: PengendaliKantor; nama: string; onDekat: (k: Agen | null) => void }) {
  const grup = useRef<THREE.Group>(null);
  const animasi = useRef<AnimasiAvatar>({ jalan: 0, ketik: false, toleh: 0 });
  const rintangan = useMemo(() => daftarRintangan(), []);

  useFrame((state, dt) => {
    const g = grup.current;
    const kontrol = state.controls as OrbitControlsImpl | null;
    if (!g || !kontrol) return;
    const arah = arahGerak(kendali.tombol, kontrol.getAzimuthalAngle());
    const bergerak = arah.x !== 0 || arah.z !== 0;
    if (bergerak) {
      const selisih = kendali.pindah(langkah(kendali.posisi, arah, dt, rintangan));
      g.rotation.y = lerpSudut(g.rotation.y, Math.atan2(arah.x, arah.z), Math.min(1, dt * 12));
      if (kendali.mode === "ikuti") geserKamera(state.camera, kontrol, selisih.x, selisih.z);
    }
    animasi.current.jalan = THREE.MathUtils.lerp(animasi.current.jalan, bergerak ? 1 : 0, Math.min(1, dt * 10));
    g.position.set(kendali.posisi.x, 0, kendali.posisi.z);
    const dekat = agenTerdekat(kendali.posisi);
    if (kendali.setDekat(dekat)) onDekat(dekat);
  });

  return (
    <group ref={grup} position={[AWAL_PEMAIN.x, 0, AWAL_PEMAIN.z]} rotation-y={Math.PI}>
      <AvatarBalok baju="#F4F1EA" celana="#3F5873" kulit="#E0AC85" rambut="#1A1410" rambutPanjang={false} aksesori={null} animasi={animasi} />
      <Balok ukuran={[0.72, 0.12, 0.42]} posisi={[0, 0.86, 0]} warna={ORANYE} bayangan={false} />
      <Html position={[0, 2.6, 0]} center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <div className="whitespace-nowrap rounded-full bg-[#17140F] px-2 py-0.5 text-[11px] font-bold text-white">{nama}</div>
      </Html>
    </group>
  );
}

/** Menyetel kamera saat mode berganti (dicek tiap frame karena kontrol baru tersedia setelah Canvas siap). */
function PengaturKamera({ mode, kendali }: { mode: ModeKamera; kendali: PengendaliKantor }) {
  const diterapkan = useRef<ModeKamera | null>(null);
  useFrame((state) => {
    const kontrol = state.controls as OrbitControlsImpl | null;
    if (!kontrol || diterapkan.current === mode) return;
    kendali.setMode(mode);
    aturKamera(state.camera, kontrol, mode, kendali.posisi);
    diterapkan.current = mode;
  });
  return null;
}

export type PropsAdegan = {
  agen: DataAgen3D[];
  mobil: DataMobil3D[];
  namaPemain: string;
  dipilih: Agen | null;
  mode: ModeKamera;
  kendali: PengendaliKantor;
  onPilihAgen: (k: Agen) => void;
  onPilihMobil: (id: number) => void;
  onDekat: (k: Agen | null) => void;
};

export default function Adegan({ agen, mobil, namaPemain, dipilih, mode, kendali, onPilihAgen, onPilihMobil, onDekat }: PropsAdegan) {
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  return (
    <Canvas shadows="percentage" dpr={[1, 1.75]} camera={{ position: [AWAL_PEMAIN.x, 6.4, AWAL_PEMAIN.z + 8.5], fov: 50, near: 0.1, far: 200 }}>
      <color attach="background" args={["#F6F4EF"]} />
      <fog attach="fog" args={["#F6F4EF", 32, 70]} />
      <hemisphereLight args={["#FFFFFF", "#D8CDBB", 1.05]} />
      <directionalLight position={[9, 16, 8]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={13} shadow-camera-bottom={-13} shadow-bias={-0.0004} />
      <Lantai />
      <Dinding />
      <PapanMerek />
      {TANAMAN.map((p) => <Tanaman key={`${p.x},${p.z}`} p={p} />)}
      {TATA_MOBIL.map((m, i) => (
        <MobilPajangan key={i} posisi={m.posisi} putar={m.putar} warna={WARNA_MOBIL[i % WARNA_MOBIL.length]} data={mobil[i]} onPilih={onPilihMobil} />
      ))}
      {TATA_MEJA.map((t) => {
        const data = agen.find((a) => a.kode === t.kode);
        return (
          <group key={t.kode}>
            <MejaAgen tata={t} aktif={!!data?.aktif} />
            <AgenNPC tata={t} data={data} dipilih={dipilih === t.kode} kendali={kendali} onPilih={onPilihAgen} />
          </group>
        );
      })}
      <Pemain kendali={kendali} nama={namaPemain} onDekat={onDekat} />
      <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.12}
        minPolarAngle={0.25} maxPolarAngle={1.32}
        mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }} />
      <PengaturKamera mode={mode} kendali={kendali} />
    </Canvas>
  );
}
