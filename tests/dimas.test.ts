import { describe, expect, it } from "vitest";
import { kenaliNiat, periksaJawabanCopilot, PESAN_PERLU_PEMILIK, putuskanCadangan } from "@/agents/dimas";
import { adaEmoji, lolosGayaFormal } from "@/agents/gaya";
import { cariMobilDariTeks } from "@/server/repo";
import type { Car, Showroom } from "@/lib/types";
import { bacaKoordinat } from "@/lib/peta";
import { dariLokal } from "@/lib/waktu";

const showroom = { nama: "Jaya Motor", alamat: "Jalan Perintis Kemerdekaan", kota: "Makassar", jam_buka: "08.00–17.00 WITA" } as Showroom;
const car = {
  id: 3, merek: "Mitsubishi", model: "Xpander", varian: "Ultimate", tahun: 2019, transmisi: "otomatis", bahan_bakar: "Bensin", warna: "Putih",
  jarak_tempuh_km: 45000, harga: 195_000_000, pajak_berlaku_sampai: "2027-08-01", status: "tersedia",
} as Car;
const malam = dariLokal(2026, 12, 12, 19);

function semuaTeks(k: ReturnType<typeof putuskanCadangan>) {
  return "pesan" in k ? k.pesan : "";
}

describe("Dimas: mode cadangan", () => {
  it("menolak permintaan potongan harga dan mengarahkan ke pemilik saat berkunjung", () => {
    for (const teks of ["Bisa nego?", "Ada diskon tidak?", "harga pas berapa", "Bisa kurang sedikit?"]) {
      const k = putuskanCadangan(teks, { car, showroom, waktu: malam });
      expect(k.jenis).toBe("tolak_nego");
      expect(semuaTeks(k)).toMatch(/tidak dapat memberikan potongan harga/);
      expect(semuaTeks(k)).toMatch(/pemilik showroom/);
      // Tetap menjawab ketersediaan dan harga yang tercatat.
      expect(semuaTeks(k)).toMatch(/^Mitsubishi Xpander 2019 masih tersedia dengan harga Rp 195\.000\.000\./);
    }
  });

  it("pertanyaan kredit, cicilan, DP, uang muka, leasing diteruskan ke Fajar", () => {
    for (const teks of ["Bisa kredit?", "cicilannya berapa per bulan", "DP minimal berapa?", "uang muka 30 juta", "lewat leasing apa?"]) {
      expect(putuskanCadangan(teks, { car, showroom, waktu: malam }).jenis).toBe("ke_fajar");
    }
  });

  it("ingin datang atau melihat langsung diteruskan ke Sinta", () => {
    for (const teks of ["Saya mau datang besok", "Bisa lihat langsung?", "boleh test drive?"]) {
      expect(putuskanCadangan(teks, { car, showroom, waktu: malam }).jenis).toBe("ke_sinta");
    }
  });

  it("mengenali bagian mobil dan jenis berkas yang diminta", () => {
    expect(putuskanCadangan("kirim video dalamnya dan foto dalamnya", { car, showroom })).toEqual({ jenis: "media_bagian", bagian: ["interior"], media: "semua" });
    expect(putuskanCadangan("Ada foto mesinnya?", { car, showroom })).toEqual({ jenis: "media_bagian", bagian: ["mesin"], media: "foto" });
    expect(putuskanCadangan("Sebelum datang, minta video bagasi dan dasbornya", { car, showroom })).toEqual({ jenis: "media_bagian", bagian: ["dasbor", "belakang"], media: "video" });
    expect(putuskanCadangan("Kirim videonya", { car, showroom }).jenis).toBe("video");
    expect(putuskanCadangan("Mobilnya dalam kondisi baik?", { car, showroom }).jenis).not.toBe("media_bagian");
  });

  it("menjawab ketersediaan dari data mobil, formal, maksimal 3 kalimat", () => {
    const k = putuskanCadangan("Apakah mobil ini masih tersedia?", { car, showroom, waktu: malam });
    expect(k.jenis).toBe("jawab");
    const teks = semuaTeks(k);
    expect(teks).toBe("Selamat malam, Bapak/Ibu. Mitsubishi Xpander 2019 masih tersedia dengan harga Rp 195.000.000. Jarak tempuhnya 45.000 kilometer dan pajak berlaku hingga Agustus 2027.");
    expect(teks.split(/(?<=\.)\s+/)).toHaveLength(3);
  });

  it("pertanyaan di luar data menandai perlu pemilik", () => {
    const k = putuskanCadangan("Apakah mobil ini pernah banjir dan bisa tukar tambah?", { car, showroom, waktu: malam });
    expect(k.jenis).toBe("pemilik");
    expect(semuaTeks(k)).toBe(PESAN_PERLU_PEMILIK);
  });

  it("tanpa mobil yang jelas meminta pembeli memilih mobil", () => {
    expect(putuskanCadangan("harganya berapa?", { showroom, waktu: malam }).jenis).toBe("pilih_mobil");
  });

  it("semua templat formal, memakai Bapak/Ibu, tanpa emoji dan tanpa bahasa gaul", () => {
    const pertanyaan = ["masih ada?", "harganya?", "km berapa", "pajak sampai kapan", "lokasinya di mana", "halo", "bisa nego", "apakah ada garansi mesin?"];
    for (const p of pertanyaan) {
      const teks = semuaTeks(putuskanCadangan(p, { car, showroom, waktu: malam }));
      if (!teks) continue;
      expect(lolosGayaFormal(teks), p).toBe(true);
      expect(adaEmoji(teks)).toBe(false);
      expect(teks).toMatch(/Bapak\/Ibu/);
    }
  });

  it("mengenali beberapa niat sekaligus", () => {
    expect(kenaliNiat("Harganya berapa dan pajaknya hidup?")).toEqual(expect.arrayContaining(["harga", "pajak"]));
  });

  it("pertanyaan lokasi tanpa titik peta tetap memberi tautan pencarian alamat di Google Maps", () => {
    const k = putuskanCadangan("Lokasi", { showroom, waktu: malam });
    expect(k.jenis).toBe("lokasi");
    expect(semuaTeks(k)).toContain("https://www.google.com/maps/search/?api=1&query=Jalan%20Perintis%20Kemerdekaan%2C%20Makassar");
  });

  it("membaca titik lokasi dari tautan Google Maps atau koordinat", () => {
    expect(bacaKoordinat("-5.1352, 119.4883")).toEqual({ lat: -5.1352, lng: 119.4883 });
    expect(bacaKoordinat("https://www.google.com/maps/place/Jaya+Mobil/@-5.13,119.48,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d-5.1352!4d119.4883")).toEqual({ lat: -5.1352, lng: 119.4883 });
    expect(bacaKoordinat("https://maps.google.com/?q=-6.2,106.8166")).toEqual({ lat: -6.2, lng: 106.8166 });
    expect(bacaKoordinat("Jalan Sudirman")).toBeNull();
    expect(bacaKoordinat("95, 200")).toBeNull();
  });

  it("mengenali mobil dari nama model lengkap atau sebagian", () => {
    const daftar = [
      { ...car, id: 1, model: "Xpander Cross" },
      { ...car, id: 2, model: "Kijang Innova" },
      { ...car, id: 3, model: "MX-5" },
    ] as Car[];
    expect(cariMobilDariTeks("simulasi Xpander dp 30%", daftar)?.id).toBe(1);
    expect(cariMobilDariTeks("Innova masih ada?", daftar)?.id).toBe(2);
    expect(cariMobilDariTeks("harga mx5 berapa", daftar)?.id).toBe(3);
    expect(cariMobilDariTeks("ada mobil keluarga?", daftar)).toBeUndefined();
  });
});

describe("Dimas: pemeriksaan jawaban Copilot", () => {
  it("menerima jawaban formal yang sesuai data", () => {
    const hasil = periksaJawabanCopilot("Selamat malam, Bapak. Mobil tersebut masih tersedia dengan harga Rp 195.000.000.", car);
    expect(hasil.ok).toBe(true);
  });

  it("menghapus emoji, membatasi 3 kalimat", () => {
    const hasil = periksaJawabanCopilot("Selamat malam, Bapak. 🚗 Mobil masih tersedia. Jarak tempuh 45.000 kilometer. Warnanya putih. Pajak berlaku.", car);
    expect(hasil.ok && hasil.pesan).toBe("Selamat malam, Bapak. Mobil masih tersedia. Jarak tempuh 45.000 kilometer.");
  });

  it("menolak bahasa gaul, harga karangan, dan janji diskon", () => {
    expect(periksaJawabanCopilot("Masih ada gan, harga nego.", car).ok).toBe(false);
    expect(periksaJawabanCopilot("Harganya Rp 180.000.000 saja, Bapak.", car).ok).toBe(false);
    expect(periksaJawabanCopilot("Ada diskon 5 juta untuk Bapak.", car).ok).toBe(false);
  });

  it("PERLU_PEMILIK diteruskan ke pemilik", () => {
    expect(periksaJawabanCopilot("PERLU_PEMILIK", car)).toEqual({ ok: false, perluPemilik: true });
  });
});
