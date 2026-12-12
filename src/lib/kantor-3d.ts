import type { Agen } from "@/lib/types";

/** Titik 2D di lantai showroom (sumbu x ke timur, z ke selatan; y ke atas). */
export type Titik = { readonly x: number; readonly z: number };
export type Titik3 = { readonly x: number; readonly y: number; readonly z: number };
/** Kotak rintangan di lantai. */
export type Kotak = { readonly x1: number; readonly z1: number; readonly x2: number; readonly z2: number };
export type ArahInput = "maju" | "mundur" | "kiri" | "kanan";
export type SisiRuang = -1 | 1;
export type LokasiAgen = "meja" | "ruang";
export type JenisRute = "pindah" | "bebas";
export type JenisKursi = "meja" | "sofa";

/**
 * Denah gedung showroom Garasify: 38 x 20 unit (pusat lantai di 0, 0).
 * Sisi utara memiliki 2 ruangan agen (Rara, Dimas) dan teluk pajangan mobil #1.
 * Sisi selatan memiliki 3 ruangan agen (Fajar, Sinta, Lia).
 * Lorong membentang di tengah menuju Aula Showroom timur berisi 2 panggung mobil, lounge pembeli, dan papan tugas.
 */
export const SETENGAH_X = 19;
export const SETENGAH_Z = 10;
export const TINGGI_DINDING = 2.8;
export const TEBAL_DINDING = 0.2;
export const TINGGI_POTONG_DINDING = 5.0;

export const BATAS_KANTOR: Kotak = {
  x1: -SETENGAH_X + TEBAL_DINDING,
  x2: SETENGAH_X - TEBAL_DINDING,
  z1: -SETENGAH_Z + TEBAL_DINDING,
  z2: SETENGAH_Z - TEBAL_DINDING,
};

export const RADIUS_PEMAIN = 0.35;
export const KECEPATAN_PEMAIN = 3.6;
export const KECEPATAN_AGEN = 2.2;
export const AWAL_PEMAIN: Titik = { x: -0.5, z: 0 };
/** Menghadap timur (+x) ke arah Aula Showroom agar kamera di belakang pemain berada di lorong yang lega. */
export const ARAH_AWAL_PEMAIN = Math.PI / 2;

export const URUTAN_AGEN: readonly Agen[] = ["rara", "dimas", "fajar", "sinta", "lia"];

export const SETENGAH_LORONG_Z = 3;
export const LEBAR_RUANG = 9;
export const DALAM_RUANG = 7;
export const SETENGAH_PINTU = 1.0;
export const BATAS_AULA_X = 8;
export const BATAS_RUANG_UTARA_X = -SETENGAH_X + LEBAR_RUANG * 2;
const AWAL_DERET_X = -SETENGAH_X;

export const JUMLAH_RUANG_PER_SISI: Record<SisiRuang, number> = {
  [-1]: 2,
  1: 3,
};

export type TampilanAgen = {
  baju: string;
  aksen: string;
  celana: string;
  kulit: string;
  rambut: string;
  gayaRambut: "panjang" | "pendek" | "sanggul" | "bob" | "runcing";
  kacamata?: boolean;
};

export const TAMPILAN_AGEN: Record<Agen, TampilanAgen> = {
  rara: { baju: "#5B3EB8", aksen: "#A992F0", celana: "#272932", kulit: "#F0C5A2", rambut: "#2A1B14", gayaRambut: "sanggul" },
  dimas: { baju: "#14533E", aksen: "#5EC29A", celana: "#242B28", kulit: "#D9A47B", rambut: "#181512", gayaRambut: "pendek" },
  fajar: { baju: "#B9711E", aksen: "#F2C478", celana: "#2A2622", kulit: "#C9916B", rambut: "#1A1613", gayaRambut: "runcing", kacamata: true },
  sinta: { baju: "#0E6E64", aksen: "#6AD0C4", celana: "#232B2B", kulit: "#E6B48F", rambut: "#3C2418", gayaRambut: "bob" },
  lia: { baju: "#9E2B57", aksen: "#EA94B4", celana: "#2B2428", kulit: "#F2CCA9", rambut: "#2E1C16", gayaRambut: "panjang", kacamata: true },
};

export const TAMPILAN_PEMAIN: TampilanAgen = {
  baju: "#F4F2EC",
  aksen: "#14533E",
  celana: "#25302C",
  kulit: "#DFA982",
  rambut: "#191512",
  gayaRambut: "pendek",
};

/** Konversi koordinat lokal ruangan (x kanan, z dari dinding belakang 0 menuju pintu 7) ke koordinat dunia. */
export function ruangKeDunia(pusatX: number, sisi: SisiRuang, lokal: Titik): Titik {
  return sisi === -1
    ? { x: pusatX + lokal.x, z: -SETENGAH_Z + lokal.z }
    : { x: pusatX - lokal.x, z: SETENGAH_Z - lokal.z };
}

export const LOKAL_MEJA: Titik = { x: 0, z: 2.2 };
export const LOKAL_KURSI: Titik = { x: 0, z: 3.3 };
export const LOKAL_POROS: Titik = { x: 0, z: 5.0 };
export const LOKAL_SAPA: Titik = { x: 0, z: 6.35 };
export const LOKAL_PINTU: Titik = { x: 0, z: DALAM_RUANG };
/** Titik jalan-jalan yang semua terhubung lurus ke POROS tanpa menabrak meja atau kursi. */
const LOKAL_JALAN: readonly Titik[] = [
  { x: -3.1, z: 3.4 },
  { x: 3.1, z: 3.6 },
  { x: -2.5, z: 5.8 },
  { x: 2.5, z: 5.8 },
  { x: -3.2, z: 4.8 },
];
export const LOKAL_PROPS: Titik = { x: 3.3, z: 0.55 };
export const LOKAL_TANAMAN: Titik = { x: -3.7, z: 0.8 };
export const RADIUS_TANAMAN_RUANG = 0.4;
export const LOKAL_TONG: Titik = { x: 1.8, z: 2.0 };
export const RADIUS_TONG_RUANG = 0.2;

export const SETENGAH_MEJA: Titik = { x: 1.2, z: 0.6 };
export const SETENGAH_KURSI = 0.35;

export type RuangAgen = {
  kode: Agen;
  pusatX: number;
  sisi: SisiRuang;
  meja: Titik;
  kursi: Titik;
  poros: Titik;
  sapa: Titik;
  pintu: Titik;
  jalan: readonly Titik[];
  tanaman: Titik;
  tong: Titik;
  props: Titik;
};

const LETAK_RUANG: Record<Agen, { slot: number; sisi: SisiRuang }> = {
  rara: { slot: 0, sisi: -1 },
  dimas: { slot: 1, sisi: -1 },
  fajar: { slot: 0, sisi: 1 },
  sinta: { slot: 1, sisi: 1 },
  lia: { slot: 2, sisi: 1 },
};

function bangunRuang(kode: Agen): RuangAgen {
  const { slot, sisi } = LETAK_RUANG[kode];
  const pusatX = AWAL_DERET_X + LEBAR_RUANG * slot + LEBAR_RUANG / 2;
  const dunia = (lokal: Titik) => ruangKeDunia(pusatX, sisi, lokal);
  return {
    kode,
    pusatX,
    sisi,
    meja: dunia(LOKAL_MEJA),
    kursi: dunia(LOKAL_KURSI),
    poros: dunia(LOKAL_POROS),
    sapa: dunia(LOKAL_SAPA),
    pintu: dunia(LOKAL_PINTU),
    jalan: LOKAL_JALAN.map(dunia),
    tanaman: dunia(LOKAL_TANAMAN),
    tong: dunia(LOKAL_TONG),
    props: dunia(LOKAL_PROPS),
  };
}

export const RUANG_AGEN = Object.fromEntries(
  URUTAN_AGEN.map((kode) => [kode, bangunRuang(kode)]),
) as Record<Agen, RuangAgen>;

/** Tiga panggung pajangan mobil di teluk timur laut dan Aula Showroom timur. */
export const PANGGUNG_MOBIL: readonly { posisi: Titik; putar: number; warna: string }[] = [
  { posisi: { x: 3.5, z: -6.4 }, putar: 0.42, warna: "#164A39" },
  { posisi: { x: 13.6, z: -5.2 }, putar: -0.45, warna: "#8C262E" },
  { posisi: { x: 13.6, z: 1.0 }, putar: 0.35, warna: "#D8D6CE" },
];
export const RADIUS_PANGGUNG = 2.05;

/** Lounge calon pembeli di sisi tenggara Aula Showroom. */
export const PUSAT_SOFA: Titik = { x: 10.6, z: 7.4 };
export const SETENGAH_SOFA: Titik = { x: 1.4, z: 0.5 };
export const PUSAT_MEJA_KOPI: Titik = { x: 10.6, z: 5.4 };
export const SETENGAH_MEJA_KOPI: Titik = { x: 0.7, z: 0.35 };
export const PUSAT_RAK_BROSUR: Titik = { x: 10.5, z: 9.65 };
export const SETENGAH_RAK_BROSUR: Titik = { x: 0.9, z: 0.2 };
export const PUSAT_PAPAN_TUGAS: Titik = { x: 13.6, z: -9.85 };
export const SETENGAH_PAPAN_TUGAS: Titik = { x: 2.2, z: 0.06 };

/** Pintu kaca utama showroom di dinding selatan sisi timur. */
export const PINTU_UTAMA_X = 15.2;
export const SETENGAH_LEBAR_PINTU_UTAMA = 1.5;

export const TANAMAN_AULA: readonly Titik[] = [
  { x: 17.9, z: -8.8 },
  { x: 17.9, z: 6.2 },
  { x: 13.0, z: 9.2 },
  { x: 17.4, z: 9.2 },
];
export const TANAMAN_LORONG: readonly Titik[] = [
  { x: -17.9, z: -2.1 },
  { x: -17.9, z: 2.1 },
  { x: -0.2, z: -2.3 },
  { x: 7.0, z: 2.3 },
];

export type Kursi = {
  id: string;
  jenis: JenisKursi;
  label: string;
  posisi: Titik;
  arah: number;
  keluar: Titik;
};

export const JARAK_KURSI = 1.4;
export const JARAK_INTERAKSI_AGEN = 2.6;
const JARAK_KELUAR_KURSI = 0.9;
const JARAK_KELUAR_SOFA = 1.0;

function titikKeluar(posisi: Titik, arah: number, belakang: number): Titik {
  return { x: posisi.x - Math.sin(arah) * belakang, z: posisi.z - Math.cos(arah) * belakang };
}

function kursiMeja(kode: Agen): Kursi {
  const r = RUANG_AGEN[kode];
  const arah = Math.atan2(r.meja.x - r.kursi.x, r.meja.z - r.kursi.z);
  return {
    id: `meja-${kode}`,
    jenis: "meja",
    label: "kursi kerja",
    posisi: r.kursi,
    arah,
    keluar: titikKeluar(r.kursi, arah, JARAK_KELUAR_KURSI),
  };
}

export const DAFTAR_KURSI: readonly Kursi[] = [
  ...URUTAN_AGEN.map(kursiMeja),
  ...([-0.6, 0.6] as const).map((dx, i): Kursi => {
    const posisi = { x: PUSAT_SOFA.x + dx, z: PUSAT_SOFA.z - 0.02 };
    return {
      id: `sofa-${i}`,
      jenis: "sofa",
      label: "sofa showroom",
      posisi,
      arah: Math.PI,
      keluar: titikKeluar(posisi, Math.PI, -JARAK_KELUAR_SOFA),
    };
  }),
];

export const KURSI_DARI_ID: ReadonlyMap<string, Kursi> = new Map(DAFTAR_KURSI.map((k) => [k.id, k]));

export function kotakDi(pusat: Titik, sx: number, sz: number): Kotak {
  return { x1: pusat.x - sx, x2: pusat.x + sx, z1: pusat.z - sz, z2: pusat.z + sz };
}

export function jarak2D(a: Titik, b: Titik): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Segmen dinding lorong di sisi utara (2 ruang) atau selatan (3 ruang), dengan celah pintu di tiap ruangan. */
export function segmenDindingLorong(sisi: SisiRuang): { x1: number; x2: number }[] {
  const jumlah = JUMLAH_RUANG_PER_SISI[sisi];
  const akhirX = AWAL_DERET_X + LEBAR_RUANG * jumlah;
  const hasil: { x1: number; x2: number }[] = [];
  let kursor = -SETENGAH_X;
  for (let slot = 0; slot < jumlah; slot += 1) {
    const pusatX = AWAL_DERET_X + LEBAR_RUANG * slot + LEBAR_RUANG / 2;
    hasil.push({ x1: kursor, x2: pusatX - SETENGAH_PINTU });
    kursor = pusatX + SETENGAH_PINTU;
  }
  hasil.push({ x1: kursor, x2: akhirX });
  return hasil;
}

/** Koordinat x dinding penyekat antar ruangan pada sisi utara atau selatan. */
export function penyekatRuangX(sisi: SisiRuang): number[] {
  const jumlah = JUMLAH_RUANG_PER_SISI[sisi];
  const hasil: number[] = [];
  for (let i = 1; i <= jumlah; i += 1) {
    hasil.push(AWAL_DERET_X + LEBAR_RUANG * i);
  }
  return hasil;
}

const SETENGAH_TEBAL = TEBAL_DINDING / 2;

export function rintanganDinding(): Kotak[] {
  const kotak: Kotak[] = [];
  for (const sisi of [-1, 1] as const) {
    const dekat = sisi * SETENGAH_LORONG_Z;
    const jauh = sisi * SETENGAH_Z;
    for (const x of penyekatRuangX(sisi)) {
      kotak.push({ x1: x - SETENGAH_TEBAL, x2: x + SETENGAH_TEBAL, z1: Math.min(dekat, jauh), z2: Math.max(dekat, jauh) });
    }
    for (const seg of segmenDindingLorong(sisi)) {
      kotak.push({ x1: seg.x1, x2: seg.x2, z1: dekat - SETENGAH_TEBAL, z2: dekat + SETENGAH_TEBAL });
    }
  }
  return kotak;
}

export function rintanganFurnitur(): Kotak[] {
  const meja = URUTAN_AGEN.map((k) => kotakDi(RUANG_AGEN[k].meja, SETENGAH_MEJA.x, SETENGAH_MEJA.z));
  const tanamanRuang = URUTAN_AGEN.map((k) => kotakDi(RUANG_AGEN[k].tanaman, RADIUS_TANAMAN_RUANG, RADIUS_TANAMAN_RUANG));
  const tong = URUTAN_AGEN.map((k) => kotakDi(RUANG_AGEN[k].tong, RADIUS_TONG_RUANG, RADIUS_TONG_RUANG));
  const props = URUTAN_AGEN.map((k) => kotakDi(RUANG_AGEN[k].props, 0.55, 0.28));
  const mobil = PANGGUNG_MOBIL.map((m) => kotakDi(m.posisi, 1.75, 1.75));
  const sofa = kotakDi(PUSAT_SOFA, SETENGAH_SOFA.x, SETENGAH_SOFA.z);
  const mejaKopi = kotakDi(PUSAT_MEJA_KOPI, SETENGAH_MEJA_KOPI.x, SETENGAH_MEJA_KOPI.z);
  const rak = kotakDi(PUSAT_RAK_BROSUR, SETENGAH_RAK_BROSUR.x, SETENGAH_RAK_BROSUR.z);
  const tanamanLuar = [...TANAMAN_AULA, ...TANAMAN_LORONG].map((p) => kotakDi(p, 0.4, 0.4));
  return [...meja, ...tanamanRuang, ...tong, ...props, ...mobil, sofa, mejaKopi, rak, ...tanamanLuar];
}

export function rintanganKursi(): Kotak[] {
  return URUTAN_AGEN.map((k) => kotakDi(RUANG_AGEN[k].kursi, SETENGAH_KURSI, SETENGAH_KURSI));
}

export function rintanganPemain(): Kotak[] {
  return [...rintanganFurnitur(), ...rintanganKursi(), ...rintanganDinding()];
}

/** Dinding dalam dan luar gedung (dengan celah pintu utama) untuk mencegah kamera menembus dinding. */
export function penghalangKamera(): Kotak[] {
  const luarX = SETENGAH_X + SETENGAH_TEBAL;
  const luarZ = SETENGAH_Z + SETENGAH_TEBAL;
  const kiriPintu = PINTU_UTAMA_X - SETENGAH_LEBAR_PINTU_UTAMA;
  const kananPintu = PINTU_UTAMA_X + SETENGAH_LEBAR_PINTU_UTAMA;
  return [
    ...rintanganDinding(),
    { x1: -luarX, x2: luarX, z1: -luarZ, z2: -SETENGAH_Z + SETENGAH_TEBAL },
    { x1: -luarX, x2: kiriPintu, z1: SETENGAH_Z - SETENGAH_TEBAL, z2: luarZ },
    { x1: kananPintu, x2: luarX, z1: SETENGAH_Z - SETENGAH_TEBAL, z2: luarZ },
    { x1: -luarX, x2: -SETENGAH_X + SETENGAH_TEBAL, z1: -luarZ, z2: luarZ },
    { x1: SETENGAH_X - SETENGAH_TEBAL, x2: luarX, z1: -luarZ, z2: luarZ },
  ];
}

/** Jarak bebas dari titik fokus ke arah kamera sebelum mengenai dinding setinggi `tinggi`, atau `jarakMaks`. */
export function jarakBebasKamera(asal: Titik3, arah: Titik3, jarakMaks: number, kotakDaftar: readonly Kotak[], tinggi: number): number {
  let terdekat = jarakMaks;
  for (const k of kotakDaftar) {
    let tMin = 0;
    let tMax = terdekat;
    const sumbu: [number, number, number, number][] = [
      [asal.x, arah.x, k.x1, k.x2],
      [asal.y, arah.y, 0, tinggi],
      [asal.z, arah.z, k.z1, k.z2],
    ];
    let kena = true;
    for (const [o, d, lo, hi] of sumbu) {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) {
          kena = false;
          break;
        }
        continue;
      }
      const t1 = (lo - o) / d;
      const t2 = (hi - o) / d;
      tMin = Math.max(tMin, Math.min(t1, t2));
      tMax = Math.min(tMax, Math.max(t1, t2));
      if (tMin > tMax) {
        kena = false;
        break;
      }
    }
    if (kena && tMin < terdekat) {
      terdekat = tMin;
    }
  }
  return terdekat;
}

export function bertabrakan(p: Titik, r: number, k: Kotak): boolean {
  const dx = Math.max(k.x1 - p.x, 0, p.x - k.x2);
  const dz = Math.max(k.z1 - p.z, 0, p.z - k.z2);
  return dx * dx + dz * dz < r * r;
}

export function jepitKeBatas(p: Titik, batas: Kotak, r: number): Titik {
  return {
    x: Math.min(batas.x2 - r, Math.max(batas.x1 + r, p.x)),
    z: Math.min(batas.z2 - r, Math.max(batas.z1 + r, p.z)),
  };
}

/** Gerak meluncur di sepanjang dinding/furnitur dengan uji sumbu x dan z terpisah. */
export function gerakDenganTabrakan(p: Titik, delta: Titik, r: number, rintangan: readonly Kotak[], batas: Kotak): Titik {
  const kena = (t: Titik) => rintangan.some((k) => bertabrakan(t, r, k));
  let hasil = { ...p };
  const cobaX = jepitKeBatas({ x: p.x + delta.x, z: hasil.z }, batas, r);
  if (!kena(cobaX)) hasil = cobaX;
  const cobaZ = jepitKeBatas({ x: hasil.x, z: p.z + delta.z }, batas, r);
  if (!kena(cobaZ)) hasil = cobaZ;
  return hasil;
}

/** Arah tombol gerak relatif terhadap vektor pandang kamera di bidang lantai. */
export function arahDariInput(tombol: ReadonlySet<ArahInput>, depanKamera: Titik): Titik {
  const panjang = Math.hypot(depanKamera.x, depanKamera.z) || 1;
  const fx = depanKamera.x / panjang;
  const fz = depanKamera.z / panjang;
  const rx = -fz;
  const rz = fx;
  let x = 0;
  let z = 0;
  if (tombol.has("maju")) { x += fx; z += fz; }
  if (tombol.has("mundur")) { x -= fx; z -= fz; }
  if (tombol.has("kanan")) { x += rx; z += rz; }
  if (tombol.has("kiri")) { x -= rx; z -= rz; }
  const mag = Math.hypot(x, z);
  return mag === 0 ? { x: 0, z: 0 } : { x: x / mag, z: z / mag };
}

export function bacaTombolGerak(code: string): ArahInput | null {
  switch (code) {
    case "KeyW":
    case "ArrowUp":
      return "maju";
    case "KeyS":
    case "ArrowDown":
      return "mundur";
    case "KeyA":
    case "ArrowLeft":
      return "kiri";
    case "KeyD":
    case "ArrowRight":
      return "kanan";
    default:
      return null;
  }
}

export function ikutiRute(posisi: Titik, rute: readonly Titik[], jarakLangkah: number): { posisi: Titik; rute: readonly Titik[] } {
  let sekarang = posisi;
  let sisa = jarakLangkah;
  let idx = 0;
  while (idx < rute.length && sisa > 0) {
    const target = rute[idx]!;
    const d = jarak2D(sekarang, target);
    if (d <= sisa) {
      sekarang = target;
      sisa -= d;
      idx += 1;
    } else {
      const t = sisa / d;
      sekarang = { x: sekarang.x + (target.x - sekarang.x) * t, z: sekarang.z + (target.z - sekarang.z) * t };
      sisa = 0;
    }
  }
  return { posisi: sekarang, rute: idx === 0 ? rute : rute.slice(idx) };
}

function putarKe(sekarang: number, target: number, dt: number): number {
  const beda = Math.atan2(Math.sin(target - sekarang), Math.cos(target - sekarang));
  return sekarang + beda * Math.min(1, dt * 8);
}

function sudutKe(dari: Titik, ke: Titik): number {
  return Math.atan2(ke.x - dari.x, ke.z - dari.z);
}

export function lokasiUntukAktif(aktif: boolean): LokasiAgen {
  return aktif ? "meja" : "ruang";
}

export function titikLokasi(kode: Agen, lokasi: LokasiAgen): Titik {
  return lokasi === "meja" ? RUANG_AGEN[kode].kursi : RUANG_AGEN[kode].poros;
}

export function arahHadapLokasi(kode: Agen, lokasi: LokasiAgen): number {
  const r = RUANG_AGEN[kode];
  const asal = titikLokasi(kode, lokasi);
  const target = lokasi === "meja" ? r.meja : r.pintu;
  return sudutKe(asal, target);
}

export function ruteAntarLokasi(kode: Agen, dari: LokasiAgen, ke: LokasiAgen): Titik[] {
  if (dari === ke) return [];
  const r = RUANG_AGEN[kode];
  return ke === "meja" ? [r.poros, r.kursi] : [r.poros];
}

export type KondisiAgen = {
  posisi: Titik;
  arah: number;
  lokasi: LokasiAgen;
  rute: readonly Titik[];
  jenisRute: JenisRute;
  berjalan: boolean;
  menyapa: boolean;
  dudukSantai: boolean;
  jedaDetik: number;
  indeksJalan: number;
  acak: number;
};

export type KondisiPemain = {
  posisi: Titik;
  arah: number;
  tujuan: Titik | null;
  macetDetik: number;
  kursiId: string | null;
  berjalan: boolean;
};

export type StatusAdegan = {
  tombol: Set<ArahInput>;
  depanKamera: Titik;
  pemain: KondisiPemain;
  agen: Record<Agen, KondisiAgen>;
  tujuanAgen: Record<Agen, LokasiAgen>;
  penyapa: Agen | null;
  orangPertama: boolean;
};

export const MARGIN_MASUK_SAPA = 0;
export const MARGIN_KELUAR_SAPA = 0.8;
const SETENGAH_LEBAR_KESET = 1.15;
const DALAM_KESET = 1.35;
const JEDA_MIN = 0.35;
const RENTANG_JEDA = 0.95;
const PELUANG_DUDUK = 0.3;
const DUDUK_MIN = 3.0;
const RENTANG_DUDUK = 3.0;
const JARAK_KURSI_TERISI = 0.6;
const JARAK_SAMPAI_TUJUAN = 0.14;
const BATAS_MACET = 0.6;

export function diZonaSapa(kode: Agen, pemain: Titik, margin: number): boolean {
  const r = RUANG_AGEN[kode];
  const dalam = pemain.z * r.sisi;
  if (dalam < SETENGAH_LORONG_Z - (DALAM_KESET + margin) || dalam > SETENGAH_Z) {
    return false;
  }
  const setengahLebar = dalam > SETENGAH_LORONG_Z ? LEBAR_RUANG / 2 : SETENGAH_LEBAR_KESET + margin;
  return Math.abs(pemain.x - r.pusatX) <= setengahLebar;
}

function diSegmen(titik: Titik, dari: Titik, ke: Titik): boolean {
  return jarak2D(dari, titik) + jarak2D(titik, ke) - jarak2D(dari, ke) < 0.06;
}

function acakBerikut(bibit: number): { bibit: number; nilai: number } {
  const berikut = (Math.imul(bibit, 1664525) + 1013904223) >>> 0;
  return { bibit: berikut, nilai: berikut / 2 ** 32 };
}

function mulaiJalanSantai(kode: Agen, agen: KondisiAgen, bolehDuduk = true): KondisiAgen {
  const r = RUANG_AGEN[kode];
  const r1 = acakBerikut(agen.acak);
  const r2 = acakBerikut(r1.bibit);
  const r3 = acakBerikut(r2.bibit);
  if (bolehDuduk && r3.nilai < PELUANG_DUDUK) {
    return {
      ...agen,
      rute: [r.poros, r.kursi],
      jenisRute: "bebas",
      dudukSantai: true,
      jedaDetik: DUDUK_MIN + r2.nilai * RENTANG_DUDUK,
      acak: r3.bibit,
    };
  }
  let indeks = Math.floor(r1.nilai * r.jalan.length);
  if (indeks === agen.indeksJalan) indeks = (indeks + 1) % r.jalan.length;
  const target = r.jalan[indeks] ?? r.poros;
  return {
    ...agen,
    rute: [r.poros, target],
    jenisRute: "bebas",
    dudukSantai: false,
    indeksJalan: indeks,
    jedaDetik: JEDA_MIN + r2.nilai * RENTANG_JEDA,
    acak: r3.bibit,
  };
}

function perilakuRuang(kode: Agen, agen: KondisiAgen, dt: number, dekatPemain: boolean): KondisiAgen {
  if (agen.jenisRute === "pindah" && agen.rute.length > 0) return agen;
  const r = RUANG_AGEN[kode];
  if (dekatPemain && !agen.menyapa) {
    const sudahDiJalur = diSegmen(agen.posisi, r.poros, r.sapa);
    return {
      ...agen,
      menyapa: true,
      dudukSantai: false,
      rute: sudahDiJalur ? [r.sapa] : [r.poros, r.sapa],
      jenisRute: "bebas",
    };
  }
  if (!dekatPemain && agen.menyapa) {
    return mulaiJalanSantai(kode, { ...agen, menyapa: false }, false);
  }
  if (agen.menyapa || agen.rute.length > 0) return agen;
  if (agen.jedaDetik > 0) return { ...agen, jedaDetik: agen.jedaDetik - dt };
  return mulaiJalanSantai(kode, agen, !agen.dudukSantai);
}

/** Memajukan kondisi satu agen: bekerja di meja, atau jalan-jalan santai / duduk sebentar / menyapa pemain di ruangannya. */
export function majukanAgen(
  kode: Agen,
  agen: KondisiAgen,
  tujuan: LokasiAgen,
  dt: number,
  pemain: Titik | null = null,
  penyapa?: Agen | null,
): KondisiAgen {
  const langkahDt = Math.min(dt, 0.1);
  let kini = agen;
  const bolehPotong = kini.lokasi === "ruang" && kini.jenisRute === "bebas";
  if (tujuan !== kini.lokasi && (kini.rute.length === 0 || bolehPotong)) {
    const sudahDuduk = kini.dudukSantai && kini.rute.length === 0 && tujuan === "meja";
    kini = {
      ...kini,
      lokasi: tujuan,
      rute: sudahDuduk ? [] : ruteAntarLokasi(kode, kini.lokasi, tujuan),
      jenisRute: "pindah",
      menyapa: false,
      dudukSantai: false,
    };
  } else if (kini.lokasi === "ruang" && tujuan === "ruang") {
    const margin = kini.menyapa ? MARGIN_KELUAR_SAPA : MARGIN_MASUK_SAPA;
    const dekatPemain = pemain !== null && (penyapa === undefined ? diZonaSapa(kode, pemain, margin) : penyapa === kode);
    kini = perilakuRuang(kode, kini, langkahDt, dekatPemain);
  }

  const jalan = ikutiRute(kini.posisi, kini.rute, KECEPATAN_AGEN * langkahDt);
  const berikut = jalan.rute[0];
  let arahTarget = kini.arah;
  if (berikut) {
    arahTarget = sudutKe(jalan.posisi, berikut);
  } else if (kini.lokasi !== "ruang") {
    arahTarget = arahHadapLokasi(kode, kini.lokasi);
  } else if (kini.dudukSantai) {
    arahTarget = arahHadapLokasi(kode, "meja");
  } else if (kini.menyapa && pemain) {
    arahTarget = sudutKe(jalan.posisi, pemain);
  }

  return {
    ...kini,
    posisi: jalan.posisi,
    rute: jalan.rute,
    berjalan: jalan.rute.length > 0,
    arah: putarKe(kini.arah, arahTarget, langkahDt),
  };
}

/** Hanya satu agen siaga pada satu waktu yang menyapa pemain (mempertahankan penyapa aktif hingga pemain menjauh). */
export function pilihPenyapa(status: StatusAdegan): Agen | null {
  const pemain = status.pemain.posisi;
  const layak = (k: Agen) => status.tujuanAgen[k] === "ruang" && status.agen[k].lokasi === "ruang";
  if (status.penyapa && layak(status.penyapa) && diZonaSapa(status.penyapa, pemain, MARGIN_KELUAR_SAPA)) {
    return status.penyapa;
  }
  let terbaik: Agen | null = null;
  let jarakTerbaik = Infinity;
  for (const k of URUTAN_AGEN) {
    if (!layak(k) || !diZonaSapa(k, pemain, MARGIN_MASUK_SAPA)) continue;
    const d = jarak2D(pemain, RUANG_AGEN[k].pintu);
    if (d < jarakTerbaik) {
      jarakTerbaik = d;
      terbaik = k;
    }
  }
  return terbaik;
}

export function buatStatusAdegan(statusAktif: Record<Agen, boolean>): StatusAdegan {
  const agen = {} as Record<Agen, KondisiAgen>;
  const tujuanAgen = {} as Record<Agen, LokasiAgen>;
  URUTAN_AGEN.forEach((kode, idx) => {
    const lokasi = lokasiUntukAktif(statusAktif[kode]);
    const r = RUANG_AGEN[kode];
    const indeksJalan = idx % r.jalan.length;
    const posisi = lokasi === "ruang" ? (r.jalan[indeksJalan] ?? r.poros) : titikLokasi(kode, lokasi);
    agen[kode] = {
      posisi,
      arah: arahHadapLokasi(kode, lokasi),
      lokasi,
      rute: [],
      jenisRute: "pindah",
      berjalan: false,
      menyapa: false,
      dudukSantai: false,
      jedaDetik: 0.25 + idx * 0.2,
      indeksJalan,
      acak: (idx + 1) * 7919,
    };
    tujuanAgen[kode] = lokasi;
  });
  return {
    tombol: new Set<ArahInput>(),
    depanKamera: { x: 1, z: 0 },
    pemain: {
      posisi: AWAL_PEMAIN,
      arah: ARAH_AWAL_PEMAIN,
      tujuan: null,
      macetDetik: 0,
      kursiId: null,
      berjalan: false,
    },
    agen,
    tujuanAgen,
    penyapa: null,
    orangPertama: false,
  };
}

export function terapkanStatusAgen(status: StatusAdegan, statusAktif: Record<Agen, boolean>): void {
  for (const k of URUTAN_AGEN) {
    status.tujuanAgen[k] = lokasiUntukAktif(statusAktif[k]);
  }
}

export function langkahAgenDiAdegan(status: StatusAdegan, kode: Agen, dt: number): void {
  status.penyapa = pilihPenyapa(status);
  status.agen[kode] = majukanAgen(kode, status.agen[kode], status.tujuanAgen[kode], dt, status.pemain.posisi, status.penyapa);
}

export function berdiri(status: StatusAdegan): boolean {
  if (status.pemain.kursiId === null) return false;
  const kursi = KURSI_DARI_ID.get(status.pemain.kursiId);
  status.pemain = {
    ...status.pemain,
    posisi: kursi ? kursi.keluar : status.pemain.posisi,
    kursiId: null,
    tujuan: null,
    berjalan: false,
    macetDetik: 0,
  };
  return true;
}

export function aturTujuanLantai(status: StatusAdegan, titik: Titik): void {
  berdiri(status);
  status.pemain = {
    ...status.pemain,
    tujuan: jepitKeBatas(titik, BATAS_KANTOR, RADIUS_PEMAIN),
    macetDetik: 0,
  };
}

export function langkahPemain(status: StatusAdegan, dt: number, rintangan: readonly Kotak[]): void {
  const langkahDt = Math.min(dt, 0.1);
  if (status.pemain.kursiId !== null) {
    if (status.tombol.size === 0) return;
    berdiri(status);
  }
  const arah = arahDariInput(status.tombol, status.depanKamera);
  if (arah.x !== 0 || arah.z !== 0) {
    const delta = { x: arah.x * KECEPATAN_PEMAIN * langkahDt, z: arah.z * KECEPATAN_PEMAIN * langkahDt };
    const posisi = gerakDenganTabrakan(status.pemain.posisi, delta, RADIUS_PEMAIN, rintangan, BATAS_KANTOR);
    status.pemain = {
      posisi,
      tujuan: null,
      macetDetik: 0,
      kursiId: null,
      berjalan: jarak2D(posisi, status.pemain.posisi) > 1e-4,
      arah: putarKe(status.pemain.arah, Math.atan2(arah.x, arah.z), langkahDt),
    };
    return;
  }

  const tujuan = status.pemain.tujuan;
  if (!tujuan) {
    if (status.pemain.berjalan || status.pemain.macetDetik > 0) {
      status.pemain = { ...status.pemain, berjalan: false, macetDetik: 0 };
    }
    return;
  }

  const sisa = jarak2D(status.pemain.posisi, tujuan);
  if (sisa <= JARAK_SAMPAI_TUJUAN) {
    status.pemain = { ...status.pemain, tujuan: null, berjalan: false, macetDetik: 0 };
    return;
  }

  const panjang = Math.min(KECEPATAN_PEMAIN * langkahDt, sisa);
  const ux = (tujuan.x - status.pemain.posisi.x) / sisa;
  const uz = (tujuan.z - status.pemain.posisi.z) / sisa;
  const posisi = gerakDenganTabrakan(status.pemain.posisi, { x: ux * panjang, z: uz * panjang }, RADIUS_PEMAIN, rintangan, BATAS_KANTOR);
  const maju = jarak2D(status.pemain.posisi, posisi);
  const macetDetik = maju < panjang * 0.25 ? status.pemain.macetDetik + langkahDt : 0;
  if (macetDetik >= BATAS_MACET) {
    status.pemain = { ...status.pemain, posisi, tujuan: null, berjalan: false, macetDetik: 0 };
    return;
  }
  status.pemain = {
    ...status.pemain,
    posisi,
    macetDetik,
    berjalan: true,
    arah: putarKe(status.pemain.arah, Math.atan2(ux, uz), langkahDt),
  };
}

function kursiDipakaiAgen(status: StatusAdegan, kursi: Kursi): boolean {
  return URUTAN_AGEN.some((k) => !status.agen[k].berjalan && jarak2D(status.agen[k].posisi, kursi.posisi) < JARAK_KURSI_TERISI);
}

export function kursiKosongTerdekat(status: StatusAdegan): Kursi | null {
  let terdekat: Kursi | null = null;
  let jarakTerbaik = JARAK_KURSI;
  for (const k of DAFTAR_KURSI) {
    const d = jarak2D(status.pemain.posisi, k.posisi);
    if (d <= jarakTerbaik && !kursiDipakaiAgen(status, k)) {
      jarakTerbaik = d;
      terdekat = k;
    }
  }
  return terdekat;
}

export function gantiDuduk(status: StatusAdegan): boolean {
  if (berdiri(status)) return true;
  const kursi = kursiKosongTerdekat(status);
  if (!kursi) return false;
  status.pemain = {
    ...status.pemain,
    posisi: kursi.posisi,
    arah: kursi.arah,
    kursiId: kursi.id,
    tujuan: null,
    berjalan: false,
    macetDetik: 0,
  };
  return true;
}

/** Agen yang bisa diajak bicara (dalam jangkauan posisi langsung agen atau sedang menyapa pemain). */
export function agenTerdekat(status: StatusAdegan, maks = JARAK_INTERAKSI_AGEN): Agen | null {
  const pemain = status.pemain.posisi;
  let terbaik: { kode: Agen; jarak: number } | null = null;
  for (const k of URUTAN_AGEN) {
    const d = jarak2D(pemain, status.agen[k].posisi);
    if (d <= maks && (!terbaik || d < terbaik.jarak)) {
      terbaik = { kode: k, jarak: d };
    }
  }
  if (terbaik) return terbaik.kode;
  return status.penyapa;
}

export type AjakanInteraksi =
  | { jenis: "berdiri" }
  | { jenis: "duduk"; label: string }
  | { jenis: "bicara"; agen: Agen }
  | null;

export function ajakanSaatIni(status: StatusAdegan): AjakanInteraksi {
  if (status.pemain.kursiId !== null) return { jenis: "berdiri" };
  const kursi = kursiKosongTerdekat(status);
  if (kursi) return { jenis: "duduk", label: kursi.label };
  const agen = agenTerdekat(status);
  if (agen) return { jenis: "bicara", agen };
  return null;
}
