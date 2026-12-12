import { describe, expect, it } from "vitest";
import {
  agenTerdekat,
  arahDariInput,
  aturTujuanLantai,
  AWAL_PEMAIN,
  BATAS_KANTOR,
  bertabrakan,
  buatStatusAdegan,
  DAFTAR_KURSI,
  diZonaSapa,
  gantiDuduk,
  jarak2D,
  jarakBebasKamera,
  langkahAgenDiAdegan,
  langkahPemain,
  penghalangKamera,
  RADIUS_PEMAIN,
  rintanganPemain,
  RUANG_AGEN,
  terapkanStatusAgen,
  TINGGI_DINDING,
  URUTAN_AGEN,
  type ArahInput,
} from "@/lib/kantor-3d";

const semuaSiaga = { rara: false, dimas: false, fajar: false, sinta: false, lia: false };
const dekat = (a: number, b: number) => expect(a).toBeCloseTo(b, 4);

describe("Kantor 3D: denah ruangan, gerak pemain, agen otonom, duduk, dan kamera", () => {
  it("posisi awal pemain, pintu tiap ruang, titik poros, dan titik keluar kursi bebas rintangan", () => {
    const rintangan = rintanganPemain();
    expect(rintangan.some((k) => bertabrakan(AWAL_PEMAIN, RADIUS_PEMAIN, k))).toBe(false);
    for (const kode of URUTAN_AGEN) {
      const r = RUANG_AGEN[kode];
      for (const p of [r.pintu, r.poros, r.sapa, ...r.jalan]) {
        expect(rintangan.some((k) => bertabrakan(p, RADIUS_PEMAIN, k))).toBe(false);
      }
    }
    for (const k of DAFTAR_KURSI) {
      expect(rintangan.some((b) => bertabrakan(k.keluar, RADIUS_PEMAIN, b))).toBe(false);
    }
  });

  it("arah gerak mengikuti arah pandang kamera dan tidak menembus dinding", () => {
    const maju = arahDariInput(new Set<ArahInput>(["maju"]), { x: 1, z: 0 });
    dekat(maju.x, 1); dekat(maju.z, 0);
    const kanan = arahDariInput(new Set<ArahInput>(["kanan"]), { x: 1, z: 0 });
    dekat(kanan.x, 0); dekat(kanan.z, 1);
    const serong = arahDariInput(new Set<ArahInput>(["maju", "kanan"]), { x: 0, z: -1 });
    dekat(Math.hypot(serong.x, serong.z), 1);

    const status = buatStatusAdegan(semuaSiaga);
    const rintangan = rintanganPemain();
    status.tombol.add("maju");
    for (let i = 0; i < 160; i++) langkahPemain(status, 0.05, rintangan);
    expect(status.pemain.posisi.x).toBeLessThanOrEqual(BATAS_KANTOR.x2 - RADIUS_PEMAIN + 1e-4);
    expect(rintangan.some((k) => bertabrakan(status.pemain.posisi, RADIUS_PEMAIN, k))).toBe(false);
  });

  it("klik lantai membuat pemain berjalan ke tujuan lalu berhenti saat sampai atau terhalang", () => {
    const status = buatStatusAdegan(semuaSiaga);
    const rintangan = rintanganPemain();
    aturTujuanLantai(status, { x: 4.5, z: 0 });
    for (let i = 0; i < 60; i++) langkahPemain(status, 0.05, rintangan);
    expect(jarak2D(status.pemain.posisi, { x: 4.5, z: 0 })).toBeLessThan(0.2);
    expect(status.pemain.tujuan).toBeNull();
  });

  it("agen siaga berjalan-jalan di ruangannya, lalu berpindah duduk di meja saat mulai bekerja", () => {
    const status = buatStatusAdegan(semuaSiaga);
    const awalRara = { ...status.agen.rara.posisi };
    for (let i = 0; i < 50; i++) langkahAgenDiAdegan(status, "rara", 0.08);
    expect(jarak2D(awalRara, status.agen.rara.posisi)).toBeGreaterThan(0.5);

    terapkanStatusAgen(status, { ...semuaSiaga, rara: true });
    for (let i = 0; i < 120; i++) langkahAgenDiAdegan(status, "rara", 0.08);
    expect(status.agen.rara.lokasi).toBe("meja");
    expect(jarak2D(status.agen.rara.posisi, RUANG_AGEN.rara.kursi)).toBeLessThan(0.1);
  });

  it("hanya satu agen siaga yang menyapa saat pemain berdiri di keset depan ruangannya", () => {
    const status = buatStatusAdegan(semuaSiaga);
    const depanDimas = { x: RUANG_AGEN.dimas.pusatX, z: -2.5 };
    status.pemain = { ...status.pemain, posisi: depanDimas };
    expect(diZonaSapa("dimas", depanDimas, 0)).toBe(true);
    expect(diZonaSapa("rara", depanDimas, 0)).toBe(false);

    for (let i = 0; i < 80; i++) {
      for (const k of URUTAN_AGEN) langkahAgenDiAdegan(status, k, 0.08);
    }
    expect(status.penyapa).toBe("dimas");
    expect(status.agen.dimas.menyapa).toBe(true);
    expect(status.agen.rara.menyapa).toBe(false);
    expect(agenTerdekat(status)).toBe("dimas");
  });

  it("pemain bisa duduk di sofa dengan tombol E lalu bangun dengan E atau saat berjalan", () => {
    const status = buatStatusAdegan(semuaSiaga);
    const sofa = DAFTAR_KURSI.find((k) => k.jenis === "sofa")!;
    status.pemain = { ...status.pemain, posisi: sofa.keluar };
    expect(gantiDuduk(status)).toBe(true);
    expect(status.pemain.kursiId).toBe(sofa.id);
    expect(gantiDuduk(status)).toBe(true);
    expect(status.pemain.kursiId).toBeNull();
  });

  it("kamera anti-tembus dinding menarik jarak lebih dekat bila terhalang sekat ruangan", () => {
    const penghalang = penghalangKamera();
    // Fokus di dalam ruang Dimas (-5.5, 1.5, -5.0), kamera mengarah ke selatan melewati dinding lorong z = -3.
    const jarak = jarakBebasKamera({ x: -5.5, y: 1.5, z: -5.0 }, { x: 0, y: 0, z: 1 }, 6, penghalang, TINGGI_DINDING);
    // Di x = -5.5 adalah bukaan pintu Dimas (z = -3 kosong), jadi tembus bebas sampai dinding selatan di z = +3 (~8 unit > 6).
    expect(jarak).toBe(6);
    // Geser ke x = -8.0 (kena dinding padat z = -3), kamera harus berhenti sebelum z = -3 (~1.9 unit).
    const jarakTerhalang = jarakBebasKamera({ x: -8.0, y: 1.5, z: -5.0 }, { x: 0, y: 0, z: 1 }, 6, penghalang, TINGGI_DINDING);
    expect(jarakTerhalang).toBeGreaterThan(1.5);
    expect(jarakTerhalang).toBeLessThan(2.2);
  });
});
