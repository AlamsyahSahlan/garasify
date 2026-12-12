import { describe, expect, it } from "vitest";
import { hitungLaporan, saranCadangan, saranValid, teksLaporan } from "@/agents/lia";
import { dariLokal } from "@/lib/waktu";

const w = (tgl: number, jam: number) => dariLokal(2026, 12, tgl, jam).toISOString();

describe("Lia: angka laporan dihitung kode", () => {
  const masukan = {
    tanggal: "2026-12-12",
    pesan: [
      { lead_id: 1, arah: "masuk", waktu: w(12, 9) },
      { lead_id: 1, arah: "keluar", waktu: w(12, 9) },
      { lead_id: 2, arah: "masuk", waktu: w(12, 23) }, // 23.00 WITA masih hari yang sama
      { lead_id: 3, arah: "masuk", waktu: w(11, 10) },
      { lead_id: 4, arah: "masuk", waktu: w(13, 1) }, // besok, tidak dihitung
      { lead_id: 3, arah: "masuk", waktu: w(1, 10) }, // lebih dari 7 hari
    ],
    leads: [
      { id: 1, dibuat_pada: w(12, 9), car_id_diminati: 10, perlu_pemilik: 0, status: "tertarik" },
      { id: 2, dibuat_pada: w(12, 22), car_id_diminati: 10, perlu_pemilik: 1, status: "baru" },
      { id: 3, dibuat_pada: w(1, 10), car_id_diminati: 11, perlu_pemilik: 0, status: "tertarik" },
      { id: 4, dibuat_pada: w(13, 1), car_id_diminati: 12, perlu_pemilik: 0, status: "baru" },
    ],
    janji: [
      { lead_id: 1, waktu_kunjungan: w(13, 10), status: "terjadwal", dibuat_pada: w(12, 9) },
      { lead_id: 3, waktu_kunjungan: w(13, 14), status: "batal", dibuat_pada: w(11, 9) },
      { lead_id: 3, waktu_kunjungan: w(12, 14), status: "terjadwal", dibuat_pada: w(11, 9) },
    ],
    simulasi: [{ lead_id: 2, dibuat_pada: w(12, 22) }, { lead_id: 3, dibuat_pada: w(10, 10) }],
    mobil: [
      { id: 10, nama: "Toyota Avanza 2022", status: "tersedia", dibuat_pada: w(1, 8) },
      { id: 11, nama: "Honda Brio 2020", status: "tersedia", dibuat_pada: w(1, 8) },
      { id: 12, nama: "Honda HR-V 2015", status: "tersedia", dibuat_pada: w(1, 8) },
      { id: 13, nama: "Toyota Fortuner 2017", status: "terjual", dibuat_pada: w(1, 8), terjual_pada: w(12, 15) },
      { id: 14, nama: "Suzuki Ertiga 2019", status: "tersedia", dibuat_pada: w(11, 8) },
    ],
  };

  it("menghitung semua angka", () => {
    const d = hitungLaporan(masukan);
    expect(d.chat_masuk).toBe(2);
    expect(d.lead_baru).toBe(2);
    expect(d.lead_serius).toBe(2); // lead 1 (jadwal hari ini) dan lead 2 (simulasi hari ini)
    expect(d.kunjungan_besok).toBe(1);
    expect(d.terjual).toBe(1);
    expect(d.menunggu_pemilik).toBe(1);
    expect(d.paling_diminati).toEqual({ car_id: 10, nama: "Toyota Avanza 2022", jumlah: 2 });
    // HR-V tidak ditanyakan 7 hari; Ertiga baru ditambahkan sehingga belum dihitung.
    expect(d.tidak_ditanyakan.map((t) => t.car_id)).toEqual([12]);
  });

  it("saran cadangan 3 butir konkret dan teks laporan memuat angka", () => {
    const d = hitungLaporan(masukan);
    const saran = saranCadangan(d);
    expect(saran).toHaveLength(3);
    expect(saran.join(" ")).toContain("Honda HR-V 2015");
    const teks = teksLaporan("Jaya Mobil", d, saran);
    expect(teks).toContain("Chat masuk: 2");
    expect(teks).toContain("Kunjungan besok: 1");
    expect(teks).toContain("Sabtu, 12 Desember 2026");
  });

  it("saran Copilot ditolak bila berisi emoji atau bahasa gaul", () => {
    expect(saranValid(["Promosikan Avanza di Facebook gan, pasti laku.", "Balas chat yg masuk segera ya."])).toBeNull();
    expect(saranValid(["Unggah ulang foto Honda HR-V 2015 dengan pencahayaan yang lebih baik.", "Hubungi Budi untuk mengonfirmasi kunjungan besok."])).toHaveLength(2);
  });
});
