import { describe, expect, it } from "vitest";
import { aksiTindakLanjut, bacaWaktuKunjungan, jamTenang, perluPengingatH1, slotKunjungan, slotValid } from "@/agents/sinta";
import type { Appointment } from "@/lib/types";
import { bagianLokal, dariLokal } from "@/lib/waktu";

const sekarang = dariLokal(2026, 12, 12, 10); // Sabtu 12 Des 2026 pukul 10.00 WITA
const jamLalu = (n: number) => new Date(sekarang.getTime() - n * 3600_000).toISOString();
const dasar = { status: "tertarik" as const, sumber: "telegram" as const, jumlah_pengingat: 0, agen_aktif: "dimas", terakhir_pesan_masuk: jamLalu(30), terakhir_dihubungi: jamLalu(29) };

describe("Sinta: aturan tindak lanjut", () => {
  it("mengingatkan lead tertarik yang diam 24 jam", () => {
    expect(aksiTindakLanjut(dasar, sekarang, 3)).toBe("ingatkan");
  });

  it("tidak mengingatkan bila pembeli baru membalas atau jeda 24 jam belum lewat", () => {
    expect(aksiTindakLanjut({ ...dasar, terakhir_pesan_masuk: jamLalu(5) }, sekarang, 3)).toBeNull();
    expect(aksiTindakLanjut({ ...dasar, terakhir_dihubungi: jamLalu(10) }, sekarang, 3)).toBeNull();
  });

  it("menonaktifkan setelah batas pengingat tercapai", () => {
    expect(aksiTindakLanjut({ ...dasar, jumlah_pengingat: 3 }, sekarang, 3)).toBe("nonaktifkan");
    expect(aksiTindakLanjut({ ...dasar, jumlah_pengingat: 2 }, sekarang, 3)).toBe("ingatkan");
  });

  it("hanya status tertarik dari Telegram, dan tidak saat diambil alih pemilik", () => {
    expect(aksiTindakLanjut({ ...dasar, status: "baru" as never }, sekarang, 3)).toBeNull();
    expect(aksiTindakLanjut({ ...dasar, sumber: "manual" }, sekarang, 3)).toBeNull();
    expect(aksiTindakLanjut({ ...dasar, agen_aktif: "pemilik" }, sekarang, 3)).toBeNull();
  });

  it("mode paksa (Jalankan sekarang) mengabaikan syarat 24 jam", () => {
    const baru = { ...dasar, terakhir_pesan_masuk: jamLalu(1), terakhir_dihubungi: jamLalu(1) };
    expect(aksiTindakLanjut(baru, sekarang, 3)).toBeNull();
    expect(aksiTindakLanjut(baru, sekarang, 3, true)).toBe("ingatkan");
  });

  it("jam tenang 21.00-07.00 WITA", () => {
    expect(jamTenang(dariLokal(2026, 12, 12, 21))).toBe(true);
    expect(jamTenang(dariLokal(2026, 12, 12, 6, 59))).toBe(true);
    expect(jamTenang(dariLokal(2026, 12, 12, 7))).toBe(false);
    expect(jamTenang(dariLokal(2026, 12, 12, 20, 59))).toBe(false);
  });

  it("menawarkan slot hari ini (bila masih buka) dan besok pagi/siang/sore di dalam jam buka", () => {
    const slot = slotKunjungan(sekarang, { jam_buka_mulai: 8, jam_buka_selesai: 17 });
    expect(slot).toHaveLength(4);
    expect(bagianLokal(slot[0])).toMatchObject({ tanggal: 12, jam: 11 });
    expect(slot.slice(1).map((s) => ({ tgl: bagianLokal(s).tanggal, jam: bagianLokal(s).jam }))).toEqual([
      { tgl: 13, jam: 10 }, { tgl: 13, jam: 13 }, { tgl: 13, jam: 16 },
    ]);
    // Sudah dekat jam tutup (16.30) -> hanya besok pagi/siang/sore.
    const sore = slotKunjungan(dariLokal(2026, 12, 12, 16, 30), { jam_buka_mulai: 8, jam_buka_selesai: 17 });
    expect(sore).toHaveLength(3);
    for (const s of sore) expect(bagianLokal(s).tanggal).toBe(13);

    const sempit = slotKunjungan(sekarang, { jam_buka_mulai: 13, jam_buka_selesai: 16 });
    for (const s of sempit) {
      expect(bagianLokal(s).jam).toBeGreaterThanOrEqual(13);
      expect(bagianLokal(s).jam).toBeLessThan(16);
    }
    expect(slotValid(Math.round(slot[0].getTime() / 60000), sekarang, { jam_buka_mulai: 8, jam_buka_selesai: 17 })).not.toBeNull();
    expect(slotValid(Math.round(dariLokal(2026, 12, 13, 22).getTime() / 60000), sekarang, { jam_buka_mulai: 8, jam_buka_selesai: 17 })).toBeNull();
    expect(slotValid(Math.round(dariLokal(2026, 12, 11, 10).getTime() / 60000), sekarang, { jam_buka_mulai: 8, jam_buka_selesai: 17 })).toBeNull();
  });

  it("mengenali waktu kunjungan bebas yang diketik pembeli dan memeriksa jam buka", () => {
    const jam = { jam_buka_mulai: 8, jam_buka_selesai: 17 };
    const besokSore = bacaWaktuKunjungan("besok jam 3 sore", sekarang, jam);
    expect(besokSore.status).toBe("valid");
    if (besokSore.status === "valid") expect(bagianLokal(besokSore.waktu)).toMatchObject({ tanggal: 13, jam: 15, menit: 0 });

    const hariIni = bacaWaktuKunjungan("hari ini jam 15.00", sekarang, jam);
    expect(hariIni.status).toBe("valid");
    if (hariIni.status === "valid") expect(bagianLokal(hariIni.waktu)).toMatchObject({ tanggal: 12, jam: 15, menit: 0 });

    const lewat = bacaWaktuKunjungan("hari ini jam 09.00", sekarang, jam);
    expect(lewat.status).toBe("sudah_lewat");

    const tutup = bacaWaktuKunjungan("besok jam 8 malam", sekarang, jam);
    expect(tutup.status).toBe("di_luar_jam_buka");

    expect(bacaWaktuKunjungan("Saya mau datang besok", sekarang, jam).status).toBe("tidak_dikenali");
  });

  it("pengingat H-1 hanya untuk jadwal besok yang belum diingatkan", () => {
    const janji = (id: number, waktu: Date, extra: Partial<Appointment> = {}): Appointment =>
      ({ id, showroom_id: 1, lead_id: id, car_id: 1, waktu_kunjungan: waktu.toISOString(), status: "terjadwal", pengingat_terkirim: 0, dibuat_pada: jamLalu(48), ...extra });
    const daftar = [
      janji(1, dariLokal(2026, 12, 13, 10)),
      janji(2, dariLokal(2026, 12, 13, 14), { pengingat_terkirim: 1 }),
      janji(3, dariLokal(2026, 12, 14, 10)),
      janji(4, dariLokal(2026, 12, 13, 11), { status: "batal" }),
    ];
    expect(perluPengingatH1(daftar, sekarang).map((a) => a.id)).toEqual([1]);
  });
});
