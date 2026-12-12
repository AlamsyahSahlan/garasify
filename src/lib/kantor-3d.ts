import type { Agen } from "@/lib/types";

/** Posisi di lantai (sumbu x dan z three.js; y ke atas). */
export type Titik = { x: number; z: number };
/** Rintangan berbentuk kotak di lantai. */
export type Kotak = { x1: number; z1: number; x2: number; z2: number };
export type TombolGerak = { maju: boolean; mundur: boolean; kiri: boolean; kanan: boolean };

export const LANTAI: Kotak = { x1: -13, z1: -9, x2: 13, z2: 9 };
export const RADIUS_PEMAIN = 0.45;
export const KECEPATAN = 4.6; // satuan per detik
export const JARAK_BICARA = 2.4;
export const AWAL_PEMAIN: Titik = { x: 0, z: 6 };

export type TataMeja = { kode: Agen; meja: Titik; warnaBaju: string; warnaRambut: string; kulit: string; rambutPanjang: boolean };

/** Lima meja agen di sisi kanan kantor; agen berdiri di belakang meja menghadap ke depan (+z). */
export const TATA_MEJA: TataMeja[] = [
  { kode: "rara", meja: { x: 2.5, z: -5 }, warnaBaju: "#7C5CFF", warnaRambut: "#2B1D14", kulit: "#F1C7A1", rambutPanjang: true },
  { kode: "dimas", meja: { x: 6.8, z: -5 }, warnaBaju: "#FF7A2F", warnaRambut: "#1A1410", kulit: "#D9A27A", rambutPanjang: false },
  { kode: "sinta", meja: { x: 11, z: -5 }, warnaBaju: "#14A37F", warnaRambut: "#4A2A18", kulit: "#E8B48E", rambutPanjang: true },
  { kode: "fajar", meja: { x: 4.6, z: 1.2 }, warnaBaju: "#E0A100", warnaRambut: "#151210", kulit: "#C98F68", rambutPanjang: false },
  { kode: "lia", meja: { x: 9.4, z: 1.2 }, warnaBaju: "#E0457B", warnaRambut: "#3A2418", kulit: "#F3CFAE", rambutPanjang: true },
];

/** Tempat pemain berdiri untuk bicara dengan agen: di depan meja. */
export function titikBicara(t: TataMeja): Titik {
  return { x: t.meja.x, z: t.meja.z + 1.1 };
}

/** Mobil pajangan di area showroom (kiri). */
export const TATA_MOBIL: { posisi: Titik; putar: number }[] = [
  { posisi: { x: -9.4, z: -4.6 }, putar: 0.55 },
  { posisi: { x: -4.2, z: -5 }, putar: -0.45 },
  { posisi: { x: -8.6, z: 2.6 }, putar: 0.25 },
];
export const RADIUS_PANGGUNG = 2.5;

export const TANAMAN: Titik[] = [{ x: -12.2, z: -8.2 }, { x: 12.2, z: -8.2 }, { x: -12.2, z: 8.2 }, { x: 0.3, z: -8.2 }];

/** Semua rintangan lantai: meja (beserta agen di belakangnya), panggung mobil, dan pot tanaman. */
export function daftarRintangan(): Kotak[] {
  const meja = TATA_MEJA.map(({ meja: m }) => ({ x1: m.x - 1.25, z1: m.z - 1.55, x2: m.x + 1.25, z2: m.z + 0.6 }));
  const panggung = TATA_MOBIL.map(({ posisi: p }) => ({ x1: p.x - 2.1, z1: p.z - 2.1, x2: p.x + 2.1, z2: p.z + 2.1 }));
  const tanaman = TANAMAN.map((p) => ({ x1: p.x - 0.45, z1: p.z - 0.45, x2: p.x + 0.45, z2: p.z + 0.45 }));
  return [...meja, ...panggung, ...tanaman];
}

/**
 * Arah gerak di lantai dari tombol, relatif terhadap kamera (seperti game orang ketiga).
 * `azimut` = sudut kamera mengelilingi pemain (OrbitControls.getAzimuthalAngle); 0 berarti kamera di +z melihat ke -z.
 */
export function arahGerak(t: TombolGerak, azimut: number): Titik {
  const maju = Number(t.maju) - Number(t.mundur);
  const kanan = Number(t.kanan) - Number(t.kiri);
  if (maju === 0 && kanan === 0) return { x: 0, z: 0 };
  const depan = { x: -Math.sin(azimut), z: -Math.cos(azimut) };
  const sisi = { x: Math.cos(azimut), z: -Math.sin(azimut) };
  const x = depan.x * maju + sisi.x * kanan;
  const z = depan.z * maju + sisi.z * kanan;
  const panjang = Math.hypot(x, z);
  return { x: x / panjang, z: z / panjang };
}

export function bertabrakan(p: Titik, r: number, k: Kotak): boolean {
  const dx = Math.max(k.x1 - p.x, 0, p.x - k.x2);
  const dz = Math.max(k.z1 - p.z, 0, p.z - k.z2);
  return dx * dx + dz * dz < r * r;
}

/** Satu langkah gerak: sumbu x dan z dicoba terpisah agar pemain bisa meluncur di sepanjang meja atau dinding. */
export function langkah(p: Titik, arah: Titik, dt: number, rintangan: Kotak[], batas: Kotak = LANTAI, r = RADIUS_PEMAIN): Titik {
  const jarak = KECEPATAN * Math.min(dt, 0.1);
  const jepit = (v: number, a: number, b: number) => Math.min(b - r, Math.max(a + r, v));
  const kenaRintangan = (t: Titik) => rintangan.some((k) => bertabrakan(t, r, k));
  let hasil = { ...p };
  const cobaX = { x: jepit(p.x + arah.x * jarak, batas.x1, batas.x2), z: hasil.z };
  if (!kenaRintangan(cobaX)) hasil = cobaX;
  const cobaZ = { x: hasil.x, z: jepit(p.z + arah.z * jarak, batas.z1, batas.z2) };
  if (!kenaRintangan(cobaZ)) hasil = cobaZ;
  return hasil;
}

/** Agen yang cukup dekat untuk diajak bicara (tombol E), atau null. */
export function agenTerdekat(p: Titik, maks = JARAK_BICARA): Agen | null {
  let terbaik: { kode: Agen; jarak: number } | null = null;
  for (const t of TATA_MEJA) {
    const b = titikBicara(t);
    const jarak = Math.hypot(p.x - b.x, p.z - b.z);
    if (jarak <= maks && (!terbaik || jarak < terbaik.jarak)) terbaik = { kode: t.kode, jarak };
  }
  return terbaik?.kode ?? null;
}

/** Tombol keyboard yang dipakai kantor 3D; mengembalikan nama arah, "bicara", atau null. */
export function bacaTombol(key: string): keyof TombolGerak | "bicara" | null {
  const k = key.toLowerCase();
  if (k === "w" || k === "arrowup") return "maju";
  if (k === "s" || k === "arrowdown") return "mundur";
  if (k === "a" || k === "arrowleft") return "kiri";
  if (k === "d" || k === "arrowright") return "kanan";
  if (k === "e") return "bicara";
  return null;
}
