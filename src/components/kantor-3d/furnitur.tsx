"use client";

import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, useCursor } from "@react-three/drei";
import * as THREE from "three";
import type { Group } from "three";
import {
  DALAM_RUANG,
  LEBAR_RUANG,
  LOKAL_KURSI,
  LOKAL_MEJA,
  LOKAL_PROPS,
  LOKAL_TANAMAN,
  LOKAL_TONG,
  PANGGUNG_MOBIL,
  PINTU_UTAMA_X,
  PUSAT_MEJA_KOPI,
  PUSAT_PAPAN_TUGAS,
  PUSAT_RAK_BROSUR,
  PUSAT_SOFA,
  RADIUS_PANGGUNG,
  RADIUS_TONG_RUANG,
  RUANG_AGEN,
  SETENGAH_MEJA,
  SETENGAH_MEJA_KOPI,
  SETENGAH_PAPAN_TUGAS,
  SETENGAH_PINTU,
  SETENGAH_RAK_BROSUR,
  SETENGAH_SOFA,
  SETENGAH_Z,
  TAMPILAN_AGEN,
  TANAMAN_AULA,
  TANAMAN_LORONG,
  URUTAN_AGEN,
  type Titik,
} from "@/lib/kantor-3d";
import type { Agen } from "@/lib/types";
import { NAMA_APLIKASI } from "@/lib/merek";
import { Balok, EmblemMerek3D, TeksPapan } from "@/components/kantor-3d/balok";
import type { DataAgen3D, DataMobil3D, DataTugas3D } from "@/components/kantor-3d/jenis";

const TINGGI_MEJA = 0.78;
const KAYU = "#DFBA8E";
const KAYU_TUA = "#C49764";
const LOGAM = "#787368";
const GELAP = "#35332F";
const KERTAS = "#F7F3E9";
const EMAS = "#C9A35A";
const EMERALD = "#24262B";
const WARNA_BUKU = ["#24262B", "#B9711E", "#5B3EB8", "#9E2B57", "#0E6E64"] as const;

function ZonaFokus({ titik, onFokus, children }: { titik: Titik; onFokus: (t: Titik) => void; children: ReactNode }) {
  const [sorot, setSorot] = useState(false);
  useCursor(sorot);
  return (
    <group
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerOver={(e) => { e.stopPropagation(); setSorot(true); }}
      onPointerOut={() => setSorot(false)}
      onClick={(e) => { e.stopPropagation(); if (e.delta <= 5) onFokus(titik); }}
    >
      {children}
    </group>
  );
}

function TanamanPot({ posisi }: { posisi: Titik }) {
  return (
    <group position={[posisi.x, 0, posisi.z]}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.34, 0.28, 0.6, 16]} />
        <meshStandardMaterial color="#E6E2D8" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.61, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.04, 16]} />
        <meshStandardMaterial color="#594534" roughness={1} />
      </mesh>
      <mesh position={[0, 1.04, 0]} castShadow>
        <sphereGeometry args={[0.52, 14, 10]} />
        <meshStandardMaterial color="#4B7B58" roughness={0.9} />
      </mesh>
      <mesh position={[0.24, 1.3, 0.08]} castShadow>
        <sphereGeometry args={[0.3, 10, 8]} />
        <meshStandardMaterial color="#609068" roughness={0.9} />
      </mesh>
    </group>
  );
}

function KursiKantor({ posisi, arah, warna }: { posisi: Titik; arah: number; warna: string }) {
  return (
    <group position={[posisi.x, 0, posisi.z]} rotation={[0, arah, 0]}>
      <Balok posisi={[0, 0.08, 0]} ukuran={[0.56, 0.04, 0.07]} warna={GELAP} />
      <Balok posisi={[0, 0.08, 0]} ukuran={[0.07, 0.04, 0.56]} warna={GELAP} />
      {[-0.27, 0.27].flatMap((x) =>
        [-0.27, 0.27].map((z) => <Balok key={`${x}-${z}`} posisi={[x, 0.04, z]} ukuran={[0.07, 0.07, 0.07]} warna="#1F1D1A" />),
      )}
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.3, 8]} />
        <meshStandardMaterial color="#9A948A" roughness={0.4} />
      </mesh>
      <Balok posisi={[0, 0.43, 0]} ukuran={[0.5, 0.1, 0.5]} warna={warna} roughness={0.7} />
      <Balok posisi={[0, 0.74, -0.23]} ukuran={[0.46, 0.5, 0.07]} warna={warna} roughness={0.7} />
      <Balok posisi={[0, 1.06, -0.23]} ukuran={[0.28, 0.14, 0.07]} warna={warna} roughness={0.7} />
      {[-0.27, 0.27].map((x) => (
        <group key={x}>
          <Balok posisi={[x, 0.55, 0.02]} ukuran={[0.04, 0.2, 0.04]} warna={GELAP} />
          <Balok posisi={[x, 0.65, 0]} ukuran={[0.06, 0.04, 0.32]} warna={GELAP} />
        </group>
      ))}
    </group>
  );
}

/** Pintu ganda kayu + kaca terbuka ke dalam, keset di lorong, dan papan nama ruangan. */
function PintuRuang({ warna, nama, peran }: { warna: string; nama: string; peran: string }) {
  const tiangX = SETENGAH_PINTU + 0.06;
  const sudutBuka = (84 * Math.PI) / 180;
  return (
    <group position={[0, 0, DALAM_RUANG]}>
      {[-tiangX, tiangX].map((x) => (
        <Balok key={x} posisi={[x, 1.3, 0]} ukuran={[0.12, 2.6, 0.26]} warna={warna} roughness={0.6} />
      ))}
      <Balok posisi={[0, 2.4, 0]} ukuran={[SETENGAH_PINTU * 2 + 0.24, 0.4, 0.26]} warna={warna} roughness={0.6} />
      <Balok posisi={[0, 0.015, 0]} ukuran={[SETENGAH_PINTU * 2, 0.03, 0.3]} warna="#8A8478" roughness={0.4} />
      <Balok posisi={[0, 0.014, 0.8]} ukuran={[1.65, 0.028, 0.72]} warna={warna} roughness={1} />
      <Balok posisi={[0, 0.03, 0.8]} ukuran={[1.42, 0.012, 0.52]} warna="#EAE2D3" roughness={1} />
      {([-1, 1] as const).map((s) => (
        <group key={s} position={[s * SETENGAH_PINTU, 0, -0.1]} rotation={[0, s * -sudutBuka, 0]}>
          <Balok posisi={[-s * SETENGAH_PINTU / 2, 1.1, 0]} ukuran={[SETENGAH_PINTU, 2.2, 0.06]} warna="#EFE7D8" roughness={0.6} />
          <Balok posisi={[-s * SETENGAH_PINTU / 2, 0.55, 0.035]} ukuran={[SETENGAH_PINTU - 0.22, 0.7, 0.02]} warna="#D9CDB5" roughness={0.6} />
          <mesh position={[-s * SETENGAH_PINTU / 2, 1.5, 0.036]}>
            <boxGeometry args={[SETENGAH_PINTU - 0.22, 0.78, 0.02]} />
            <meshStandardMaterial color="#CFE3DC" transparent opacity={0.45} roughness={0.1} depthWrite={false} />
          </mesh>
          <Balok posisi={[-s * (SETENGAH_PINTU - 0.12), 1.0, 0.06]} ukuran={[0.05, 0.05, 0.1]} warna={EMAS} roughness={0.3} />
        </group>
      ))}
      <Balok posisi={[0, 2.78, 0.02]} ukuran={[2.2, 0.44, 0.1]} warna="#1C211F" roughness={0.5} />
      <TeksPapan posisi={[0, 2.78, 0.085]} lebar={2.05} tinggi={0.4} teks={nama} subteks={peran} />
    </group>
  );
}

/** Properti lantai khas setiap agen showroom di sudut belakang kanan ruangan. */
function PropertiPeran({ kode }: { kode: Agen }) {
  const look = TAMPILAN_AGEN[kode];
  return (
    <group position={[LOKAL_PROPS.x, 0, LOKAL_PROPS.z]}>
      {kode === "rara" && (
        /* Studio kamera video di tripod + lampu ring promosi */
        <>
          <Balok posisi={[-0.25, 0.65, 0]} ukuran={[0.06, 1.3, 0.06]} warna={GELAP} />
          <Balok posisi={[-0.25, 0.04, 0]} ukuran={[0.42, 0.06, 0.42]} warna={GELAP} />
          <Balok posisi={[-0.25, 1.38, 0.04]} ukuran={[0.3, 0.22, 0.34]} warna={look.baju} />
          <mesh position={[-0.25, 1.38, 0.24]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.08, 0.12, 14]} />
            <meshStandardMaterial color="#181818" roughness={0.3} />
          </mesh>
          <Balok posisi={[0.28, 0.85, 0]} ukuran={[0.05, 1.7, 0.05]} warna={LOGAM} />
          <mesh position={[0.28, 1.75, 0.04]}>
            <boxGeometry args={[0.34, 0.34, 0.06]} />
            <meshStandardMaterial color="#FFF6E0" emissive="#FFE5A8" emissiveIntensity={0.6} />
          </mesh>
        </>
      )}
      {kode === "dimas" && (
        /* Rak komunikasi & papan alur layanan pembeli */
        <>
          <Balok posisi={[0, 0.72, 0]} ukuran={[0.92, 1.44, 0.36]} warna={KAYU_TUA} roughness={0.65} />
          {[0.34, 0.76, 1.18].map((y, i) => (
            <Balok key={y} posisi={[0, y, 0.19]} ukuran={[0.76, 0.24, 0.02]} warna={i === 1 ? look.baju : KERTAS} />
          ))}
        </>
      )}
      {kode === "fajar" && (
        /* Papan grafik simulasi cicilan & brankas berkas */
        <>
          <Balok posisi={[0, 0.9, 0]} ukuran={[0.98, 1.8, 0.08]} warna={GELAP} />
          <Balok posisi={[0, 1.15, 0.05]} ukuran={[0.86, 0.9, 0.02]} warna={KERTAS} />
          {[-0.24, -0.08, 0.08, 0.24].map((x, i) => (
            <Balok key={x} posisi={[x, 0.92 + i * 0.07, 0.07]} ukuran={[0.1, 0.22 + i * 0.14, 0.02]} warna={i % 2 === 0 ? look.baju : EMERALD} />
          ))}
        </>
      )}
      {kode === "sinta" && (
        /* Papan kalender jadwal kunjungan */
        <>
          <Balok posisi={[0, 0.85, 0]} ukuran={[0.98, 1.7, 0.1]} warna={KAYU} />
          <Balok posisi={[0, 1.18, 0.06]} ukuran={[0.84, 0.82, 0.02]} warna={KERTAS} />
          {[-0.22, 0, 0.22].flatMap((x) =>
            [1.36, 1.14, 0.92].map((y) => <Balok key={`${x}-${y}`} posisi={[x, y, 0.08]} ukuran={[0.16, 0.14, 0.02]} warna={look.aksen} />),
          )}
        </>
      )}
      {kode === "lia" && (
        /* Lemari arsip laporan harian + lampu status */
        <>
          <Balok posisi={[0, 0.8, 0]} ukuran={[0.82, 1.6, 0.42]} warna="#5B5852" roughness={0.6} />
          {[0.3, 0.72, 1.14, 1.46].map((y) => (
            <group key={y}>
              <Balok posisi={[0, y, 0.215]} ukuran={[0.7, 0.26, 0.02]} warna="#6E6A63" />
              <Balok posisi={[0, y, 0.23]} ukuran={[0.18, 0.03, 0.03]} warna={EMAS} />
            </group>
          ))}
        </>
      )}
    </group>
  );
}

function AksesoriMeja({ kode }: { kode: Agen }) {
  const look = TAMPILAN_AGEN[kode];
  return (
    <group position={[0, TINGGI_MEJA, LOKAL_MEJA.z]}>
      {/* Keyboard, mouse, mug, lampu meja, tumpukan kertas, tempat pensil */}
      <Balok posisi={[0.5, 0.004, 0.32]} ukuran={[0.26, 0.008, 0.22]} warna="#46423D" />
      <Balok posisi={[0, 0.015, 0.32]} ukuran={[0.5, 0.03, 0.17]} warna={GELAP} />
      <Balok posisi={[0, 0.032, 0.32]} ukuran={[0.44, 0.008, 0.12]} warna="#969086" />
      <Balok posisi={[0.5, 0.025, 0.32]} ukuran={[0.07, 0.035, 0.11]} warna="#DBD5C9" />
      <group position={[-0.82, 0, 0.14]}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.045, 0.1, 12]} />
          <meshStandardMaterial color={look.aksen} roughness={0.5} />
        </mesh>
        <Balok posisi={[0.06, 0.05, 0]} ukuran={[0.024, 0.06, 0.024]} warna={look.aksen} />
      </group>
      <group position={[-1.0, 0, -0.3]}>
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.08, 0.09, 0.025, 14]} />
          <meshStandardMaterial color={GELAP} roughness={0.5} />
        </mesh>
        <Balok posisi={[0, 0.2, 0]} ukuran={[0.024, 0.4, 0.024]} warna={GELAP} />
        <Balok posisi={[0.1, 0.4, 0]} ukuran={[0.24, 0.024, 0.024]} warna={GELAP} />
        <mesh position={[0.2, 0.37, 0]} rotation={[0, 0, 0.25]}>
          <cylinderGeometry args={[0.025, 0.09, 0.12, 12]} />
          <meshStandardMaterial color="#EAB052" emissive="#EAB052" emissiveIntensity={0.28} roughness={0.4} />
        </mesh>
      </group>
      <Balok posisi={[0.9, 0.05, -0.14]} ukuran={[0.3, 0.1, 0.4]} warna={KERTAS} />
      <Balok posisi={[0.9, 0.105, -0.14]} ukuran={[0.28, 0.01, 0.38]} warna="#E8DFCE" rotasi={[0, 0.1, 0]} />
      <Balok posisi={[-0.45, 0.004, 0.45]} ukuran={[0.08, 0.006, 0.08]} warna="#F5D96E" rotasi={[0, 0.2, 0]} />
      <Balok posisi={[-0.35, 0.004, 0.48]} ukuran={[0.08, 0.006, 0.08]} warna={look.aksen} rotasi={[0, -0.12, 0]} />
    </group>
  );
}

/** Satu ruangan pribadi agen lengkap dengan pintu, meja, monitor menyala, kursi, karpet, jam dinding, dan properti peran. */
function RuangAgen3D({
  kode,
  nama,
  peran,
  aktif,
  onFokus,
}: {
  kode: Agen;
  nama: string;
  peran: string;
  aktif: boolean;
  onFokus: (t: Titik) => void;
}) {
  const r = RUANG_AGEN[kode];
  const look = TAMPILAN_AGEN[kode];
  return (
    <group position={[r.pusatX, 0, r.sisi === -1 ? -SETENGAH_Z : SETENGAH_Z]} rotation={[0, r.sisi === -1 ? 0 : Math.PI, 0]}>
      {/* Lantai bersemu warna agen */}
      <mesh position={[0, 0.012, DALAM_RUANG / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[LEBAR_RUANG - 0.2, DALAM_RUANG - 0.2]} />
        <meshStandardMaterial color={look.aksen} transparent opacity={0.18} depthWrite={false} roughness={1} />
      </mesh>
      {/* Karpet, laci, jam dinding, bingkai gambar, tempat sampah */}
      <Balok posisi={[0, 0.014, 3.3]} ukuran={[3.8, 0.024, 2.8]} warna={look.baju} roughness={1} />
      <Balok posisi={[0, 0.022, 3.3]} ukuran={[3.4, 0.024, 2.4]} warna={look.aksen} roughness={1} />
      <Balok posisi={[0.82, 0.3, LOKAL_MEJA.z]} ukuran={[0.5, 0.55, 0.5]} warna={KAYU} roughness={0.6} />
      <group position={[-2.3, 2.1, 0.13]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.25, 0.25, 0.05, 18]} />
          <meshStandardMaterial color={GELAP} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.21, 0.21, 0.02, 18]} />
          <meshStandardMaterial color={KERTAS} roughness={0.4} />
        </mesh>
        <Balok posisi={[0, 0.06, 0.045]} ukuran={[0.02, 0.13, 0.01]} warna={GELAP} bayangan={false} />
        <Balok posisi={[0.05, 0, 0.045]} ukuran={[0.1, 0.02, 0.01]} warna={GELAP} rotasi={[0, 0, 0.5]} bayangan={false} />
      </group>
      <group position={[2.2, 1.9, 0.13]}>
        <Balok posisi={[0, 0, 0]} ukuran={[0.82, 0.56, 0.05]} warna={GELAP} />
        <Balok posisi={[0, 0, 0.03]} ukuran={[0.72, 0.46, 0.02]} warna="#DCE8E4" bayangan={false} />
        <Balok posisi={[-0.1, -0.08, 0.045]} ukuran={[0.38, 0.14, 0.01]} warna={look.baju} bayangan={false} />
        <Balok posisi={[0.18, 0.08, 0.045]} ukuran={[0.14, 0.14, 0.01]} warna={EMAS} bayangan={false} />
      </group>
      <mesh position={[LOKAL_TONG.x, 0.22, LOKAL_TONG.z]} castShadow>
        <cylinderGeometry args={[RADIUS_TONG_RUANG, RADIUS_TONG_RUANG * 0.85, 0.44, 12]} />
        <meshStandardMaterial color="#6D685E" roughness={0.65} />
      </mesh>

      <PintuRuang warna={look.baju} nama={nama} peran={peran} />
      <TanamanPot posisi={LOKAL_TANAMAN} />
      <PropertiPeran kode={kode} />

      <ZonaFokus titik={r.meja} onFokus={onFokus}>
        <Balok posisi={[0, TINGGI_MEJA - 0.04, LOKAL_MEJA.z]} ukuran={[SETENGAH_MEJA.x * 2, 0.08, SETENGAH_MEJA.z * 2]} warna={KAYU} roughness={0.55} />
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <Balok
              key={`${sx}-${sz}`}
              posisi={[sx * (SETENGAH_MEJA.x - 0.1), TINGGI_MEJA / 2 - 0.02, LOKAL_MEJA.z + sz * (SETENGAH_MEJA.z - 0.1)]}
              ukuran={[0.08, TINGGI_MEJA - 0.04, 0.08]}
              warna={LOGAM}
            />
          )),
        )}
        <group position={[0, TINGGI_MEJA, LOKAL_MEJA.z]}>
          <Balok posisi={[0, 0.02, 0]} ukuran={[0.18, 0.04, 0.12]} warna={GELAP} />
          <Balok posisi={[0, 0.3, 0]} ukuran={[0.06, 0.5, 0.06]} warna={GELAP} />
          <Balok posisi={[0, 0.6, 0]} ukuran={[0.92, 0.5, 0.05]} warna={GELAP} />
          <mesh position={[0, 0.6, 0.027]}>
            <planeGeometry args={[0.82, 0.4]} />
            <meshStandardMaterial
              color={aktif ? "#1E3A30" : "#282724"}
              emissive={aktif ? look.aksen : "#D9A45B"}
              emissiveIntensity={aktif ? 0.78 : 0.32}
            />
          </mesh>
          {[-0.11, -0.02, 0.07].map((y, i) => (
            <Balok key={y} posisi={[-0.14 + i * 0.03, 0.6 + y, 0.032]} ukuran={[0.42 - i * 0.07, 0.03, 0.004]} warna={look.aksen} bayangan={false} />
          ))}
          <Balok posisi={[0.25, 0.64, 0.032]} ukuran={[0.19, 0.14, 0.004]} warna={look.baju} bayangan={false} />
        </group>
        <AksesoriMeja kode={kode} />
        <KursiKantor posisi={LOKAL_KURSI} arah={Math.PI} warna={look.baju} />
      </ZonaFokus>
    </group>
  );
}

/** Mobil pajangan showroom di atas panggung putar yang bisa diklik ke halaman detail mobil. */
function MobilPajangan({
  posisi,
  putar,
  warna,
  data,
  onPilih,
}: {
  posisi: Titik;
  putar: number;
  warna: string;
  data?: DataMobil3D;
  onPilih: (id: number) => void;
}) {
  const ref = useRef<Group>(null);
  const [sorot, setSorot] = useState(false);
  useCursor(sorot && !!data);

  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.14;
  });

  return (
    <group position={[posisi.x, 0, posisi.z]}>
      {/* Panggung putar showroom + cincin lampu emerald/emas */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[RADIUS_PANGGUNG, RADIUS_PANGGUNG + 0.12, 0.12, 36]} />
        <meshStandardMaterial color="#F4F1EA" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[RADIUS_PANGGUNG - 0.1, RADIUS_PANGGUNG, 36]} />
        <meshBasicMaterial color={sorot ? EMAS : EMERALD} />
      </mesh>
      {/* Panggung tanpa mobil showroom tetap tampil kosong agar sesuai stok sebenarnya. */}
      <group
        ref={ref}
        visible={!!data}
        position={[0, 0.12, 0]}
        rotation-y={putar}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onPointerOver={(e) => { if (!data) return; e.stopPropagation(); setSorot(true); }}
        onPointerOut={() => setSorot(false)}
        onClick={(e) => { if (!data) return; e.stopPropagation(); if (e.delta <= 5) onPilih(data.id); }}
      >
        <Balok posisi={[0, 0.56, 0]} ukuran={[1.64, 0.56, 3.25]} warna={warna} roughness={0.35} metalness={0.25} />
        <Balok posisi={[0, 1.06, -0.14]} ukuran={[1.44, 0.46, 1.72]} warna={warna} roughness={0.35} metalness={0.2} />
        <Balok posisi={[0, 1.06, -0.14]} ukuran={[1.48, 0.34, 1.54]} warna="#253136" roughness={0.18} metalness={0.25} />
        {/* Lampu depan LED & belakang */}
        <Balok posisi={[0, 0.64, 1.63]} ukuran={[1.38, 0.1, 0.04]} warna="#FFF6DD" bayangan={false} />
        <Balok posisi={[0, 0.5, 1.63]} ukuran={[0.92, 0.12, 0.04]} warna="#1C211F" bayangan={false} />
        <Balok posisi={[0, 0.64, -1.63]} ukuran={[1.38, 0.1, 0.04]} warna="#C43038" bayangan={false} />
        {[-0.82, 0.82].flatMap((x) =>
          [-1.02, 1.02].map((z) => (
            <group key={`${x}-${z}`} position={[x, 0.32, z]} rotation={[0, 0, Math.PI / 2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.31, 0.31, 0.22, 18]} />
                <meshStandardMaterial color="#1E1D1B" roughness={0.75} />
              </mesh>
              <mesh>
                <cylinderGeometry args={[0.17, 0.17, 0.24, 14]} />
                <meshStandardMaterial color="#D8D4C9" roughness={0.3} metalness={0.6} />
              </mesh>
            </group>
          )),
        )}
      </group>
      {data && (
        <Html position={[0, 1.85, 0]} center distanceFactor={9.5} zIndexRange={[18, 0]} style={{ pointerEvents: "none" }}>
          <div className={`max-w-[180px] whitespace-nowrap rounded-lg border px-2 py-0.5 text-center shadow-sm backdrop-blur ${sorot ? "border-utama bg-utama text-white" : "border-garis bg-panel/95 text-teks"}`}>
            <p className="truncate text-[11px] font-bold leading-tight">{data.nama}</p>
            <p className={`truncate text-[9.5px] font-semibold ${sorot ? "text-[#F2C374]" : "text-utama"}`}>{data.harga}</p>
          </div>
        </Html>
      )}
    </group>
  );
}

function LoungePembeli({ onFokus }: { onFokus: (t: Titik) => void }) {
  const atasMeja = 0.42;
  return (
    <>
      <ZonaFokus titik={PUSAT_SOFA} onFokus={onFokus}>
        <Balok posisi={[PUSAT_SOFA.x, 0.24, PUSAT_SOFA.z]} ukuran={[SETENGAH_SOFA.x * 2, 0.42, SETENGAH_SOFA.z * 2]} warna="#C9B79C" roughness={0.9} />
        <Balok posisi={[PUSAT_SOFA.x, 0.6, PUSAT_SOFA.z + SETENGAH_SOFA.z - 0.1]} ukuran={[SETENGAH_SOFA.x * 2, 0.5, 0.2]} warna="#D9CBB4" roughness={0.9} />
        {([-1, 1] as const).map((s) => (
          <Balok key={s} posisi={[PUSAT_SOFA.x + s * (SETENGAH_SOFA.x - 0.1), 0.42, PUSAT_SOFA.z]} ukuran={[0.2, 0.5, SETENGAH_SOFA.z * 2]} warna="#BCA787" roughness={0.9} />
        ))}
        <Balok posisi={[PUSAT_SOFA.x - 0.68, 0.62, PUSAT_SOFA.z + 0.18]} ukuran={[0.44, 0.38, 0.14]} warna={EMERALD} rotasi={[-0.22, 0, 0.08]} roughness={0.9} />
        <Balok posisi={[PUSAT_SOFA.x + 0.68, 0.62, PUSAT_SOFA.z + 0.18]} ukuran={[0.44, 0.38, 0.14]} warna="#B9711E" rotasi={[-0.22, 0, -0.08]} roughness={0.9} />
      </ZonaFokus>

      <group position={[PUSAT_MEJA_KOPI.x, 0, PUSAT_MEJA_KOPI.z]}>
        <Balok posisi={[0, atasMeja - 0.02, 0]} ukuran={[SETENGAH_MEJA_KOPI.x * 2, 0.04, SETENGAH_MEJA_KOPI.z * 2]} warna={KAYU} roughness={0.5} />
        {[-0.6, 0.6].flatMap((x) =>
          [-0.27, 0.27].map((z) => <Balok key={`${x}-${z}`} posisi={[x, (atasMeja - 0.04) / 2, z]} ukuran={[0.06, atasMeja - 0.04, 0.06]} warna={LOGAM} />),
        )}
        <Balok posisi={[-0.28, atasMeja + 0.012, 0]} ukuran={[0.28, 0.02, 0.36]} warna={EMERALD} rotasi={[0, 0.18, 0]} />
        <Balok posisi={[-0.26, atasMeja + 0.025, 0.02]} ukuran={[0.24, 0.01, 0.3]} warna={KERTAS} rotasi={[0, 0.18, 0]} />
        <mesh position={[0.34, atasMeja + 0.05, 0.04]} castShadow>
          <cylinderGeometry args={[0.05, 0.045, 0.1, 12]} />
          <meshStandardMaterial color="#F5F1E7" roughness={0.5} />
        </mesh>
      </group>

      <group position={[PUSAT_RAK_BROSUR.x, 0, PUSAT_RAK_BROSUR.z]}>
        <Balok posisi={[0, 1.0, 0]} ukuran={[SETENGAH_RAK_BROSUR.x * 2, 2.0, SETENGAH_RAK_BROSUR.z * 2]} warna={KAYU_TUA} roughness={0.65} />
        {[0.35, 0.85, 1.35, 1.8].map((y, b) =>
          [-0.6, -0.2, 0.2, 0.6].map((x, k) => (
            <Balok key={`${b}-${k}`} posisi={[x, y, -SETENGAH_RAK_BROSUR.z - 0.005]} ukuran={[0.3, 0.36, 0.02]} warna={WARNA_BUKU[(b + k) % WARNA_BUKU.length]!} />
          )),
        )}
      </group>

      {TANAMAN_AULA.map((p) => <TanamanPot key={`${p.x}-${p.z}`} posisi={p} />)}
      <Balok posisi={[PINTU_UTAMA_X, 0.014, 9.2]} ukuran={[2.6, 0.028, 1.0]} warna={EMERALD} roughness={1} />
      <Balok posisi={[PINTU_UTAMA_X, 0.03, 9.2]} ukuran={[2.35, 0.012, 0.8]} warna="#EAE2D3" roughness={1} />
    </>
  );
}

function PapanMerekLorong({ namaShowroom }: { namaShowroom: string }) {
  return (
    <group position={[-18.86, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <Balok posisi={[0, 1.62, 0.04]} ukuran={[3.5, 1.52, 0.08]} warna={EMERALD} roughness={0.55} />
      <Balok posisi={[0, 1.62, 0.09]} ukuran={[3.3, 1.32, 0.02]} warna={EMAS} roughness={0.35} />
      <Balok posisi={[0, 1.62, 0.11]} ukuran={[3.16, 1.18, 0.02]} warna="#141518" roughness={0.55} />
      <Balok posisi={[0, 0.02, 0.7]} ukuran={[2.8, 0.03, 1.0]} warna="#EAE2D3" roughness={1} />
      <EmblemMerek3D posisi={[-1.02, 1.62, 0.13]} ukuran={0.78} />
      <TeksPapan posisi={[0.42, 1.62, 0.13]} lebar={2.05} tinggi={0.78} teks={NAMA_APLIKASI} subteks={namaShowroom} rata="left" />
    </group>
  );
}

/** Papan tugas fisik di dinding utara aula showroom (CanvasTexture agar tertutup dinding secara alami). */
function PapanTugasDinding({ tugas, onFokus }: { tugas: readonly DataTugas3D[]; onFokus: (t: Titik) => void }) {
  const tampil = tugas.slice(0, 4);
  const kunci = tampil.map((t) => `${t.id}:${t.agen}:${t.ringkasan}`).join("|");
  const tekstur = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 264;
    const g = c.getContext("2d")!;
    g.fillStyle = "#FFFFFF";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = EMERALD;
    g.fillRect(0, 0, c.width, 54);
    g.fillStyle = "#FFFFFF";
    g.font = '800 26px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    g.textBaseline = "middle";
    g.fillText("Papan Kerja Tim AI", 24, 28);
    g.fillStyle = EMAS;
    g.beginPath();
    g.arc(c.width - 30, 28, 8, 0, Math.PI * 2);
    g.fill();

    if (tampil.length === 0) {
      g.fillStyle = "#79807C";
      g.font = '600 22px "Plus Jakarta Sans", "Segoe UI", sans-serif';
      g.fillText("Semua agen sedang siaga.", 24, 110);
    } else {
      tampil.forEach((t, i) => {
        const y = 92 + i * 44;
        g.fillStyle = i % 2 === 0 ? "#F7F6F2" : "#FFFFFF";
        g.fillRect(14, y - 18, c.width - 28, 36);
        g.fillStyle = EMERALD;
        g.font = '800 20px "Plus Jakarta Sans", "Segoe UI", sans-serif';
        g.fillText(`${t.agen}:`, 24, y);
        g.fillStyle = "#3E4542";
        g.font = '500 20px "Plus Jakarta Sans", "Segoe UI", sans-serif';
        const ringkas = t.ringkasan.length > 48 ? `${t.ringkasan.slice(0, 47)}…` : t.ringkasan;
        g.fillText(ringkas, 114, y, c.width - 138);
      });
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci]);

  useEffect(() => () => tekstur.dispose(), [tekstur]);

  return (
    <ZonaFokus titik={PUSAT_PAPAN_TUGAS} onFokus={onFokus}>
      <Balok
        posisi={[PUSAT_PAPAN_TUGAS.x, 1.68, PUSAT_PAPAN_TUGAS.z]}
        ukuran={[SETENGAH_PAPAN_TUGAS.x * 2 + 0.16, 1.62, SETENGAH_PAPAN_TUGAS.z * 2]}
        warna="#1C2420"
        roughness={0.45}
      />
      <mesh position={[PUSAT_PAPAN_TUGAS.x, 1.68, PUSAT_PAPAN_TUGAS.z + 0.08]}>
        <planeGeometry args={[SETENGAH_PAPAN_TUGAS.x * 2, 1.48]} />
        <meshBasicMaterial map={tekstur} toneMapped={false} />
      </mesh>
    </ZonaFokus>
  );
}

const DekorasiStatis = memo(function DekorasiStatis({
  namaShowroom,
  onFokus,
}: {
  namaShowroom: string;
  onFokus: (t: Titik) => void;
}) {
  return (
    <>
      <LoungePembeli onFokus={onFokus} />
      <Balok posisi={[-5.5, 0.012, 0]} ukuran={[24, 0.024, 1.5]} warna="#AD9C82" roughness={1} />
      <Balok posisi={[-5.5, 0.02, 0]} ukuran={[23.6, 0.024, 1.05]} warna="#DBD0BA" roughness={1} />
      {TANAMAN_LORONG.map((p) => <TanamanPot key={`${p.x}-${p.z}`} posisi={p} />)}
      <PapanMerekLorong namaShowroom={namaShowroom} />
    </>
  );
});

export function FurniturShowroom({
  agen,
  mobil,
  tugas,
  namaShowroom,
  onFokus,
  onPilihMobil,
}: {
  agen: readonly DataAgen3D[];
  mobil: readonly DataMobil3D[];
  tugas: readonly DataTugas3D[];
  namaShowroom: string;
  onFokus: (t: Titik) => void;
  onPilihMobil: (id: number) => void;
}) {
  return (
    <group>
      {URUTAN_AGEN.map((kode) => {
        const d = agen.find((a) => a.kode === kode);
        return (
          <RuangAgen3D
            key={kode}
            kode={kode}
            nama={d?.nama ?? kode}
            peran={d?.peran ?? ""}
            aktif={!!d?.aktif}
            onFokus={onFokus}
          />
        );
      })}
      {PANGGUNG_MOBIL.map((m, i) => (
        <MobilPajangan key={i} posisi={m.posisi} putar={m.putar} warna={mobil[i]?.warna ?? m.warna} data={mobil[i]} onPilih={onPilihMobil} />
      ))}
      <DekorasiStatis namaShowroom={namaShowroom} onFokus={onFokus} />
      <PapanTugasDinding tugas={tugas} onFokus={onFokus} />
    </group>
  );
}
