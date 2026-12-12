import { describe, expect, it } from "vitest";
import { hitungCicilan, tabelSimulasi, teksPenawaranKredit } from "@/lib/kredit";
import { bukaDb } from "@/server/db";
import { cariCepat, ringkasanDasborEksekutif } from "@/server/kueri";
import { isiDataContoh } from "@/server/seed";

describe("Dasbor Eksekutif, Kredit Bersama, dan Pencarian Cepat", () => {
  it("rumus kredit menghasilkan 5 tenor bulat ribuan dan teks penawaran siap salin", () => {
    const baris = tabelSimulasi(200_000_000, 40_000_000, 5.5);
    expect(baris).toHaveLength(5);
    expect(baris[0]!.cicilan % 1000).toBe(0);
    expect(baris[4]!.cicilan).toBeLessThan(baris[0]!.cicilan);
    expect(hitungCicilan(200_000_000, 40_000_000, 5.5, 36).cicilan).toBe(baris[2]!.cicilan);

    const teks = teksPenawaranKredit("Toyota Avanza 2022", 228_000_000, 57_000_000, 5.5);
    expect(teks).toContain("Simulasi Kredit Toyota Avanza 2022");
    expect(teks).toContain("Uang muka (25%)");
    expect(teks).toContain("5 tahun (60 kali)");
  });

  it("ringkasan dasbor aman pada database kosong dan menghitung nilai stok, tren 7 hari, corong, serta pencarian pada database terisi", async () => {
    const db = bukaDb(":memory:");
    const kosong = ringkasanDasborEksekutif(db);
    expect(kosong.nilaiStok).toBe(0);
    expect(kosong.tren7Hari).toHaveLength(7);
    expect(kosong.corong).toHaveLength(5);
    expect(kosong.mobilPopuler).toHaveLength(0);

    await isiDataContoh(db, { tanpaVideo: true });
    const terisi = ringkasanDasborEksekutif(db);
    expect(terisi.nilaiStok).toBeGreaterThan(500_000_000);
    expect(terisi.jumlahTersedia).toBeGreaterThan(0);
    expect(terisi.tren7Hari).toHaveLength(7);
    expect(terisi.totalLeadAktif).toBeGreaterThan(0);
    expect(terisi.mobilPopuler.length).toBeGreaterThan(0);
    expect(terisi.mobilKalkulator.length).toBeGreaterThanOrEqual(terisi.mobilPopuler.length);

    const hasilAvanza = cariCepat("Avanza", db);
    expect(hasilAvanza.mobil.some((m) => /Avanza/i.test(m.nama))).toBe(true);
    const hasilSemua = cariCepat("", db);
    expect(hasilSemua.mobil.length).toBeGreaterThan(0);
    expect(hasilSemua.pembeli.length).toBeGreaterThan(0);
  });
});
