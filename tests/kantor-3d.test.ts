import { describe, expect, it } from "vitest";
import { agenTerdekat, arahGerak, AWAL_PEMAIN, bertabrakan, daftarRintangan, langkah, LANTAI, RADIUS_PEMAIN, TATA_MEJA, titikBicara } from "@/lib/kantor-3d";

const diam = { maju: false, mundur: false, kiri: false, kanan: false };
const dekat = (a: number, b: number) => expect(a).toBeCloseTo(b, 5);

describe("Kantor 3D: gerak pemain", () => {
  it("arah mengikuti kamera: maju menjauhi kamera, kanan ke kanan layar", () => {
    const maju0 = arahGerak({ ...diam, maju: true }, 0);
    dekat(maju0.x, 0); dekat(maju0.z, -1);
    const kanan0 = arahGerak({ ...diam, kanan: true }, 0);
    dekat(kanan0.x, 1); dekat(kanan0.z, 0);
    // Kamera diputar ke sisi +x (azimut 90°): maju berarti bergerak ke -x.
    const maju90 = arahGerak({ ...diam, maju: true }, Math.PI / 2);
    dekat(maju90.x, -1); dekat(maju90.z, 0);
    const serong = arahGerak({ ...diam, maju: true, kanan: true }, 0);
    dekat(Math.hypot(serong.x, serong.z), 1);
    expect(arahGerak(diam, 1)).toEqual({ x: 0, z: 0 });
  });

  it("berhenti di depan meja dan tetap bisa meluncur ke samping", () => {
    const rara = TATA_MEJA.find((t) => t.kode === "rara")!;
    const rintangan = daftarRintangan();
    let p = titikBicara(rara);
    for (let i = 0; i < 40; i++) p = langkah(p, { x: 0, z: -1 }, 0.05, rintangan);
    expect(rintangan.some((k) => bertabrakan(p, RADIUS_PEMAIN, k))).toBe(false);
    const sebelum = p.x;
    const s = Math.SQRT1_2;
    for (let i = 0; i < 10; i++) p = langkah(p, { x: s, z: -s }, 0.05, rintangan);
    expect(p.x).toBeGreaterThan(sebelum);
  });

  it("tidak keluar dari lantai kantor", () => {
    let p = { x: 0, z: 0 };
    for (let i = 0; i < 200; i++) p = langkah(p, { x: 0, z: 1 }, 0.05, []);
    dekat(p.z, LANTAI.z2 - RADIUS_PEMAIN);
  });

  it("posisi awal dan tempat bicara di depan setiap meja tidak terhalang", () => {
    const rintangan = daftarRintangan();
    for (const t of [AWAL_PEMAIN, ...TATA_MEJA.map(titikBicara)]) {
      expect(rintangan.some((k) => bertabrakan(t, RADIUS_PEMAIN, k))).toBe(false);
    }
  });

  it("tombol E hanya aktif bila pemain dekat dengan meja agen", () => {
    for (const t of TATA_MEJA) expect(agenTerdekat(titikBicara(t))).toBe(t.kode);
    expect(agenTerdekat(AWAL_PEMAIN)).toBeNull();
  });
});
