import { describe, expect, it } from "vitest";
import { bacaUangMuka, bulatkanRibuan, DISCLAIMER_FAJAR, hitungCicilan, tabelSimulasi, tabelTeks, tombolUangMuka } from "@/agents/fajar";
import type { Car } from "@/lib/types";

const mobil = { id: 1, merek: "Mitsubishi", model: "Xpander", varian: null, tahun: 2019, transmisi: "otomatis", harga: 195_000_000 } as Car;

describe("Fajar: simulasi kredit bunga flat", () => {
  it("menghitung cicilan sesuai rumus flat dan membulatkan ke ribuan", () => {
    // pokok 156 jt; total = 156 jt x (1 + 5,5% x 3) = 181.740.000; cicilan = 181.740.000 / 36 = 5.048.333 -> 5.048.000
    const h = hitungCicilan(195_000_000, 39_000_000, 5.5, 36);
    expect(h.pokok).toBe(156_000_000);
    expect(h.total).toBe(181_740_000);
    expect(h.cicilan).toBe(5_048_000);
  });

  it("membulatkan ke ribuan terdekat", () => {
    expect(bulatkanRibuan(5_048_499)).toBe(5_048_000);
    expect(bulatkanRibuan(5_048_500)).toBe(5_049_000);
  });

  it("membuat tabel tenor 1 sampai 5 tahun dengan cicilan menurun", () => {
    const t = tabelSimulasi(195_000_000, 58_500_000, 5.5);
    expect(t.map((b) => b.bulan)).toEqual([12, 24, 36, 48, 60]);
    for (let i = 1; i < t.length; i++) expect(t[i].cicilan).toBeLessThan(t[i - 1].cicilan);
    expect(t[0].cicilan).toBe(bulatkanRibuan((136_500_000 * 1.055) / 12));
  });

  it("menolak tenor di luar 1-5 tahun dan uang muka tidak wajar", () => {
    expect(() => hitungCicilan(100_000_000, 20_000_000, 5.5, 6)).toThrow();
    expect(() => hitungCicilan(100_000_000, 20_000_000, 5.5, 72)).toThrow();
    expect(() => hitungCicilan(100_000_000, 100_000_000, 5.5, 12)).toThrow();
  });

  it("membaca uang muka dari pesan pembeli (dengan atau tanpa kata kunci saat Fajar menunggu)", () => {
    expect(bacaUangMuka("Kalau DP 30% berapa cicilannya?", 195_000_000)).toBe(58_500_000);
    expect(bacaUangMuka("uang muka 50 juta bisa?", 195_000_000)).toBe(50_000_000);
    expect(bacaUangMuka("uang muka 35%", 195_000_000)).toBe(68_250_000);
    expect(bacaUangMuka("dp 40jt", 195_000_000)).toBe(40_000_000);
    expect(bacaUangMuka("DP Rp 60.000.000", 195_000_000)).toBe(60_000_000);
    expect(bacaUangMuka("bisa kredit?", 195_000_000)).toBeNull();
    expect(bacaUangMuka("35%", 195_000_000, false)).toBe(68_250_000);
    expect(bacaUangMuka("50 juta", 195_000_000, false)).toBe(50_000_000);
  });

  it("tombol uang muka menawarkan pilihan 15%, 20%, 25%, dan 30%", () => {
    expect(tombolUangMuka(7).map((t) => t.data)).toEqual(["dp:7:15", "dp:7:20", "dp:7:25", "dp:7:30", "ml"]);
  });

  it("tabel teks memuat semua tenor dan disclaimer tetap dipakai", () => {
    const teks = tabelTeks(mobil, 39_000_000, 5.5);
    expect(teks).toContain("1 tahun");
    expect(teks).toContain("5 tahun");
    expect(teks).toContain("Rp 5.048.000");
    expect(DISCLAIMER_FAJAR).toBe("Simulasi ini merupakan perkiraan. Angka pasti ditentukan oleh perusahaan pembiayaan.");
  });
});
