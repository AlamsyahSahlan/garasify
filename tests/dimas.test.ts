import { describe, expect, it } from "vitest";
import { detailMobil, inputCopilotDimas, kenaliNiat, periksaJawabanCopilot, PESAN_PERLU_PEMILIK, putuskanCadangan, tombolMobil } from "@/agents/dimas";
import { adaEmoji, lolosGayaFormal } from "@/agents/gaya";
import { cariMobilDariTeks, cariSemuaMobilDariTeks } from "@/server/repo";
import type { Car, Lead, Showroom } from "@/lib/types";
import { bacaKoordinat } from "@/lib/peta";
import { dariLokal } from "@/lib/waktu";

const showroom = { nama: "Jaya Motor", alamat: "Jalan Perintis Kemerdekaan", kota: "Makassar", jam_buka: "08.00–17.00 WITA", nomor_telepon: "0812-3456-7890" } as Showroom;
const car = {
  id: 3, merek: "Mitsubishi", model: "Xpander", varian: "Ultimate", tahun: 2019, transmisi: "otomatis", bahan_bakar: "Bensin", warna: "Putih",
  jarak_tempuh_km: 45000, harga: 195_000_000, pajak_berlaku_sampai: "2027-08-01", kondisi: "Mesin halus, kabin bersih", kelengkapan: "BPKB, STNK, buku servis", status: "tersedia",
} as Car;
const stokLengkap: Car[] = [
  car,
  { id: 1, merek: "Honda", model: "Brio", varian: "Satya E CVT", tahun: 2020, transmisi: "otomatis", bahan_bakar: "Bensin", warna: "Merah", jarak_tempuh_km: 41000, harga: 158_000_000, pajak_berlaku_sampai: "2027-01-01", kondisi: "Terawat", kelengkapan: "BPKB, STNK", status: "tersedia" } as Car,
  { id: 2, merek: "Toyota", model: "Avanza", varian: "1.5 G CVT", tahun: 2022, transmisi: "otomatis", bahan_bakar: "Bensin", warna: "Silver", jarak_tempuh_km: 27000, harga: 228_000_000, pajak_berlaku_sampai: "2027-03-01", kondisi: "Cat orisinal", kelengkapan: "BPKB, STNK, kunci cadangan", status: "tersedia" } as Car,
  { id: 4, merek: "Suzuki", model: "Ertiga", varian: "GX", tahun: 2018, transmisi: "manual", bahan_bakar: "Bensin", warna: "Abu-abu", jarak_tempuh_km: 68000, harga: 175_000_000, pajak_berlaku_sampai: "2027-05-01", kondisi: "Siap pakai", kelengkapan: "BPKB, STNK", status: "tersedia" } as Car,
  { id: 5, merek: "Toyota", model: "Fortuner", varian: "VRZ", tahun: 2017, transmisi: "otomatis", bahan_bakar: "Diesel", warna: "Hitam", jarak_tempuh_km: 88000, harga: 365_000_000, pajak_berlaku_sampai: "2027-02-01", kondisi: "Terjual", kelengkapan: "Lengkap", status: "terjual" } as Car,
];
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

  it("mengenali mobil dari nama model lengkap, sebagian, atau beberapa model sekaligus", () => {
    const daftar = [
      { ...car, id: 1, model: "Xpander Cross" },
      { ...car, id: 2, model: "Kijang Innova" },
      { ...car, id: 3, model: "MX-5" },
      { ...car, id: 4, model: "Avanza", tahun: 2021 },
      { ...car, id: 5, model: "Avanza", tahun: 2022 },
    ] as Car[];
    expect(cariMobilDariTeks("simulasi Xpander dp 30%", daftar)?.id).toBe(1);
    expect(cariMobilDariTeks("Innova masih ada?", daftar)?.id).toBe(2);
    expect(cariMobilDariTeks("harga mx5 berapa", daftar)?.id).toBe(3);
    expect(cariMobilDariTeks("ada mobil keluarga?", daftar)).toBeUndefined();
    expect(cariSemuaMobilDariTeks("Beda Avanza 2022 dan Xpander apa?", daftar).map((c) => c.id)).toEqual([1, 5]);
  });

  it("detailMobil menampilkan Kondisi dan Kelengkapan, dan tombolMobil berisi 5 tombol cepat", () => {
    const rincian = detailMobil(car);
    expect(rincian).toContain("Kondisi: Mesin halus, kabin bersih");
    expect(rincian).toContain("Kelengkapan: BPKB, STNK, buku servis");
    const tanpaKet = detailMobil({ ...car, kondisi: null, kelengkapan: null });
    expect(tanpaKet).not.toContain("Kondisi:");
    expect(tanpaKet).not.toContain("Kelengkapan:");
    expect(tombolMobil(car)).toEqual([
      { teks: "Simulasi kredit", data: "k:3" },
      { teks: "Jadwalkan kunjungan", data: "j:3" },
      { teks: "Foto/video dalam & mesin", data: "bg:3" },
      { teks: "Alamat showroom", data: "lok" },
      { teks: "Lihat mobil lain", data: "ml" },
    ]);
  });

  it("merekomendasikan dan membandingkan dari seluruh stok showroom (budget, termurah, 7 kursi, perbandingan)", () => {
    const matic200 = putuskanCadangan("Ada mobil otomatis di bawah 200 juta?", { showroom, stok: stokLengkap, waktu: malam });
    expect(matic200.jenis).toBe("rekomendasi");
    if (matic200.jenis === "rekomendasi") {
      expect(matic200.mobilCocok.map((c) => c.model)).toEqual(["Brio", "Xpander"]);
      expect(matic200.pesan).toContain("Rp 158.000.000");
      expect(lolosGayaFormal(matic200.pesan)).toBe(true);
    }

    const murah = putuskanCadangan("Mobil paling murah apa?", { showroom, stok: stokLengkap, waktu: malam });
    expect(murah.jenis).toBe("rekomendasi");
    if (murah.jenis === "rekomendasi") {
      expect(murah.mobilCocok[0].model).toBe("Brio");
      expect(murah.pesan).toContain("Honda Brio 2020");
      expect(murah.pesan).toContain("Rp 158.000.000");
    }

    const keluarga = putuskanCadangan("Ada mobil keluarga 7 kursi?", { showroom, stok: stokLengkap, waktu: malam });
    expect(keluarga.jenis).toBe("rekomendasi");
    if (keluarga.jenis === "rekomendasi") {
      expect(keluarga.mobilCocok.map((c) => c.model)).toEqual(expect.arrayContaining(["Ertiga", "Xpander", "Avanza"]));
      expect(keluarga.mobilCocok.some((c) => c.model === "Brio")).toBe(false);
    }

    const banding = putuskanCadangan("Beda Avanza dan Xpander di sini apa?", {
      showroom, stok: stokLengkap, mobilDisebut: cariSemuaMobilDariTeks("Beda Avanza dan Xpander di sini apa?", stokLengkap), waktu: malam,
    });
    expect(banding.jenis).toBe("rekomendasi");
    if (banding.jenis === "rekomendasi") {
      expect(banding.mobilCocok.map((c) => c.model).sort()).toEqual(["Avanza", "Xpander"]);
      expect(banding.pesan).toContain("Rp 228.000.000");
      expect(banding.pesan).toContain("Rp 195.000.000");
    }
  });
});

describe("Dimas: pemeriksaan jawaban Copilot", () => {
  it("menerima jawaban formal yang sesuai data, termasuk menyebut harga beberapa mobil dari stok", () => {
    expect(periksaJawabanCopilot("Selamat malam, Bapak. Mobil tersebut masih tersedia dengan harga Rp 195.000.000.", car).ok).toBe(true);
    const multi = periksaJawabanCopilot(
      "Selamat malam, Bapak/Ibu. Untuk mobil otomatis di bawah 200 juta, kami memiliki Honda Brio 2020 seharga Rp 158.000.000 dan Mitsubishi Xpander 2019 seharga Rp 195.000.000.",
      undefined,
      stokLengkap,
    );
    expect(multi.ok).toBe(true);
    const input = inputCopilotDimas("Ada mobil murah?", undefined, showroom, { nama: "Budi" } as Lead, [], null, stokLengkap);
    expect(input.stok_mobil_showroom.map((m) => m.model)).toEqual(["Xpander", "Brio", "Avanza", "Ertiga"]); // terjual tidak dimasukkan
    expect(input.stok_mobil_showroom[0]).toMatchObject({ id: 3, merek: "Mitsubishi", varian: "Ultimate", kondisi: "Mesin halus, kabin bersih", kelengkapan: "BPKB, STNK, buku servis" });
  });

  it("menghapus emoji, membatasi 4 kalimat", () => {
    const hasil = periksaJawabanCopilot("Selamat malam, Bapak. 🚗 Mobil masih tersedia. Jarak tempuh 45.000 kilometer. Warnanya putih. Pajak berlaku. Kalimat kelima dipotong.", car);
    expect(hasil.ok && hasil.pesan).toBe("Selamat malam, Bapak. Mobil masih tersedia. Jarak tempuh 45.000 kilometer. Warnanya putih.");
  });

  it("menolak bahasa gaul, harga karangan, dan janji diskon", () => {
    expect(periksaJawabanCopilot("Masih ada gan, harga nego.", car).ok).toBe(false);
    expect(periksaJawabanCopilot("Harganya Rp 180.000.000 saja, Bapak.", car, stokLengkap).ok).toBe(false);
    expect(periksaJawabanCopilot("Ada diskon 5 juta untuk Bapak.", car).ok).toBe(false);
  });

  it("PERLU_PEMILIK diteruskan ke pemilik", () => {
    expect(periksaJawabanCopilot("PERLU_PEMILIK", car)).toEqual({ ok: false, perluPemilik: true });
  });
});
