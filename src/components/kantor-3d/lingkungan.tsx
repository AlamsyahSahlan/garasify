"use client";

import { useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { Group } from "three";
import {
  BATAS_AULA_X,
  BATAS_RUANG_UTARA_X,
  DALAM_RUANG,
  PINTU_UTAMA_X,
  penyekatRuangX,
  segmenDindingLorong,
  SETENGAH_LEBAR_PINTU_UTAMA,
  SETENGAH_LORONG_Z,
  SETENGAH_X,
  SETENGAH_Z,
  TEBAL_DINDING,
  TINGGI_DINDING,
  TINGGI_POTONG_DINDING,
  type SisiRuang,
  type Titik,
} from "@/lib/kantor-3d";
import { Balok, EmblemMerek3D, TeksPapan } from "@/components/kantor-3d/balok";
import { NAMA_APLIKASI } from "@/lib/merek";

const EMERALD = "#14533E";
const EMAS = "#D99438";
const KREM_MEREK = "#F7F6F2";
const DINDING = "#F5F2EA";
const LIS_DINDING = "#BDB4A0";
const LANTAI_UTAMA = "#EBE5D8";
const LANTAI_LORONG = "#DDD5C4";
const LANTAI_AULA = "#E7DEC9";
const BATU = "#9E9584";
const BATU_TERANG = "#DCD4C4";
const RANGKA_GELAP = "#272C2A";
const KACA = "#BFD6D8";

const JALAN_MULAI_Z = 12.2;
const JALAN_AKHIR_Z = 24.6;
const LEBAR_JALAN_MASUK = 4.6;
const JALAN_RAYA_MULAI_Z = JALAN_AKHIR_Z + 2;
const LEBAR_JALAN_RAYA = 6.4;
const JALAN_RAYA_TENGAH_Z = JALAN_RAYA_MULAI_Z + LEBAR_JALAN_RAYA / 2;

const SEGMEN_LORONG: Record<SisiRuang, { x1: number; x2: number }[]> = {
  [-1]: segmenDindingLorong(-1),
  1: segmenDindingLorong(1),
};
const PENYEKAT: Record<SisiRuang, number[]> = {
  [-1]: penyekatRuangX(-1),
  1: penyekatRuangX(1),
};

function DindingLurus({ dari, ke }: { dari: Titik; ke: Titik }) {
  const datar = Math.abs(ke.z - dari.z) < 1e-6;
  const panjang = datar ? Math.abs(ke.x - dari.x) : Math.abs(ke.z - dari.z);
  const tengah: [number, number, number] = [(dari.x + ke.x) / 2, TINGGI_DINDING / 2, (dari.z + ke.z) / 2];
  const ukuran: [number, number, number] = datar
    ? [panjang, TINGGI_DINDING, TEBAL_DINDING]
    : [TEBAL_DINDING, TINGGI_DINDING, panjang];
  return <Balok posisi={tengah} ukuran={ukuran} warna={DINDING} roughness={0.9} />;
}

/** Dinding lorong memendek halus seperti potongan denah saat kamera berada tinggi agar isi ruangan terlihat jelas. */
function DindingLorong({ sisi }: { sisi: SisiRuang }) {
  const ref = useRef<Group>(null);
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const target = state.camera.position.y > TINGGI_POTONG_DINDING ? 0.3 : 1;
    g.scale.y += (target - g.scale.y) * Math.min(1, dt * 6);
  });
  const z = sisi * SETENGAH_LORONG_Z;
  return (
    <group ref={ref}>
      {SEGMEN_LORONG[sisi].map((seg) => {
        const panjang = seg.x2 - seg.x1;
        const cx = (seg.x1 + seg.x2) / 2;
        return (
          <group key={seg.x1}>
            <Balok posisi={[cx, TINGGI_DINDING / 2, z]} ukuran={[panjang, TINGGI_DINDING, TEBAL_DINDING]} warna={DINDING} roughness={0.9} />
            <Balok posisi={[cx, 0.08, z]} ukuran={[panjang, 0.16, TEBAL_DINDING + 0.04]} warna={LIS_DINDING} roughness={0.65} />
            <Balok posisi={[cx, TINGGI_DINDING - 0.05, z]} ukuran={[panjang, 0.1, TEBAL_DINDING + 0.04]} warna={LIS_DINDING} roughness={0.65} />
          </group>
        );
      })}
    </group>
  );
}

function JendelaLuar({ posisi, rotY }: { posisi: [number, number, number]; rotY: number }) {
  return (
    <group position={posisi} rotation={[0, rotY, 0]}>
      <Balok posisi={[0, 0, 0]} ukuran={[1.9, 1.35, 0.1]} warna={RANGKA_GELAP} roughness={0.6} />
      <Balok posisi={[0, 0, 0.03]} ukuran={[1.7, 1.15, 0.06]} warna={KACA} roughness={0.18} />
      <Balok posisi={[0, 0, 0.07]} ukuran={[0.06, 1.15, 0.04]} warna={RANGKA_GELAP} />
      <Balok posisi={[0, 0, 0.07]} ukuran={[1.7, 0.06, 0.04]} warna={RANGKA_GELAP} />
      <Balok posisi={[0, -0.74, 0.1]} ukuran={[2.2, 0.08, 0.28]} warna={BATU_TERANG} roughness={0.75} />
    </group>
  );
}

function FasadShowroom({ namaShowroom }: { namaShowroom: string }) {
  const luarX = SETENGAH_X + 0.1;
  const luarZ = SETENGAH_Z + 0.1;
  const pintuKiri = PINTU_UTAMA_X - SETENGAH_LEBAR_PINTU_UTAMA;
  const pintuKanan = PINTU_UTAMA_X + SETENGAH_LEBAR_PINTU_UTAMA;
  const panjangPenuh = SETENGAH_X * 2 + 1.2;
  const dalamPenuh = SETENGAH_Z * 2 + 1.2;
  const selatanKiri = pintuKiri - (-SETENGAH_X - 0.6);
  const selatanKanan = SETENGAH_X + 0.6 - pintuKanan;
  const lebarDaun = SETENGAH_LEBAR_PINTU_UTAMA - 0.16;

  return (
    <group>
      {/* Parapet hijau racing emerald + lis emas di puncak dinding luar */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <Balok posisi={[0, TINGGI_DINDING + 0.14, s * SETENGAH_Z]} ukuran={[panjangPenuh, 0.28, 0.5]} warna={EMERALD} roughness={0.5} />
          <Balok posisi={[s * SETENGAH_X, TINGGI_DINDING + 0.14, 0]} ukuran={[0.5, 0.28, dalamPenuh]} warna={EMERALD} roughness={0.5} />
          <Balok posisi={[0, TINGGI_DINDING + 0.3, s * SETENGAH_Z]} ukuran={[panjangPenuh, 0.04, 0.16]} warna={EMAS} roughness={0.35} />
          <Balok posisi={[s * SETENGAH_X, TINGGI_DINDING + 0.3, 0]} ukuran={[0.16, 0.04, dalamPenuh]} warna={EMAS} roughness={0.35} />
          <Balok posisi={[s * (luarX + 0.15), 0.22, 0]} ukuran={[0.3, 0.44, dalamPenuh + 0.6]} warna={BATU} roughness={0.85} />
        </group>
      ))}
      <Balok posisi={[0, 0.22, -(luarZ + 0.15)]} ukuran={[panjangPenuh + 0.6, 0.44, 0.3]} warna={BATU} roughness={0.85} />
      <Balok posisi={[-SETENGAH_X - 0.6 + selatanKiri / 2, 0.22, luarZ + 0.15]} ukuran={[selatanKiri, 0.44, 0.3]} warna={BATU} roughness={0.85} />
      <Balok posisi={[pintuKanan + selatanKanan / 2, 0.22, luarZ + 0.15]} ukuran={[selatanKanan, 0.44, 0.3]} warna={BATU} roughness={0.85} />

      {[-14.5, -5.5, 3.5, 11.8, 16.5].map((x) => <JendelaLuar key={`u-${x}`} posisi={[x, 1.7, -luarZ - 0.02]} rotY={Math.PI} />)}
      {[-14.5, -5.5, 3.5, 9.6].map((x) => <JendelaLuar key={`s-${x}`} posisi={[x, 1.7, luarZ + 0.02]} rotY={0} />)}
      {[-6.5, 0, 6.5].map((z) => (
        <group key={`sp-${z}`}>
          <JendelaLuar posisi={[-luarX - 0.02, 1.7, z]} rotY={-Math.PI / 2} />
          <JendelaLuar posisi={[luarX + 0.02, 1.7, z]} rotY={Math.PI / 2} />
        </group>
      ))}

      {/* Pintu masuk kaca showroom + kanopi + papan nama Garasify */}
      {[pintuKiri + 0.08, pintuKanan - 0.08].map((x) => (
        <Balok key={x} posisi={[x, 1.4, SETENGAH_Z]} ukuran={[0.16, 2.8, 0.36]} warna={EMERALD} roughness={0.5} />
      ))}
      <Balok posisi={[PINTU_UTAMA_X, 2.65, SETENGAH_Z]} ukuran={[SETENGAH_LEBAR_PINTU_UTAMA * 2, 0.3, 0.36]} warna={EMERALD} roughness={0.5} />
      {([-1, 1] as const).map((s) => {
        const x = PINTU_UTAMA_X + s * (lebarDaun / 2 + 0.01);
        return (
          <group key={s}>
            <mesh position={[x, 1.25, SETENGAH_Z]}>
              <boxGeometry args={[lebarDaun, 2.4, 0.05]} />
              <meshStandardMaterial color="#CFE3DC" transparent opacity={0.32} roughness={0.1} depthWrite={false} />
            </mesh>
            <Balok posisi={[x, 2.45, SETENGAH_Z]} ukuran={[lebarDaun, 0.08, 0.08]} warna={RANGKA_GELAP} />
            <Balok posisi={[x, 0.06, SETENGAH_Z]} ukuran={[lebarDaun, 0.12, 0.08]} warna={RANGKA_GELAP} />
            <Balok posisi={[PINTU_UTAMA_X + s * 0.14, 1.1, SETENGAH_Z + 0.07]} ukuran={[0.04, 0.7, 0.05]} warna={EMAS} roughness={0.3} />
          </group>
        );
      })}

      {/* Tangga masuk & keset */}
      <Balok posisi={[PINTU_UTAMA_X, 0.12, 10.6]} ukuran={[4.2, 0.24, 1.2]} warna={BATU_TERANG} roughness={0.8} />
      <Balok posisi={[PINTU_UTAMA_X, 0.06, 11.7]} ukuran={[4.6, 0.12, 1.0]} warna="#C9C0AE" roughness={0.8} />
      <Balok posisi={[PINTU_UTAMA_X, 0.255, 10.65]} ukuran={[2.6, 0.03, 0.72]} warna={EMERALD} roughness={1} />
      <Balok posisi={[PINTU_UTAMA_X, 0.275, 10.65]} ukuran={[2.35, 0.012, 0.52]} warna={KREM_MEREK} roughness={1} />

      {/* Kanopi showroom + papan merek */}
      <Balok posisi={[PINTU_UTAMA_X, 3.3, 11.5]} ukuran={[6.8, 0.22, 3.4]} warna={EMERALD} roughness={0.5} />
      <Balok posisi={[PINTU_UTAMA_X, 3.3, 13.2]} ukuran={[6.9, 0.28, 0.1]} warna={EMAS} roughness={0.35} />
      {[PINTU_UTAMA_X - 3.05, PINTU_UTAMA_X + 3.05].map((x) => (
        <group key={x}>
          <Balok posisi={[x, 1.6, 12.9]} ukuran={[0.18, 3.2, 0.18]} warna={KREM_MEREK} roughness={0.5} />
          <Balok posisi={[x, 0.08, 12.9]} ukuran={[0.34, 0.16, 0.34]} warna={BATU} roughness={0.8} />
        </group>
      ))}
      <Balok posisi={[PINTU_UTAMA_X, 3.185, 11.5]} ukuran={[6.4, 0.02, 3.0]} warna="#FFF4D8" roughness={0.3} bayangan={false} />
      <pointLight position={[PINTU_UTAMA_X, 3.0, 11.8]} intensity={7} distance={9} color="#FFE9BF" />

      {[PINTU_UTAMA_X - 2.4, PINTU_UTAMA_X + 2.4].map((x) => (
        <Balok key={x} posisi={[x, 3.6, 10.5]} ukuran={[0.14, 0.4, 0.14]} warna={RANGKA_GELAP} />
      ))}
      <Balok posisi={[PINTU_UTAMA_X, 4.18, 10.5]} ukuran={[6.0, 1.24, 0.2]} warna={EMERALD} roughness={0.5} />
      <Balok posisi={[PINTU_UTAMA_X, 4.18, 10.62]} ukuran={[5.8, 1.04, 0.04]} warna={EMAS} roughness={0.35} />
      <Balok posisi={[PINTU_UTAMA_X, 4.18, 10.64]} ukuran={[5.6, 0.9, 0.04]} warna="#0F3D2D" roughness={0.5} />
      <EmblemMerek3D posisi={[PINTU_UTAMA_X - 2.15, 4.18, 10.68]} ukuran={0.8} />
      <TeksPapan
        posisi={[PINTU_UTAMA_X + 0.45, 4.18, 10.68]}
        lebar={4.1}
        tinggi={0.82}
        teks={NAMA_APLIKASI}
        subteks={namaShowroom}
        rata="left"
      />

      {[PINTU_UTAMA_X - 2.6, PINTU_UTAMA_X + 2.6].map((x) => (
        <group key={x} position={[x, 0, 10.8]}>
          <Balok posisi={[0, 0.3, 0]} ukuran={[0.88, 0.6, 0.88]} warna={KREM_MEREK} roughness={0.65} />
          <Balok posisi={[0, 0.62, 0]} ukuran={[0.76, 0.04, 0.76]} warna="#5B4636" roughness={1} />
          <mesh position={[0, 1.0, 0]} castShadow>
            <sphereGeometry args={[0.48, 12, 10]} />
            <meshStandardMaterial color="#4B7B58" roughness={0.9} />
          </mesh>
          <mesh position={[0.18, 1.38, 0.05]} castShadow>
            <sphereGeometry args={[0.28, 10, 8]} />
            <meshStandardMaterial color="#679665" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const GEDUNG_SEKITAR: readonly { pos: [number, number]; ukuran: [number, number, number]; hadap: "+x" | "-x" | "+z" | "-z"; warna: string }[] = [
  { pos: [-14, -26], ukuran: [14, 10, 8], hadap: "+z", warna: "#EFE8DA" },
  { pos: [8, -27], ukuran: [12, 13, 8], hadap: "+z", warna: "#D7DFCE" },
  { pos: [29, -23], ukuran: [10, 9, 8], hadap: "+z", warna: "#E7D7BC" },
  { pos: [-35, -4], ukuran: [8, 9, 16], hadap: "+x", warna: "#D7DFCE" },
  { pos: [-35, 16], ukuran: [8, 7, 10], hadap: "+x", warna: "#EFE8DA" },
  { pos: [35, -6], ukuran: [8, 11, 14], hadap: "-x", warna: "#CDE0D7" },
  { pos: [35, 14], ukuran: [8, 8, 10], hadap: "-x", warna: "#E7D7BC" },
  { pos: [-22, 42], ukuran: [12, 8, 8], hadap: "-z", warna: "#EFE8DA" },
  { pos: [0, 42], ukuran: [14, 11, 8], hadap: "-z", warna: "#D7DFCE" },
  { pos: [22, 42], ukuran: [10, 7, 8], hadap: "-z", warna: "#E7D7BC" },
];

const POHON_LUAR: readonly [number, number, number][] = [
  [-15, 17, 1], [-8, 21, 1.15], [1, 16.5, 0.95], [6.5, 21, 1.1], [22, 18, 1.2], [26, 22, 1],
  [-23, 15, 1.1], [-27, 21, 1], [-25, -6, 1.1], [-26, 3, 1], [-24, 9, 1.2],
  [-12, -14.5, 1.1], [2, -15, 1], [16, -14.5, 1.15], [-24, -14, 1.2], [25, -12, 1], [25, 0, 1.1], [24, 7, 1.2],
];

function Pohon({ x, z, skala }: { x: number; z: number; skala: number }) {
  return (
    <group position={[x, 0, z]}>
      <Balok posisi={[0, 0.8 * skala, 0]} ukuran={[0.4 * skala, 1.6 * skala, 0.4 * skala]} warna="#7A593C" roughness={0.9} />
      <mesh position={[0, 2.5 * skala, 0]} castShadow>
        <sphereGeometry args={[1.3 * skala, 12, 10]} />
        <meshStandardMaterial color="#58855D" roughness={0.9} />
      </mesh>
      <mesh position={[0.75 * skala, 3.2 * skala, 0.3 * skala]} castShadow>
        <sphereGeometry args={[0.88 * skala, 10, 8]} />
        <meshStandardMaterial color="#729E6E" roughness={0.9} />
      </mesh>
    </group>
  );
}

function GedungSekitar({ pos: [x, z], ukuran: [w, h, d], hadap, warna }: (typeof GEDUNG_SEKITAR)[number]) {
  const sejajarX = hadap === "+z" || hadap === "-z";
  const lebarMuka = sejajarX ? w : d;
  const geser = (sejajarX ? d : w) / 2 + 0.03;
  const tanda = hadap.startsWith("+") ? 1 : -1;
  const kolom = Math.max(1, Math.floor((lebarMuka - 1) / 2.5));
  const baris = Math.max(1, Math.floor((h - 3) / 2.6));
  const letak = (sepanjang: number, y: number): [number, number, number] =>
    sejajarX ? [x + sepanjang, y, z + tanda * geser] : [x + tanda * geser, y, z + sepanjang];
  const ukuranJendela: [number, number, number] = sejajarX ? [1.3, 1.5, 0.06] : [0.06, 1.5, 1.3];
  const ukuranDasar: [number, number, number] = sejajarX ? [lebarMuka - 1, 2, 0.08] : [0.08, 2, lebarMuka - 1];
  return (
    <group>
      <Balok posisi={[x, h / 2, z]} ukuran={[w, h, d]} warna={warna} roughness={0.85} />
      <Balok posisi={[x, h + 0.2, z]} ukuran={[w + 0.5, 0.4, d + 0.5]} warna={EMERALD} roughness={0.6} />
      <Balok posisi={letak(0, 1.2)} ukuran={ukuranDasar} warna={RANGKA_GELAP} roughness={0.55} />
      {Array.from({ length: baris }, (_, b) =>
        Array.from({ length: kolom }, (_, k) => (
          <Balok key={`${b}-${k}`} posisi={letak((k - (kolom - 1) / 2) * 2.4, 3.6 + b * 2.6)} ukuran={ukuranJendela} warna={KACA} roughness={0.22} />
        )),
      )}
    </group>
  );
}

function MobilJalan({ x, warna, arah }: { x: number; warna: string; arah: 1 | -1 }) {
  const z = JALAN_RAYA_MULAI_Z + (arah === 1 ? LEBAR_JALAN_RAYA * 0.72 : LEBAR_JALAN_RAYA * 0.28);
  return (
    <group position={[x, 0, z]} rotation={[0, arah === 1 ? 0 : Math.PI, 0]}>
      <Balok posisi={[0, 0.65, 0]} ukuran={[3.8, 0.7, 1.7]} warna={warna} roughness={0.45} />
      <Balok posisi={[-0.2, 1.24, 0]} ukuran={[2.0, 0.58, 1.5]} warna={warna} roughness={0.45} />
      <Balok posisi={[-0.2, 1.26, 0]} ukuran={[1.8, 0.4, 1.54]} warna={RANGKA_GELAP} roughness={0.25} />
      <Balok posisi={[1.92, 0.7, 0.55]} ukuran={[0.06, 0.15, 0.3]} warna="#FFF0C4" roughness={0.3} />
      <Balok posisi={[1.92, 0.7, -0.55]} ukuran={[0.06, 0.15, 0.3]} warna="#FFF0C4" roughness={0.3} />
      {[-1.2, 1.2].flatMap((dx) =>
        [-0.85, 0.85].map((dz) => (
          <mesh key={`${dx}-${dz}`} position={[dx, 0.35, dz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.35, 0.3, 14]} />
            <meshStandardMaterial color="#23221F" roughness={0.8} />
          </mesh>
        )),
      )}
    </group>
  );
}

function HalamanLuar() {
  const panjangJalan = JALAN_AKHIR_Z - JALAN_MULAI_Z;
  const tengahJalanZ = (JALAN_MULAI_Z + JALAN_AKHIR_Z) / 2;
  const sambungan = Array.from({ length: Math.floor(panjangJalan / 1.5) }, (_, i) => JALAN_MULAI_Z + (i + 1) * 1.5);
  const garisRumput = Array.from({ length: 14 }, (_, i) => -52 + i * 8);
  const marka = Array.from({ length: 20 }, (_, i) => -57 + i * 6);
  const pagarTanaman: readonly [number, number][] = [
    [-18.6, PINTU_UTAMA_X - LEBAR_JALAN_MASUK / 2 - 0.3],
    [PINTU_UTAMA_X + LEBAR_JALAN_MASUK / 2 + 0.3, 18.6],
  ];

  return (
    <group>
      {/* Rumput & garis halaman */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color="#B3C69A" roughness={1} />
      </mesh>
      {garisRumput.map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x + 4, -0.005, 18.5]} receiveShadow>
          <planeGeometry args={[4, JALAN_RAYA_MULAI_Z - 12]} />
          <meshStandardMaterial color="#BCCCA4" roughness={1} />
        </mesh>
      ))}

      {/* Jalan masuk showroom */}
      <Balok posisi={[PINTU_UTAMA_X, 0.02, tengahJalanZ]} ukuran={[LEBAR_JALAN_MASUK, 0.04, panjangJalan]} warna={BATU_TERANG} roughness={0.9} />
      {sambungan.map((z) => <Balok key={z} posisi={[PINTU_UTAMA_X, 0.045, z]} ukuran={[LEBAR_JALAN_MASUK, 0.01, 0.04]} warna="#C2B79F" roughness={1} />)}
      <Balok posisi={[PINTU_UTAMA_X, 0.046, tengahJalanZ]} ukuran={[0.12, 0.01, panjangJalan]} warna={EMAS} roughness={0.55} />
      {([-1, 1] as const).map((s) => (
        <Balok key={s} posisi={[PINTU_UTAMA_X + s * (LEBAR_JALAN_MASUK / 2 + 0.08), 0.05, tengahJalanZ]} ukuran={[0.16, 0.1, panjangJalan]} warna={BATU} roughness={0.8} />
      ))}
      <Balok posisi={[0, 0.016, 11.0]} ukuran={[SETENGAH_X * 2 + 2.4, 0.032, 1.2]} warna="#DFD5C2" roughness={0.95} />

      {/* Pagar tanaman + bunga */}
      {pagarTanaman.map(([a, b]) => {
        const panjang = b - a;
        if (panjang <= 0.6) return null;
        const bunga = Array.from({ length: Math.floor(panjang / 1.15) }, (_, i) => a + 0.6 + i * 1.15);
        return (
          <group key={a}>
            <Balok posisi={[(a + b) / 2, 0.4, 12.0]} ukuran={[panjang, 0.8, 0.9]} warna="#58845C" roughness={0.95} />
            <Balok posisi={[(a + b) / 2, 0.84, 12.0]} ukuran={[panjang - 0.2, 0.12, 0.7]} warna="#749E6E" roughness={0.95} />
            {bunga.map((x, i) => (
              <Balok key={x} posisi={[x, 0.55 + (i % 3) * 0.1, 12.46]} ukuran={[0.12, 0.12, 0.05]} warna={[EMAS, KREM_MEREK, "#E49A7E"][i % 3]!} roughness={0.7} />
            ))}
          </group>
        );
      })}

      {/* Lampu taman + bangku */}
      {[PINTU_UTAMA_X - LEBAR_JALAN_MASUK / 2 - 0.7, PINTU_UTAMA_X + LEBAR_JALAN_MASUK / 2 + 0.7].flatMap((x) =>
        [15, 19.5, 24].map((z) => (
          <group key={`${x}-${z}`} position={[x, 0, z]}>
            <Balok posisi={[0, 0.1, 0]} ukuran={[0.3, 0.2, 0.3]} warna={BATU} roughness={0.8} />
            <Balok posisi={[0, 1.6, 0]} ukuran={[0.1, 3.0, 0.1]} warna={RANGKA_GELAP} roughness={0.6} />
            <Balok posisi={[0, 3.12, 0]} ukuran={[0.4, 0.08, 0.4]} warna={EMERALD} roughness={0.5} />
            <mesh position={[0, 2.95, 0]}>
              <boxGeometry args={[0.3, 0.26, 0.3]} />
              <meshStandardMaterial color="#FFF0C4" emissive="#FFE49C" emissiveIntensity={0.85} roughness={0.4} />
            </mesh>
          </group>
        )),
      )}
      {[-12, -2, 6.2].map((x) => (
        <group key={x} position={[x, 0, 11.0]}>
          <Balok posisi={[0, 0.45, 0]} ukuran={[1.8, 0.08, 0.5]} warna="#C69A66" roughness={0.6} />
          <Balok posisi={[0, 0.8, -0.22]} ukuran={[1.8, 0.45, 0.06]} warna="#C69A66" roughness={0.6} />
          {[-0.8, 0.8].map((dx) => <Balok key={dx} posisi={[dx, 0.22, 0]} ukuran={[0.08, 0.44, 0.44]} warna={RANGKA_GELAP} />)}
        </group>
      ))}

      {/* Trotoar, jalan raya, mobil lewat */}
      <Balok posisi={[0, 0.01, JALAN_AKHIR_Z + 1]} ukuran={[240, 0.02, 2]} warna="#E2DAC7" roughness={0.95} />
      <Balok posisi={[0, 0.06, JALAN_RAYA_MULAI_Z - 0.08]} ukuran={[240, 0.12, 0.16]} warna="#B5AA96" roughness={0.8} />
      <Balok posisi={[0, 0.01, JALAN_RAYA_TENGAH_Z]} ukuran={[240, 0.02, LEBAR_JALAN_RAYA]} warna="#595E5C" roughness={0.95} />
      <Balok posisi={[0, 0.06, JALAN_RAYA_MULAI_Z + LEBAR_JALAN_RAYA + 0.08]} ukuran={[240, 0.12, 0.16]} warna="#B5AA96" roughness={0.8} />
      <Balok posisi={[0, 0.01, JALAN_RAYA_MULAI_Z + LEBAR_JALAN_RAYA + 1]} ukuran={[240, 0.02, 2]} warna="#E2DAC7" roughness={0.95} />
      {marka.map((x) => <Balok key={x} posisi={[x, 0.025, JALAN_RAYA_TENGAH_Z]} ukuran={[3, 0.01, 0.16]} warna="#F7F6F2" roughness={0.8} />)}
      <Balok posisi={[0, 0.025, JALAN_RAYA_MULAI_Z + 0.5]} ukuran={[240, 0.01, 0.08]} warna={EMAS} roughness={0.8} />

      <MobilJalan x={-22} warna={EMERALD} arah={1} />
      <MobilJalan x={9} warna={EMAS} arah={-1} />
      <MobilJalan x={33} warna="#F7F6F2" arah={1} />

      {GEDUNG_SEKITAR.map((g) => <GedungSekitar key={`${g.pos[0]}-${g.pos[1]}`} {...g} />)}
      {POHON_LUAR.map(([x, z, s]) => <Pohon key={`${x}-${z}`} x={x} z={z} skala={s} />)}
    </group>
  );
}

/** Lantai klik-untuk-berjalan, dinding ruangan (dengan potongan denah), eksterior showroom, dan pencahayaan. */
export function LingkunganShowroom({
  namaShowroom,
  onKlikLantai,
  ukuranBayangan,
}: {
  namaShowroom: string;
  onKlikLantai: (titik: Titik) => void;
  ukuranBayangan: number;
}) {
  const tekanRef = useRef<{ x: number; y: number } | null>(null);
  const lebarAula = SETENGAH_X - BATAS_AULA_X;
  const lebarTelukUtara = BATAS_AULA_X - BATAS_RUANG_UTARA_X;
  const lebarLorong = BATAS_AULA_X + SETENGAH_X;

  function saatPointerTurun(e: ThreeEvent<PointerEvent>) {
    tekanRef.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
  }

  function saatPointerNaik(e: ThreeEvent<PointerEvent>) {
    const tekan = tekanRef.current;
    tekanRef.current = null;
    if (!tekan) return;
    if (Math.hypot(e.nativeEvent.clientX - tekan.x, e.nativeEvent.clientY - tekan.y) <= 5) {
      e.stopPropagation();
      onKlikLantai({ x: e.point.x, z: e.point.z });
    }
  }

  return (
    <group>
      <HalamanLuar />

      {/* Lantai utama gedung (menerima klik tujuan jalan pemain) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow onPointerDown={saatPointerTurun} onPointerUp={saatPointerNaik}>
        <planeGeometry args={[SETENGAH_X * 2, SETENGAH_Z * 2]} />
        <meshStandardMaterial color={LANTAI_UTAMA} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-SETENGAH_X + lebarLorong / 2, 0.008, 0]} receiveShadow>
        <planeGeometry args={[lebarLorong, SETENGAH_LORONG_Z * 2]} />
        <meshStandardMaterial color={LANTAI_LORONG} roughness={0.96} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BATAS_AULA_X + lebarAula / 2, 0.01, 0]} receiveShadow>
        <planeGeometry args={[lebarAula, SETENGAH_Z * 2]} />
        <meshStandardMaterial color={LANTAI_AULA} roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BATAS_RUANG_UTARA_X + lebarTelukUtara / 2, 0.01, -SETENGAH_Z + DALAM_RUANG / 2]} receiveShadow>
        <planeGeometry args={[lebarTelukUtara, DALAM_RUANG]} />
        <meshStandardMaterial color={LANTAI_AULA} roughness={0.94} />
      </mesh>

      {/* Dinding luar gedung */}
      <DindingLurus dari={{ x: -SETENGAH_X, z: -SETENGAH_Z }} ke={{ x: SETENGAH_X, z: -SETENGAH_Z }} />
      <DindingLurus dari={{ x: -SETENGAH_X, z: SETENGAH_Z }} ke={{ x: PINTU_UTAMA_X - SETENGAH_LEBAR_PINTU_UTAMA, z: SETENGAH_Z }} />
      <DindingLurus dari={{ x: PINTU_UTAMA_X + SETENGAH_LEBAR_PINTU_UTAMA, z: SETENGAH_Z }} ke={{ x: SETENGAH_X, z: SETENGAH_Z }} />
      <DindingLurus dari={{ x: -SETENGAH_X, z: -SETENGAH_Z }} ke={{ x: -SETENGAH_X, z: SETENGAH_Z }} />
      <DindingLurus dari={{ x: SETENGAH_X, z: -SETENGAH_Z }} ke={{ x: SETENGAH_X, z: SETENGAH_Z }} />

      {/* Sekat 5 ruangan agen + dinding lorong cutaway */}
      {([-1, 1] as const).map((sisi) => (
        <group key={sisi}>
          {PENYEKAT[sisi].map((x) => (
            <DindingLurus key={x} dari={{ x, z: sisi * SETENGAH_LORONG_Z }} ke={{ x, z: sisi * SETENGAH_Z }} />
          ))}
          <DindingLorong sisi={sisi} />
        </group>
      ))}

      <FasadShowroom namaShowroom={namaShowroom} />

      {/* Pencahayaan alami hangat */}
      <ambientLight intensity={0.52} />
      <hemisphereLight args={["#FFF9EF", "#D9D1BF", 1.18]} />
      <directionalLight
        position={[-6, 18, 10]}
        intensity={1.85}
        color="#FFF7EC"
        castShadow
        shadow-mapSize={[ukuranBayangan, ukuranBayangan]}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-radius={3}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <pointLight position={[-8, 2.5, 0]} intensity={8} distance={16} color="#FFF2DC" />
      <pointLight position={[4, 2.5, 0]} intensity={8} distance={16} color="#FFF2DC" />
      <pointLight position={[13.6, 2.8, -2]} intensity={12} distance={18} color="#FFF4E0" />
      <pointLight position={[13.6, 2.6, 6]} intensity={8} distance={14} color="#FFF2DC" />
    </group>
  );
}
