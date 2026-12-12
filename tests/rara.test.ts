import { describe, expect, it } from "vitest";
import { type BahanKlip, DURASI_KARTU, pilihPotongan, rencanakanSegmen, tebakLabel, urutkanKlip, type Sampel } from "@/agents/rara-logika";
import { sisipkanTautanBot, teksCadangan, teksLayarCadangan, teksRaraValid } from "@/agents/rara";
import { parseAnalisis } from "@/server/video";
import type { Car, Showroom } from "@/lib/types";

function sampel(durasi: number, kecerahan: (t: number) => number, adegan: (t: number) => number = () => 0.01): Sampel[] {
  return Array.from({ length: durasi * 2 }, (_, i) => ({ t: i / 2, kecerahan: kecerahan(i / 2), adegan: adegan(i / 2) }));
}

describe("Rara: pemilihan dan urutan klip", () => {
  it("tebak otomatis mengikuti urutan unggah", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(tebakLabel)).toEqual(["depan", "samping", "interior", "dasbor", "mesin", "lainnya", "lainnya"]);
  });

  it("mengurutkan depan, samping, interior, dasbor, mesin, lainnya", () => {
    const klip = [
      { id: 1, label: "mesin" as const, urutan: 0 }, { id: 2, label: "depan" as const, urutan: 1 },
      { id: 3, label: "lainnya" as const, urutan: 2 }, { id: 4, label: "interior" as const, urutan: 3 },
      { id: 5, label: "samping" as const, urutan: 4 }, { id: 6, label: "dasbor" as const, urutan: 5 },
    ];
    expect(urutkanKlip(klip).map((k) => k.id)).toEqual([2, 5, 4, 6, 1, 3]);
  });

  it("memilih potongan paling terang dan menghindari detik awal/akhir", () => {
    // Paling terang di detik 7-10, tetapi akhir klip (11-12) lebih terang lagi dan harus dihindari.
    const s = sampel(12, (t) => (t >= 11 ? 250 : t >= 6 && t < 10 ? 180 : 60));
    const p = pilihPotongan(s, 12, 4);
    expect(p.mulai).toBeGreaterThanOrEqual(1);
    expect(p.mulai + p.panjang).toBeLessThanOrEqual(11);
    expect(p.mulai).toBe(6);
  });

  it("menghindari kilatan lampu yang membuat kecerahan melonjak", () => {
    const kilat = [38, 40, 46, 70, 120, 140, 149, 120, 66, 65, 65, 64, 60, 56, 54, 53];
    const s = kilat.map((k, i) => ({ t: i / 2, kecerahan: k, adegan: 0.01 }));
    const p = pilihPotongan(s, 8, 3);
    expect(p.mulai).toBeGreaterThan(3.5); // kilatan berakhir pada detik 3,5
  });

  it("menghindari pergantian adegan/goyangan", () => {
    const s = sampel(12, () => 150, (t) => (t >= 2 && t < 5 ? 0.6 : 0.01));
    const p = pilihPotongan(s, 12, 4);
    expect(p.mulai >= 5 || p.mulai + p.panjang <= 2).toBe(true);
  });

  it("merencanakan sekitar 30-35 detik total (dengan kartu penutup 4 detik) dalam urutan label", () => {
    const bahan: BahanKlip[] = [
      { id: 1, jenis: "video", label: "mesin", urutan: 0, durasi: 10, sampel: sampel(10, () => 120) },
      { id: 2, jenis: "video", label: "depan", urutan: 1, durasi: 12, sampel: sampel(12, () => 120) },
      { id: 3, jenis: "video", label: "interior", urutan: 2, durasi: 8, sampel: sampel(8, () => 120) },
      { id: 4, jenis: "foto", label: "samping", urutan: 3, durasi: 0 },
    ];
    const seg = rencanakanSegmen(bahan);
    expect(seg.map((s) => s.mediaId)).toEqual([2, 4, 3, 1]);
    const total = seg.reduce((a, s) => a + s.panjang, 0) + DURASI_KARTU;
    expect(total).toBeGreaterThanOrEqual(30);
    expect(total).toBeLessThanOrEqual(35);
    for (const s of seg) {
      expect(s.panjang).toBeGreaterThanOrEqual(3);
      expect(s.panjang).toBeLessThanOrEqual(8);
    }
  });

  it("dengan satu klip panjang mengambil potongan kedua tanpa tumpang tindih", () => {
    const seg = rencanakanSegmen([{ id: 9, jenis: "video", label: "depan", urutan: 0, durasi: 40, sampel: sampel(40, (t) => 100 + t) }]);
    expect(seg.length).toBeGreaterThan(1);
    const [a, b] = seg;
    expect(a.mulai + a.panjang <= b.mulai || b.mulai + b.panjang <= a.mulai).toBe(true);
  });

  it("hanya satu foto tetap menghasilkan video sekitar 30-35 detik dengan gerakan kamera berbeda", () => {
    const seg = rencanakanSegmen([{ id: 5, jenis: "foto", label: "depan", urutan: 0, durasi: 0 }]);
    const total = seg.reduce((a, s) => a + s.panjang, 0) + DURASI_KARTU;
    expect(total).toBeGreaterThanOrEqual(30);
    expect(total).toBeLessThanOrEqual(35);
    expect(seg.every((s) => s.mediaId === 5 && s.gerak)).toBe(true);
    expect(new Set(seg.map((s) => s.gerak)).size).toBe(seg.length);
  });

  it("membaca keluaran analisis FFmpeg", () => {
    const teks = "frame:0    pts:0       pts_time:0\nlavfi.signalstats.YAVG=88.5\nlavfi.scene_score=0.000\nframe:1    pts:1  pts_time:0.5\nlavfi.signalstats.YAVG=90\nlavfi.scene_score=0.42\n";
    expect(parseAnalisis(teks)).toEqual([{ t: 0, kecerahan: 88.5, adegan: 0 }, { t: 0.5, kecerahan: 90, adegan: 0.42 }]);
  });
});

describe("Rara: teks iklan", () => {
  const car = { id: 1, merek: "Mitsubishi", model: "Xpander", tahun: 2019, transmisi: "otomatis", jarak_tempuh_km: 45000, harga: 195_000_000, pajak_berlaku_sampai: "2099-01-01" } as Car;

  it("teks layar cadangan maksimal 6 kata", () => {
    expect(teksLayarCadangan(car)).toEqual(["Xpander 2019 · Matic", "45.000 km · Pajak hidup", "Rp 195 juta"]);
  });

  it("menolak teks Copilot dengan emoji, harga lain, atau teks layar terlalu panjang", () => {
    const baik = { teks_layar: ["Xpander 2019 · Matic", "45.000 km · Pajak hidup", "Rp 195 juta"], olx: "Dijual Mitsubishi Xpander 2019 harga Rp 195.000.000. Silakan berkunjung.", facebook: "Dijual Mitsubishi Xpander 2019, harga Rp 195.000.000.", instagram: "Mitsubishi Xpander 2019 tersedia di showroom kami.", telegram: "Xpander 2019, Rp 195.000.000." };
    expect(teksRaraValid(baik, car)).not.toBeNull();
    expect(teksRaraValid({ ...baik, olx: "Dijual murah gan 🚗 Rp 195.000.000 saja" }, car)).toBeNull();
    expect(teksRaraValid({ ...baik, facebook: "Dijual Xpander 2019 harga Rp 175.000.000 untuk pembeli pertama." }, car)).toBeNull();
    expect(teksRaraValid({ ...baik, teks_layar: ["Mitsubishi Xpander Ultimate 2019 putih matic istimewa", "a b", "c d"] }, car)).toBeNull();
  });

  it("menyertakan tautan bot Telegram mobil di iklan OLX, Facebook, Instagram, dan Telegram", () => {
    const showroom = { nama: "Jaya Mobil", alamat: "Jalan Merdeka 1", kota: "Makassar", jam_buka: "08.00–17.00 WITA", nomor_telepon: "0812-3456-7890" } as Showroom;
    const hasil = teksCadangan({ ...car, id: 42, warna: "Putih", bahan_bakar: "Bensin" }, showroom, "JayaMobilBot");
    const link = "https://t.me/JayaMobilBot?start=mobil_42";
    expect(hasil.olx).toContain(link);
    expect(hasil.facebook).toContain(link);
    expect(hasil.instagram).toContain(link);
    expect(hasil.telegram).toContain(link);
    // Tagar Instagram tetap di akhir setelah tautan.
    expect(hasil.instagram.indexOf(link)).toBeLessThan(hasil.instagram.indexOf("#mobilbekas"));
    // Tidak menggandakan tautan bila sudah ada.
    const ulang = sisipkanTautanBot(hasil, link);
    expect(ulang.olx.split(link)).toHaveLength(2);
    // Tanpa bot tersambung, tidak ada tautan Telegram.
    const tanpaBot = teksCadangan({ ...car, id: 42, warna: "Putih", bahan_bakar: "Bensin" }, showroom, null);
    expect(tanpaBot.olx).not.toContain("t.me/");
  });
});
