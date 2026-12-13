import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ json: vi.fn<(instruksi: string, input: unknown, schema: unknown) => Promise<unknown>>() }));
vi.mock("@/server/copilot", () => ({ copilotJson: palsu.json, copilotTeks: vi.fn(async () => { throw new Error("Copilot mati"); }) }));

import { DURASI_KARTU, rencanakanSegmen, type BahanKlip } from "@/agents/rara-logika";
import { jalankanRara } from "@/agents/rara";
import { terjemahkanCadangan, terjemahkanRevisi, type KonteksRevisi } from "@/agents/rara-revisi";
import { hitungCicilan } from "@/lib/kredit";
import { formatRupiah } from "@/lib/format";
import {
  bersihkanPengaturan, gayaVideoSchema, klipEfektif, pengaturanAwal, pengaturanBawaan, pengaturanVideoSchema, teksCicilanPenutup, teksSegmenVideo,
  teksVideoAman, terapkanPreset, type PengaturanVideo,
} from "@/lib/pengaturan-video";
import type { Car } from "@/lib/types";
import { daftarAkun } from "@/server/auth";
import { bukaDb, setDb, type Db } from "@/server/db";
import { hitungVideo } from "@/server/kuota";
import { asetTerbaru } from "@/server/repo";
import { PESAN_REVISI_KHUSUS_BERBAYAR, pesanRevisiHabis } from "@/lib/paket";
import { isiDataContoh } from "@/server/seed";
import {
  daftarVersi, gayaShowroom, gunakanVersi, mintaRevisi, pengaturanAktif, revisiTerpakai, riwayatRevisi, simpanGayaShowroom, simpanVersi, versiAktif, versiPembeli,
} from "@/server/video-versi";

const car = {
  id: 7, merek: "Toyota", model: "Avanza", tahun: 2021, warna: "Silver", transmisi: "otomatis", jarak_tempuh_km: 45000, harga: 195_000_000,
  kondisi: "Mesin halus, AC masih bagus", kelengkapan: "BPKB, STNK",
} as Car;
const media = [
  { id: 11, label: "depan" as const, urutan: 0, jenis: "video" as const, durasi: 12 },
  { id: 12, label: "samping" as const, urutan: 1, jenis: "video" as const, durasi: 10 },
  { id: 13, label: "interior" as const, urutan: 2, jenis: "video" as const, durasi: 9 },
  { id: 14, label: "mesin" as const, urutan: 3, jenis: "foto" as const, durasi: null },
];
const konteks: KonteksRevisi = { car, warnaShowroom: "#1F5F4A", media };
const awal = pengaturanBawaan("#1F5F4A");

describe("PengaturanVideo: validasi skema ketat", () => {
  it("menolak warna, durasi, dan kunci yang tidak dikenal", () => {
    expect(pengaturanVideoSchema.safeParse(awal).success).toBe(true);
    expect(awal.durasi_target).toBeGreaterThanOrEqual(30);
    expect(awal.durasi_target).toBeLessThanOrEqual(35);
    expect(awal.durasi_penutup).toBe(4);
    const salah: [string, unknown][] = [
      ["warna tanpa pagar", { ...awal, teks: { ...awal.teks, warna: "FFFFFF" } }],
      ["nama warna", { ...awal, penutup: { ...awal.penutup, warna_latar: "red" } }],
      ["warna 5 digit", { ...awal, penutup: { ...awal.penutup, warna_teks: "#12345" } }],
      ["durasi 61", { ...awal, durasi_target: 61 }],
      ["durasi 14", { ...awal, durasi_target: 14 }],
      ["penutup 7", { ...awal, durasi_penutup: 7 }],
      ["klip 11 detik", { ...awal, klip: [{ media_id: 1, durasi: 11, sembunyi: false, jenis_teks: "otomatis", teks: null }] }],
      ["harga ikut diubah", { ...awal, harga: 150_000_000 }],
      ["argumen ffmpeg", { ...awal, ffmpeg: "-vf drawtext" }],
    ];
    for (const [nama, nilai] of salah) expect(pengaturanVideoSchema.safeParse(nilai).success, nama).toBe(false);
  });

  it("teks video tidak boleh menyebut harga lain atau potongan harga; teks berbahaya dikembalikan ke nilai lama", () => {
    expect(teksVideoAman("Rp 195 juta · Siap pakai", car.harga)).toBe(true);
    expect(teksVideoAman("Harga Rp 195.000.000", car.harga)).toBe(true);
    expect(teksVideoAman("Bisa kredit uang muka 20%", car.harga)).toBe(true);
    expect(teksVideoAman("Hanya Rp 150 juta", car.harga)).toBe(false);
    expect(teksVideoAman("Diskon besar akhir tahun", car.harga)).toBe(false);
    const { pengaturan, peringatan } = bersihkanPengaturan({
      ...awal,
      pembuka: { aktif: true, teks: "Cuma 150jt" },
      penutup: { ...awal.penutup, judul: "Potongan 10 juta hari ini" },
      klip: [{ media_id: 999, durasi: null, sembunyi: false, jenis_teks: "kustom", teks: "Klip mobil lain" },
        { media_id: 11, durasi: 5, sembunyi: false, jenis_teks: "kustom", teks: "Siap pakai 🚗" }],
    }, { harga: car.harga, mediaIds: media.map((m) => m.id), sebelum: awal });
    expect(pengaturan.pembuka.teks).toBe("");
    expect(pengaturan.penutup.judul).toBe("");
    expect(pengaturan.klip).toEqual([{ media_id: 11, durasi: 5, sembunyi: false, jenis_teks: "kustom", teks: "Siap pakai" }]);
    expect(peringatan.join(" ")).toMatch(/harga asli mobil/);
  });
});

describe("Revisi video: mode cadangan berbasis aturan", () => {
  it("durasi 40 detik dan transisi geser", () => {
    const h = terjemahkanCadangan("Perlama video jadi 40 detik dan pakai transisi geser halus", awal, konteks);
    expect(h.pengaturan.durasi_target).toBe(40);
    expect(h.pengaturan.transisi).toBe("geser_kiri");
    expect(h.perubahan).toEqual(expect.arrayContaining(["Durasi video sekitar 40 detik", "Transisi: geser ke kiri"]));
  });

  it("warna latar penutup hitam, tulisan emas, dan kalimat penutup", () => {
    const h = terjemahkanCadangan("Ganti warna latar akhir jadi hitam dengan tulisan emas, tambahkan tulisan 'Bisa kredit uang muka 20%'", awal, konteks);
    expect(h.pengaturan.penutup).toMatchObject({ latar: "warna", warna_latar: "#111312", warna_teks: "#E5A93C", judul: "Bisa kredit uang muka 20%" });
    expect(h.pengaturan.teks.warna).toBe("#FFFFFF");
  });

  it("durasi klip interior, tulisan klip kedua, matikan musik, teks pembuka, dan urutan klip", () => {
    const h = terjemahkanCadangan("Klip interior dibuat lebih lama 6 detik, ubah tulisan klip kedua jadi 'Kabin bersih terawat', dan matikan musiknya", awal, konteks);
    const interior = h.pengaturan.klip.find((k) => k.media_id === 13);
    expect(interior?.durasi).toBe(6);
    expect(h.pengaturan.klip[1]).toMatchObject({ media_id: 12, jenis_teks: "kustom", teks: "Kabin bersih terawat" });
    expect(h.pengaturan.musik).toEqual({ aktif: false, volume: "mati" });

    const urut = terjemahkanCadangan("Pindahkan klip interior ke urutan kedua", awal, konteks);
    expect(urut.pengaturan.klip.map((k) => k.media_id)).toEqual([11, 13, 12, 14]);

    const pembuka = terjemahkanCadangan("Ganti teks pembuka jadi 'Siap pakai harian'", awal, konteks);
    expect(pembuka.pengaturan.pembuka).toEqual({ aktif: true, teks: "Siap pakai harian" });

    const foto = terjemahkanCadangan("Latar akhir pakai foto mobil yang diburamkan", awal, konteks);
    expect(foto.pengaturan.penutup.latar).toBe("foto_buram");

    const tidak = terjemahkanCadangan("Halo Rara apa kabar", awal, konteks);
    expect(tidak.dikenali).toBe(false);
  });

  it("gaya fokus kredit: uang muka 20%, angka cicilan dihitung lib/kredit.ts dari harga asli dan bunga showroom", () => {
    const h = terjemahkanCadangan("Ubah ke gaya fokus kredit dengan uang muka 20%", awal, konteks);
    expect(h.pengaturan.preset).toBe("fokus_kredit");
    expect(h.pengaturan.kredit).toEqual({ uang_muka_persen: 20, tenor_tahun: 5 });
    expect(h.pengaturan.penutup.judul).toBe("Bisa kredit · Uang muka 20%");
    const bunga = 5.5;
    const harapan = hitungCicilan(car.harga, 39_000_000, bunga, 60).cicilan;
    const teks = teksSegmenVideo(
      [{ mediaId: 11, label: "depan" }, { mediaId: 12, label: "samping" }, { mediaId: 13, label: "interior" }],
      h.pengaturan, ["Avanza 2021 · Matic", "45.000 km", "Rp 195 juta"], car.harga, bunga,
    );
    expect(teks.at(-1)).toBe(`Cicilan ${formatRupiah(harapan)}/bulan`);
    expect(teksCicilanPenutup(car.harga, bunga, h.pengaturan.kredit)).toBe(`Uang muka 20% · Cicilan ${formatRupiah(harapan)} x 60`);
  });

  it("tulisan per klip: label sudut, kosong, dan kustom tampil di setiap klip (bukan hanya 3 klip)", () => {
    const p: PengaturanVideo = {
      ...awal,
      klip: [
        { media_id: 11, durasi: null, sembunyi: false, jenis_teks: "label_sudut", teks: null },
        { media_id: 12, durasi: null, sembunyi: false, jenis_teks: "kosong", teks: null },
        { media_id: 13, durasi: null, sembunyi: false, jenis_teks: "kustom", teks: "Kabin bersih" },
      ],
    };
    const segmen = [11, 12, 13, 14].map((id) => ({ mediaId: id, label: media.find((m) => m.id === id)!.label }));
    expect(teksSegmenVideo(segmen, p, ["A", "B", "C"], car.harga, 5.5)).toEqual(["Tampak Depan", null, "Kabin bersih", "Mesin"]);
  });
});

describe("Revisi video: mode Copilot (dipalsukan)", () => {
  beforeEach(() => { palsu.json.mockReset(); });

  it("memakai JSON Copilot yang lolos skema, tetapi teks dengan harga palsu/diskon dikembalikan", async () => {
    palsu.json.mockResolvedValue({
      ringkasan: "Durasi video menjadi 40 detik dan kalimat penutup diganti.",
      simpan_gaya: false,
      pengaturan: { ...awal, durasi_target: 40, penutup: { ...awal.penutup, judul: "Diskon 5 juta khusus hari ini" } },
    });
    const h = await terjemahkanRevisi("Perlama jadi 40 detik dan tulis diskon 5 juta di akhir", awal, konteks);
    expect(h.mode).toBe("copilot");
    expect(h.berubah).toBe(true);
    expect(h.pengaturan.durasi_target).toBe(40);
    expect(h.pengaturan.penutup.judul).toBe("");
    expect(h.ringkasan).toMatch(/harga asli mobil/);
    const [instruksi, input] = palsu.json.mock.calls[0];
    expect(instruksi).toMatch(/HANYA mengubah pengaturan video/);
    expect((input as { daftar_klip: unknown[] }).daftar_klip).toHaveLength(4);
  });

  it("Copilot melewatkan sebagian perintah: perubahan yang dikenali aturan tetap ditambahkan tanpa digandakan", async () => {
    palsu.json.mockResolvedValue({ ringkasan: "Musik dimatikan.", simpan_gaya: false, pengaturan: { ...awal, musik: { aktif: false, volume: "mati" } } });
    const h = await terjemahkanRevisi("Klip interior dibuat lebih lama 6 detik, ubah tulisan klip kedua jadi 'Kabin bersih terawat', dan matikan musiknya", awal, konteks);
    expect(h.mode).toBe("copilot");
    expect(h.pengaturan.musik).toEqual({ aktif: false, volume: "mati" });
    expect(h.pengaturan.klip.find((k) => k.media_id === 13)?.durasi).toBe(6);
    expect(h.pengaturan.klip[1]).toMatchObject({ media_id: 12, jenis_teks: "kustom", teks: "Kabin bersih terawat" });
    expect(h.ringkasan).toMatch(/Musik dimatikan/);
    expect(h.ringkasan).toMatch(/klip interior 6 detik/);

    // Perubahan relatif tidak dihitung dua kali: Copilot sudah memperlama 32→42, aturan juga +10 dari 32.
    palsu.json.mockResolvedValue({ ringkasan: "Durasi diperlama.", simpan_gaya: false, pengaturan: { ...awal, durasi_target: 42 } });
    expect((await terjemahkanRevisi("Perlama videonya", awal, konteks)).pengaturan.durasi_target).toBe(42);

    // Permintaan mengubah harga ditolak dengan penjelasan.
    palsu.json.mockResolvedValue({ ringkasan: "", simpan_gaya: false, pengaturan: awal });
    const harga = await terjemahkanRevisi("Tulis di akhir diskon 10 juta, harga jadi Rp 150 juta", awal, konteks);
    expect(harga.berubah).toBe(false);
    expect(harga.ringkasan).toMatch(/Harga dan potongan harga tidak bisa diubah/);
  });

  it("preset dari Copilot melengkapi warna/transisi; Copilot gagal memakai mode cadangan", async () => {
    palsu.json.mockResolvedValue({ ringkasan: "Gaya mewah emas dipakai.", simpan_gaya: true, pengaturan: { ...awal, preset: "mewah_emas" } });
    const mewah = await terjemahkanRevisi("Pakai gaya mewah emas dan simpan untuk video berikutnya", awal, konteks);
    expect(mewah.pengaturan).toMatchObject({ preset: "mewah_emas", transisi: "xfade_halus", gaya_warna: "elegan" });
    expect(mewah.pengaturan.penutup.warna_teks).toBe("#E5A93C");
    expect(mewah.simpanGaya).toBe(true);

    palsu.json.mockImplementation(async () => { throw new Error("Copilot mati"); });
    const cadangan = await terjemahkanRevisi("Matikan musik", awal, konteks);
    expect(cadangan.mode).toBe("cadangan");
    expect(cadangan.pengaturan.musik.aktif).toBe(false);
    expect(cadangan.ringkasan).toBe("Baik. Musik dimatikan.");
  });
});

describe("rencanakanSegmen: durasi lebih lama dan pengaturan klip", () => {
  const sampel = (d: number) => Array.from({ length: d * 2 }, (_, i) => ({ t: i / 2, kecerahan: 120, adegan: 0.01 }));
  const bahan: BahanKlip[] = [
    { id: 1, jenis: "video", label: "depan", urutan: 0, durasi: 30, sampel: sampel(30) },
    { id: 2, jenis: "video", label: "samping", urutan: 1, durasi: 25, sampel: sampel(25) },
    { id: 3, jenis: "video", label: "interior", urutan: 2, durasi: 20, sampel: sampel(20) },
  ];
  const total = (s: { panjang: number }[], kartu = DURASI_KARTU) => s.reduce((a, x) => a + x.panjang, 0) + kartu;

  it("target 45 detik (isi 41 + penutup 4) dan target bawaan 32 detik", () => {
    const panjang = rencanakanSegmen(bahan, { durasiIsi: 41 });
    expect(total(panjang)).toBeGreaterThanOrEqual(42);
    expect(total(panjang)).toBeLessThanOrEqual(46);
    const bawaan = rencanakanSegmen(bahan);
    expect(total(bawaan)).toBeGreaterThanOrEqual(30);
    expect(total(bawaan)).toBeLessThanOrEqual(35);
  });

  it("urutan, durasi khusus, dan klip yang disembunyikan mengikuti pengaturan penjual", () => {
    const seg = rencanakanSegmen(bahan, {
      durasiIsi: 26,
      klip: [{ media_id: 3, durasi: 6, sembunyi: false }, { media_id: 1, durasi: null, sembunyi: false }, { media_id: 2, durasi: null, sembunyi: true }],
    });
    expect(seg[0]).toMatchObject({ mediaId: 3, panjang: 6 });
    expect(seg.some((s) => s.mediaId === 2)).toBe(false);
    expect(seg.map((s) => s.mediaId)).toEqual(seg.map((s) => s.mediaId).sort((a, b) => (a === 3 ? -1 : b === 3 ? 1 : 0)));
  });

  it("transisi tumpang tindih menambah isi agar durasi akhir tetap sesuai target", () => {
    const tanpa = total(rencanakanSegmen(bahan, { durasiIsi: 28 }));
    const dengan = total(rencanakanSegmen(bahan, { durasiIsi: 28, tumpang: 0.6 }));
    expect(dengan).toBeGreaterThan(tanpa);
  });
});

describe("Riwayat versi, gaya bawaan, dan kuota revisi (database)", () => {
  let db: Db;
  let sid: number;
  let voxy: number;
  const versi = (status: "draf" | "disetujui", n: number, data?: PengaturanVideo) => versiMobil(voxy, n, status, data);
  const versiMobil = (carId: number, n: number, status: "draf" | "disetujui" = "disetujui", data?: PengaturanVideo) => simpanVersi({
    sid, carId, status, waktu: new Date(Date.now() + n * 1000).toISOString(),
    videoTegak: `media/iklan/${carId}/${n}-tegak.mp4`, videoMendatar: `media/iklan/${carId}/${n}-mendatar.mp4`,
    teks: { olx: `olx ${n}`, facebook: `fb ${n}`, instagram: `ig ${n}`, telegram: `tg ${n}` },
    data: { pengaturan: data ?? awal, teks_layar: ["A", "B", "C"] },
  }, db);

  beforeEach(async () => {
    db = bukaDb(":memory:");
    setDb(db);
    sid = await isiDataContoh(db, { tanpaVideo: true });
    voxy = (db.prepare("SELECT id FROM cars WHERE model = 'Voxy'").get() as { id: number }).id;
    db.prepare("DELETE FROM ad_assets WHERE car_id = ?").run(voxy);
    palsu.json.mockReset().mockImplementation(async () => { throw new Error("Copilot mati"); });
  });
  afterEach(() => { setDb(undefined); db.close(); });

  it("setiap revisi menjadi versi baru; Gunakan versi ini mengaktifkan versi lama tanpa menghapus versi lain", () => {
    expect(versi("disetujui", 1)).toBe(1);
    expect(versi("draf", 2, { ...awal, durasi_target: 40 })).toBe(2);
    expect(daftarVersi(voxy, db).map((v) => v.versi)).toEqual([2, 1]);
    expect(versiAktif(voxy, db)?.versi).toBe(2);
    expect(versiAktif(voxy, db)?.data?.pengaturan.durasi_target).toBe(40);
    expect(versiPembeli(voxy, db)?.versi).toBe(1);
    expect(asetTerbaru(voxy, "video_tegak", db, true)?.path_atau_isi).toBe(`media/iklan/${voxy}/1-tegak.mp4`);

    expect(gunakanVersi(sid, voxy, 1, db).ok).toBe(true);
    expect(versiAktif(voxy, db)?.versi).toBe(1);
    expect(daftarVersi(voxy, db)).toHaveLength(2);
    expect(daftarVersi(voxy, db)[0].status).toBe("ditolak");

    expect(gunakanVersi(sid, voxy, 2, db).ok).toBe(true);
    expect(versiAktif(voxy, db)?.versi).toBe(2);
    expect(asetTerbaru(voxy, "video_tegak", db, true)?.path_atau_isi).toBe(`media/iklan/${voxy}/2-tegak.mp4`);
    expect(pengaturanAktif(sid, voxy, db).durasi_target).toBe(40);
  });

  it("gaya favorit disimpan per showroom dan dipakai untuk video mobil berikutnya", () => {
    const mewah = terapkanPreset(awal, "mewah_emas");
    simpanGayaShowroom(sid, { ...mewah, durasi_target: 38 }, db);
    const gaya = gayaShowroom(sid, db);
    expect(gayaVideoSchema.safeParse(gaya).success).toBe(true);
    expect(gaya).toMatchObject({ preset: "mewah_emas", durasi_target: 38, transisi: "xfade_halus" });
    const baru = pengaturanAwal("#1F5F4A", gaya);
    expect(baru).toMatchObject({ preset: "mewah_emas", durasi_target: 38, klip: [], pembuka: { aktif: true, teks: "" } });
    // Mobil tanpa versi berpengaturan memakai gaya bawaan showroom.
    const brio = (db.prepare("SELECT id FROM cars WHERE model = 'Brio'").get() as { id: number }).id;
    expect(pengaturanAktif(sid, brio, db).durasi_target).toBe(38);

    versi("disetujui", 1);
    const simpan = mintaRevisi(sid, voxy, { perintah: "Simpan gaya ini untuk video berikutnya" }, db);
    expect(simpan).toMatchObject({ ok: true, jobId: null });
    expect(gayaShowroom(sid, db)?.durasi_target).toBe(awal.durasi_target);
    expect(revisiTerpakai(sid, voxy, db)).toBe(0);
  });

  it("Starter dan Pro: 3 revisi per mobil, revisi ke-4 ditolak tanpa memotong jatah video; gagal tidak dihitung, yang masih antre dihitung", () => {
    expect(mintaRevisi(sid, voxy, { perintah: "Matikan musik" }, db)).toMatchObject({ ok: false, pesan: expect.stringMatching(/Belum ada video/) });
    versi("disetujui", 1);
    const selesaikan = (status = "selesai") => db.prepare("UPDATE jobs SET status = ? WHERE jenis = 'rara' AND status = 'antre'").run(status);
    const videoAwal = hitungVideo(sid, "pro", "Asia/Makassar", db);
    const pemakaianAwal = db.prepare("SELECT COUNT(*) AS n FROM pemakaian_video").get();

    const r1 = mintaRevisi(sid, voxy, { perintah: "Matikan musik" }, db);
    expect(r1).toMatchObject({ ok: true, pesan: expect.stringMatching(/revisi 1 dari 3/) });
    expect(revisiTerpakai(sid, voxy, db)).toBe(1); // masih antre tetap dihitung
    expect(mintaRevisi(sid, voxy, { perintah: "Perlama 40 detik" }, db)).toMatchObject({ ok: false, pesan: expect.stringMatching(/masih membuat video/) });
    selesaikan("gagal");
    expect(revisiTerpakai(sid, voxy, db)).toBe(0); // gagal tidak dihitung

    for (let i = 1; i <= 3; i++) {
      expect(mintaRevisi(sid, voxy, { perintah: `Perlama ${30 + i} detik` }, db)).toMatchObject({ ok: true, pesan: expect.stringMatching(new RegExp(`revisi ${i} dari 3`)) });
      selesaikan();
    }
    expect(mintaRevisi(sid, voxy, { perintah: "Pakai gaya mewah emas" }, db)).toEqual({ ok: false, pesan: pesanRevisiHabis(3) });
    expect(pesanRevisiHabis(3)).toMatch(/^Batas 3 revisi video dengan Copilot untuk mobil ini sudah habis\./);
    expect(hitungVideo(sid, "pro", "Asia/Makassar", db)).toBe(videoAwal);
    // "Simpan gaya" tetap bisa (tidak merakit video, tidak dihitung).
    expect(mintaRevisi(sid, voxy, { perintah: "Simpan gaya ini untuk video berikutnya" }, db)).toMatchObject({ ok: true, jobId: null });
    expect(revisiTerpakai(sid, voxy, db)).toBe(3);

    // Batas dihitung per mobil, dan Starter memakai batas yang sama.
    db.prepare("UPDATE showroom SET paket = 'starter' WHERE id = ?").run(sid);
    const brio = (db.prepare("SELECT id FROM cars WHERE model = 'Brio'").get() as { id: number }).id;
    versiMobil(brio, 1);
    expect(mintaRevisi(sid, voxy, { perintah: "Matikan musik" }, db)).toEqual({ ok: false, pesan: pesanRevisiHabis(3) });
    expect(mintaRevisi(sid, brio, { perintah: "Matikan musik" }, db)).toMatchObject({ ok: true, pesan: expect.stringMatching(/revisi 1 dari 3/) });
    expect(db.prepare("SELECT COUNT(*) AS n FROM pemakaian_video").get()).toEqual(pemakaianAwal);
  });

  it("Paket Gratis: revisi Copilot ditolak tanpa job/riwayat; paket berbayar yang habis ikut terkunci, versi lama tetap bisa dipakai, hitungan dilanjutkan setelah bayar lagi", () => {
    versi("disetujui", 1);
    const selesaikan = () => db.prepare("UPDATE jobs SET status = 'selesai' WHERE jenis = 'rara' AND status = 'antre'").run();
    const jumlah = () => db.prepare("SELECT (SELECT COUNT(*) FROM jobs WHERE jenis = 'rara') AS job, (SELECT COUNT(*) FROM revisi_video) AS revisi").get();
    expect(PESAN_REVISI_KHUSUS_BERBAYAR).toMatch(/daftar Paket Starter atau Pro/);

    db.prepare("UPDATE showroom SET paket = 'gratis', paket_berakhir = NULL WHERE id = ?").run(sid);
    const sebelum = jumlah();
    for (const masukan of [
      { perintah: "Matikan musik" },
      { perintah: "Simpan gaya ini untuk video berikutnya" },
      { perintah: "Ubah cepat", pengaturan: { ...awal, durasi_target: 40 }, ringkasan: "Durasi 40 detik" },
    ]) expect(mintaRevisi(sid, voxy, masukan, db)).toEqual({ ok: false, pesan: PESAN_REVISI_KHUSUS_BERBAYAR });
    expect(jumlah()).toEqual(sebelum);

    // Pro aktif: 2 revisi, lalu masa aktif habis (kembali ke Gratis).
    db.prepare("UPDATE showroom SET paket = 'pro', paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() + 86_400_000).toISOString(), sid);
    for (let i = 0; i < 2; i++) { expect(mintaRevisi(sid, voxy, { perintah: `Perlama ${35 + i} detik` }, db).ok).toBe(true); selesaikan(); }
    versi("draf", 2, { ...awal, durasi_target: 40 });
    db.prepare("UPDATE showroom SET paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() - 1000).toISOString(), sid);
    expect(mintaRevisi(sid, voxy, { perintah: "Matikan musik" }, db)).toEqual({ ok: false, pesan: PESAN_REVISI_KHUSUS_BERBAYAR });
    expect(gunakanVersi(sid, voxy, 1, db).ok).toBe(true);
    expect(daftarVersi(voxy, db)).toHaveLength(2);
    expect(riwayatRevisi(sid, voxy, db)).toHaveLength(2);

    // Bayar lagi: sisa revisi melanjutkan hitungan lama (revisi ke-3, lalu habis).
    db.prepare("UPDATE showroom SET paket_berakhir = ? WHERE id = ?").run(new Date(Date.now() + 86_400_000).toISOString(), sid);
    expect(mintaRevisi(sid, voxy, { perintah: "Matikan musik" }, db)).toMatchObject({ ok: true, pesan: expect.stringMatching(/revisi 3 dari 3/) });
    selesaikan();
    expect(mintaRevisi(sid, voxy, { perintah: "Pakai transisi geser" }, db)).toEqual({ ok: false, pesan: pesanRevisiHabis(3) });
  });

  it("perintah tanpa perubahan tidak memakai jatah revisi atau kuota", async () => {
    versi("disetujui", 1);
    const r = mintaRevisi(sid, voxy, { perintah: "Halo Rara apa kabar" }, db);
    if (!r.ok || !r.jobId) throw new Error("revisi gagal diantre");
    const hasil = await jalankanRara(r.jobId, voxy, { revisiId: (db.prepare("SELECT id FROM revisi_video ORDER BY id DESC").get() as { id: number }).id }, db);
    expect(hasil).toMatchObject({ tanpaPerubahan: true });
    const riwayat = riwayatRevisi(sid, voxy, db);
    expect(riwayat[0]).toMatchObject({ status: "tanpa_perubahan", mode: "cadangan" });
    expect(riwayat[0].ringkasan).toMatch(/belum menemukan perubahan/);
    expect(revisiTerpakai(sid, voxy, db)).toBe(0);
    expect(daftarVersi(voxy, db)).toHaveLength(1);
  });

  it("showroom lain tidak bisa merevisi, melihat riwayat, atau memakai versi mobil showroom ini", () => {
    versi("disetujui", 1);
    mintaRevisi(sid, voxy, { perintah: "Matikan musik" }, db);
    const lain = daftarAkun({ nama: "Rina", email: "rina@contoh.id", sandi: "rahasia1", showroom: { nama: "Maju Motor", nomor_telepon: "0812", alamat: "Jalan Sudirman 1", kota: "Jakarta", zona_waktu: "Asia/Jakarta" } }, db);
    if (!lain.ok) throw new Error(lain.pesan);
    expect(mintaRevisi(lain.showroomId, voxy, { perintah: "Matikan musik" }, db)).toEqual({ ok: false, pesan: "Mobil tidak ditemukan." });
    expect(gunakanVersi(lain.showroomId, voxy, 1, db)).toEqual({ ok: false, pesan: "Mobil tidak ditemukan." });
    expect(riwayatRevisi(lain.showroomId, voxy, db)).toEqual([]);
    expect(riwayatRevisi(sid, voxy, db)).toHaveLength(1);
  });

  it("migrasi: data versi lama tanpa nomor versi tetap terbaca berurutan", () => {
    const tambah = db.prepare("INSERT INTO ad_assets(showroom_id, car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, ?, 'video_tegak', ?, 'disetujui', ?)");
    tambah.run(sid, voxy, "a.mp4", "2026-01-01T00:00:00.000Z");
    tambah.run(sid, voxy, "b.mp4", "2026-02-01T00:00:00.000Z");
    expect(daftarVersi(voxy, db).map((v) => [v.versi, v.tegak?.path_atau_isi])).toEqual([[2, "b.mp4"], [1, "a.mp4"]]);
    // Pengaturan versi lama yang tidak tersimpan memakai bawaan; klip mengikuti urutan media mobil.
    expect(klipEfektif(pengaturanAktif(sid, voxy, db).klip, db.prepare("SELECT id, label, urutan, jenis FROM car_media WHERE car_id = ?").all(voxy) as never).length).toBeGreaterThan(0);
  });
});
