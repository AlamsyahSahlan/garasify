import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  teks: vi.fn<(instruksi: string, input: unknown) => Promise<string>>(),
  json: vi.fn<(instruksi: string, input: unknown, schema: unknown) => Promise<unknown>>(),
}));

vi.mock("@/server/copilot", () => ({ copilotTeks: palsu.teks, copilotJson: palsu.json }));
vi.mock("@/server/kolase", async (asli) => ({ ...(await asli<typeof import("@/server/kolase")>()), kolaseMobil: vi.fn(async () => "media/daftar/uji.jpg") }));

import { balasPesan, jalankanAksi, kodeLead } from "@/agents/percakapan";
import { jalankanLia, jalankanSinta } from "@/agents/tugas";
import { DISCLAIMER_FAJAR } from "@/agents/fajar";
import { lolosGayaFormal } from "@/agents/gaya";
import type { AgentActivity, Lead, Message, Tombol } from "@/lib/types";
import { bukaDb, sekarangIso, setDb, type Db } from "@/server/db";
import { isiDataContoh } from "@/server/seed";
import { simpanPesanMasuk } from "@/server/repo";

let db: Db;
let sid: number;
let carId: number;
let leadId: number;

function pesanKeluar(): Message[] {
  return db.prepare("SELECT * FROM messages WHERE lead_id = ? AND arah = 'keluar' ORDER BY id").all(leadId) as Message[];
}
const terakhir = () => pesanKeluar().at(-1)!;
const tombol = (m: Message) => (m.tombol_json ? (JSON.parse(m.tombol_json) as Tombol[]) : []);
const lead = () => db.prepare("SELECT * FROM leads WHERE id = ?").get(leadId) as Lead;

beforeEach(async () => {
  db = bukaDb(":memory:");
  setDb(db);
  sid = await isiDataContoh(db, { tanpaVideo: true });
  carId = (db.prepare("SELECT id FROM cars WHERE model = 'Xpander Cross'").get() as { id: number }).id;
  db.prepare("INSERT INTO ad_assets(car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, 'video_tegak', 'media/iklan/9/1-tegak.mp4', 'disetujui', ?)").run(carId, sekarangIso());
  leadId = Number(db.prepare("INSERT INTO leads(showroom_id, nama, telegram_chat_id, car_id_diminati, sumber, status, dibuat_pada) VALUES (?, 'Budi', '999', ?, 'telegram', 'baru', ?)").run(sid, carId, sekarangIso()).lastInsertRowid);
  palsu.teks.mockReset().mockRejectedValue(new Error("Copilot mati"));
  palsu.json.mockReset().mockRejectedValue(new Error("Copilot mati"));
});
afterEach(() => { setDb(undefined); db.close(); });

const TOMBOL_MOBIL_LENGKAP = ["Simulasi kredit", "Jadwalkan kunjungan", "Foto/video dalam & mesin", "Alamat & telepon showroom", "Lihat mobil lain"];

describe("Alur percakapan Telegram (Copilot mati, mode cadangan)", () => {
  it("pertanyaan lokasi dibalas alamat, tautan Google Maps, dan pin lokasi (tanpa Copilot)", async () => {
    palsu.teks.mockReset().mockResolvedValue("Showroom kami ada di dekat pusat kota.");
    simpanPesanMasuk(leadId, "Lokasi", db);
    await balasPesan(leadId, db);
    const jawab = terakhir();
    expect(jawab.pengirim).toBe("dimas");
    expect(jawab.isi).toContain("Jalan Perintis Kemerdekaan, Makassar");
    expect(jawab.isi).toContain("Peta lokasi: https://www.google.com/maps?q=-5.1352,119.4883");
    expect(jawab.lampiran_path).toBe("lokasi:-5.1352,119.4883");
    expect(palsu.teks).not.toHaveBeenCalled();
  });
  it("setelah video terkirim, balasan berikutnya menampilkan 5 tombol cepat tanpa Lihat video", async () => {
    simpanPesanMasuk(leadId, "Apakah mobil ini masih tersedia?", db);
    await balasPesan(leadId, db);
    simpanPesanMasuk(leadId, "Berapa kilometernya?", db);
    await balasPesan(leadId, db);
    expect(terakhir().lampiran_path).toBeNull();
    expect(tombol(terakhir()).map((t) => t.teks)).toEqual(TOMBOL_MOBIL_LENGKAP);
  });

  it("Dimas → Fajar (DP 15%–30% & angka bebas) → Sinta → jadwal → Lia", async () => {
    simpanPesanMasuk(leadId, "Apakah mobil ini masih tersedia?", db);
    await balasPesan(leadId, db);
    const jawab = terakhir();
    expect(jawab.pengirim).toBe("dimas");
    expect(jawab.isi).toMatch(/Mitsubishi Xpander Cross 2022 masih tersedia dengan harga Rp 268\.000\.000/);
    expect(lolosGayaFormal(jawab.isi)).toBe(true);
    expect(jawab.lampiran_path).toBe("media/iklan/9/1-tegak.mp4");
    expect(jawab.status_kirim).toBe("antre");
    expect(tombol(jawab).map((t) => t.teks)).toEqual(TOMBOL_MOBIL_LENGKAP);
    expect(lead().status).toBe("tertarik");
    const aktivitas = db.prepare("SELECT * FROM agent_activity WHERE agen = 'dimas' ORDER BY id DESC LIMIT 1").get() as AgentActivity;
    expect(aktivitas.mode).toBe("cadangan");

    await jalankanAksi(leadId, `k:${carId}`, db);
    expect(terakhir().pengirim).toBe("fajar");
    expect(tombol(terakhir()).map((t) => t.data)).toEqual([`dp:${carId}:15`, `dp:${carId}:20`, `dp:${carId}:25`, `dp:${carId}:30`, "ml"]);

    await jalankanAksi(leadId, `dp:${carId}:15`, db);
    const simulasi = terakhir();
    expect(simulasi.isi).not.toContain("```");
    expect(simulasi.isi).toContain("Uang muka (15%):");
    expect(simulasi.isi).toContain("\n• 5 tahun (60 kali): Rp ");
    expect(simulasi.isi.endsWith(DISCLAIMER_FAJAR)).toBe(true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM credit_simulations WHERE lead_id = ?").get(leadId)).toEqual({ n: 5 });

    // Membalas angka bebas setelah Fajar aktif juga langsung dihitung.
    await jalankanAksi(leadId, `k:${carId}`, db);
    simpanPesanMasuk(leadId, "50 juta", db);
    await balasPesan(leadId, db);
    expect(terakhir().pengirim).toBe("fajar");
    expect(terakhir().isi).toContain("Rp 50.000.000");

    const hasilSinta = jalankanSinta(sid, { paksa: true }, db);
    expect(hasilSinta.pengingat).toBeGreaterThanOrEqual(1);
    const pengingat = terakhir();
    expect(pengingat.pengirim).toBe("sinta");
    expect(pengingat.lampiran_path).toBe("media/iklan/9/1-tegak.mp4");
    const slot = tombol(pengingat);
    expect(slot.length).toBeGreaterThanOrEqual(5); // 3-4 slot + Pilih waktu lain + Lihat mobil lain
    expect(slot.map((t) => t.teks).slice(-2)).toEqual(["Pilih waktu lain", "Lihat mobil lain"]);

    await jalankanAksi(leadId, slot[0].data, db);
    expect(lead().status).toBe("dijadwalkan");
    expect(db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE lead_id = ? AND status = 'terjadwal'").get(leadId)).toEqual({ n: 1 });
    expect(terakhir().isi).toMatch(/^Terima kasih, Bapak\/Ibu\. Jadwal kunjungan sudah kami catat\.\n\nMobil: /);
    const appt = db.prepare("SELECT id FROM appointments WHERE lead_id = ? AND status = 'terjadwal'").get(leadId) as { id: number };
    expect(tombol(terakhir())).toEqual([
      { teks: "Ubah jadwal", data: `uj:${appt.id}` }, { teks: "Batalkan jadwal", data: `bj:${appt.id}` }, { teks: "Lihat mobil lain", data: "ml" },
    ]);

    const laporan = await jalankanLia(sid, {}, db);
    expect(laporan.mode).toBe("cadangan");
    expect(laporan.data.chat_masuk).toBeGreaterThanOrEqual(1);
    expect(laporan.data.lead_serius).toBeGreaterThanOrEqual(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM daily_reports WHERE id = ?").get(laporan.laporanId)).toEqual({ n: 1 });
  });

  it("tombol cepat Foto/video dalam & mesin dan Alamat showroom bekerja langsung", async () => {
    const voxy = (db.prepare("SELECT id FROM cars WHERE model = 'Voxy'").get() as { id: number }).id;
    await jalankanAksi(leadId, `bg:${voxy}`, db);
    expect(pesanKeluar().map((m) => m.lampiran_path)).toEqual(["/demo/videos/voxy-interior.mp4", "/demo/videos/voxy-dasbor.mp4", "/demo/videos/voxy-lampu.mp4"]);

    await jalankanAksi(leadId, "lok", db);
    expect(terakhir().isi).toContain("Jalan Perintis Kemerdekaan, Makassar");
    expect(terakhir().lampiran_path).toBe("lokasi:-5.1352,119.4883");
  });

  it("jadwal fleksibel: pembeli mengetik waktu sendiri langsung dikonfirmasi jika dalam jam buka", async () => {
    simpanPesanMasuk(leadId, "Saya mau datang besok jam 3 sore", db);
    await balasPesan(leadId, db);
    expect(lead().status).toBe("dijadwalkan");
    expect(terakhir().pengirim).toBe("sinta");
    expect(terakhir().isi).toContain("Jadwal kunjungan sudah kami catat");
    expect(terakhir().isi).toContain("15.00");
    expect(db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE lead_id = ? AND status = 'terjadwal'").get(leadId)).toEqual({ n: 1 });

    // Waktu di luar jam buka ditolak sopan dengan tawaran jadwal lain.
    simpanPesanMasuk(leadId, "Bisa datang besok jam 9 malam?", db);
    await balasPesan(leadId, db);
    expect(terakhir().pengirim).toBe("sinta");
    expect(terakhir().isi).toContain("di luar jam buka");
    expect(tombol(terakhir()).some((t) => t.data.startsWith("s:"))).toBe(true);
  });

  it("rekomendasi & perbandingan dari seluruh stok menyertakan tombol mobil yang cocok", async () => {
    db.prepare("UPDATE leads SET car_id_diminati = NULL WHERE id = ?").run(leadId);
    simpanPesanMasuk(leadId, "Ada mobil otomatis di bawah 200 juta?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Honda Brio 2020");
    expect(tombol(terakhir()).some((t) => t.teks.includes("Honda Brio 2020"))).toBe(true);
    expect(tombol(terakhir()).at(-1)?.data).toBe("ml");

    simpanPesanMasuk(leadId, "Beda Avanza dan Xpander di sini apa?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Toyota Avanza 2022");
    expect(terakhir().isi).toContain("Mitsubishi Xpander Cross 2022");
    expect(tombol(terakhir()).filter((t) => t.data.startsWith("m:")).length).toBeGreaterThanOrEqual(2);
  });

  it("menolak potongan harga tanpa memanggil Copilot, lalu menandai perlu pemilik dan memberi tahu pemilik", async () => {
    simpanPesanMasuk(leadId, "Bisa nego harganya?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/masih tersedia dengan harga/);
    expect(terakhir().isi).toMatch(/tidak dapat memberikan potongan harga/);
    expect(tombol(terakhir()).map((t) => t.teks)).toEqual(["Jadwalkan kunjungan", "Lihat mobil lain"]);
    expect(palsu.teks).not.toHaveBeenCalled();
    expect(lead().perlu_pemilik).toBe(1);
    const job = db.prepare("SELECT payload_json FROM jobs WHERE jenis = 'kirim_pemilik'").get() as { payload_json: string };
    expect(JSON.parse(job.payload_json).teks).toMatch(/menawar harga Mitsubishi Xpander/);
  });

  it("pertanyaan di luar data → perlu pemilik, pesan menenangkan dengan jam operasional, dan pemberitahuan pemilik diantre", async () => {
    simpanPesanMasuk(leadId, "Apakah mobil ini pernah kena banjir?", db);
    await balasPesan(leadId, db);
    expect(lead().perlu_pemilik).toBe(1);
    expect(terakhir().isi).toMatch(/^Baik, Bapak\/Ibu\. Pertanyaan ini sudah kami teruskan kepada pemilik showroom, dan beliau sudah menerima pemberitahuan\./);
    expect(terakhir().isi).toContain("jam operasional showroom (08.00–17.00 WITA)");
    expect(tombol(terakhir()).map((t) => t.teks)).toEqual(expect.arrayContaining(["Lihat mobil lain", "Alamat & telepon showroom"]));
    expect(db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE jenis = 'kirim_pemilik'").get()).toEqual({ n: 1 });
  });

  it("membatasi 20 pesan per 10 menit dan membalas sekali dengan sopan", async () => {
    for (let i = 0; i < 21; i++) simpanPesanMasuk(leadId, `halo ${i}`, db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/terlalu banyak/);
    simpanPesanMasuk(leadId, "halo lagi", db);
    const jumlah = pesanKeluar().length;
    await balasPesan(leadId, db);
    expect(pesanKeluar()).toHaveLength(jumlah);
  });

  it("tidak membalas otomatis saat diambil alih pemilik", async () => {
    db.prepare("UPDATE leads SET agen_aktif = 'pemilik' WHERE id = ?").run(leadId);
    simpanPesanMasuk(leadId, "Masih ada?", db);
    await balasPesan(leadId, db);
    expect(pesanKeluar()).toHaveLength(0);
  });

  it("minta foto/video bagian dalam: mengirim klip interior dan dasbor asli, maksimal 3", async () => {
    const voxy = (db.prepare("SELECT id FROM cars WHERE model = 'Voxy'").get() as { id: number }).id;
    db.prepare("UPDATE leads SET car_id_diminati = ? WHERE id = ?").run(voxy, leadId);
    simpanPesanMasuk(leadId, "Kirim video dalamnya dan foto dalamnya", db);
    await balasPesan(leadId, db);
    const keluar = pesanKeluar();
    expect(keluar.map((m) => m.lampiran_path)).toEqual(["/demo/videos/voxy-interior.mp4", "/demo/videos/voxy-dasbor.mp4"]);
    expect(keluar[0].isi).toMatch(/^Baik, Bapak\/Ibu\. Berikut video bagian dalam \(interior\) Toyota Voxy 2019\./);
    expect(tombol(keluar[1]).map((t) => t.teks)).toContain("Jadwalkan kunjungan");
    expect(db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE jenis = 'kirim_pemilik'").get()).toEqual({ n: 0 });
  });

  it("bagian yang belum ada: menjawab jujur dan meminta pemilik mengirim dari Telegram", async () => {
    simpanPesanMasuk(leadId, "Boleh minta foto interiornya?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/^Mohon maaf, Bapak\/Ibu, foto bagian dalam \(interior\) Mitsubishi Xpander Cross 2022 belum tersedia\./);
    expect(lead().perlu_pemilik).toBe(1);
    const job = db.prepare("SELECT payload_json FROM jobs WHERE jenis = 'kirim_pemilik'").get() as { payload_json: string };
    const kode = kodeLead(lead());
    expect(kode).toMatch(new RegExp(`^${leadId}\\.[0-9a-z]+$`));
    expect(JSON.parse(job.payload_json).tombol.map((t: Tombol) => t.data)).toEqual([`km:${kode}:${carId}:interior`, `pb:${kode}`]);
  });

  it("pertanyaan ganda: tawar harga + kredit DP 40 juta dijawab Dimas lalu Fajar langsung menghitung cicilan", async () => {
    simpanPesanMasuk(leadId, "Avanza 2022 masih ada? Bisa kurang nggak, terus kalau kredit DP 40 juta cicilannya berapa?", db);
    await balasPesan(leadId, db);
    const [nego, simulasi] = pesanKeluar();
    expect(nego.pengirim).toBe("dimas");
    expect(nego.isi).toMatch(/^Toyota Avanza 2022 masih tersedia dengan harga Rp 228\.000\.000\./);
    expect(nego.isi).toMatch(/tidak dapat memberikan potongan harga/);
    expect(simulasi.pengirim).toBe("fajar");
    expect(simulasi.isi).toContain("Uang muka (18%): Rp 40.000.000");
    expect(lead().perlu_pemilik).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM credit_simulations WHERE lead_id = ?").get(leadId)).toEqual({ n: 5 });
    const job = db.prepare("SELECT payload_json FROM jobs WHERE jenis = 'kirim_pemilik'").get() as { payload_json: string };
    expect(JSON.parse(job.payload_json).teks).toMatch(/menawar harga Toyota Avanza 2022/);
  });

  it("syarat kredit dijawab syarat umum tanpa tombol uang muka; Tanyakan ke pemilik dan pertanyaan BI checking diteruskan", async () => {
    simpanPesanMasuk(leadId, "Syarat kredit apa saja?", db);
    await balasPesan(leadId, db);
    expect(terakhir().pengirim).toBe("fajar");
    expect(terakhir().isi).toContain("KTP");
    expect(terakhir().isi).toContain("Kartu Keluarga");
    expect(tombol(terakhir()).some((t) => t.data.startsWith("dp:"))).toBe(false);
    expect(tombol(terakhir()).map((t) => t.data)).toEqual([`k:${carId}`, "tp", "ml"]);
    expect(lead().perlu_pemilik).toBe(0);

    simpanPesanMasuk(leadId, "Tanyakan ke pemilik", db);
    await jalankanAksi(leadId, "tp", db);
    expect(lead().perlu_pemilik).toBe(1);
    const job = db.prepare("SELECT payload_json FROM jobs WHERE jenis = 'kirim_pemilik' ORDER BY id DESC").get() as { payload_json: string };
    expect(JSON.parse(job.payload_json).teks).toContain("Pertanyaan: Syarat kredit apa saja?");

    db.prepare("UPDATE leads SET perlu_pemilik = 0 WHERE id = ?").run(leadId);
    simpanPesanMasuk(leadId, "Bisa kredit tanpa BI checking?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Pertanyaan khusus Bapak/Ibu sudah kami teruskan kepada pemilik showroom");
    expect(lead().perlu_pemilik).toBe(1);
  });

  it("\"lihat dalamnya dong\" mengirim foto/video interior, bukan menawarkan jadwal", async () => {
    const voxy = (db.prepare("SELECT id FROM cars WHERE model = 'Voxy'").get() as { id: number }).id;
    db.prepare("UPDATE leads SET car_id_diminati = ? WHERE id = ?").run(voxy, leadId);
    simpanPesanMasuk(leadId, "lihat dalamnya dong", db);
    await balasPesan(leadId, db);
    expect(pesanKeluar()[0].pengirim).toBe("dimas");
    expect(pesanKeluar()[0].lampiran_path).toBe("/demo/videos/voxy-interior.mp4");
    expect(pesanKeluar().some((m) => m.pengirim === "sinta")).toBe(false);
  });

  it("tukar tambah: Dimas menanyakan data mobil lama, lalu data balasan pembeli diteruskan ke pemilik", async () => {
    simpanPesanMasuk(leadId, "Bisa tukar tambah dengan mobil saya?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/^Baik, Bapak\/Ibu\. Tukar tambah dapat dibicarakan langsung dengan pemilik showroom/);
    expect(lead().perlu_pemilik).toBe(1);
    expect(lead().catatan).toContain("Ingin tukar tambah.");

    simpanPesanMasuk(leadId, "Honda Jazz 2015 matic, mulus, pajak hidup", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/^Terima kasih, Bapak\/Ibu\. Data mobil lama Bapak\/Ibu sudah kami teruskan kepada pemilik showroom untuk ditaksir\./);
    const job = db.prepare("SELECT payload_json FROM jobs WHERE jenis = 'kirim_pemilik' ORDER BY id DESC").get() as { payload_json: string };
    expect(JSON.parse(job.payload_json).teks).toContain("(data mobil lama untuk tukar tambah) Honda Jazz 2015 matic");
  });

  it("sapaan dibalas langsung tanpa Copilot dengan tombol cepat daftar mobil dan alamat", async () => {
    db.prepare("UPDATE leads SET car_id_diminati = NULL WHERE id = ?").run(leadId);
    simpanPesanMasuk(leadId, "Halo kak", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/Terima kasih telah menghubungi Jaya Mobil\. Saya Dimas/);
    expect(tombol(terakhir())).toEqual([{ teks: "Lihat daftar mobil", data: "ml" }, { teks: "Alamat & telepon showroom", data: "lok" }]);
    expect(palsu.teks).not.toHaveBeenCalled();

    await jalankanAksi(leadId, "lok", db);
    expect(terakhir().isi).toContain("Telepon: 0411-000-000");
  });

  it("jadwal: ubah lewat tombol lalu ketik waktu baru (jadwal lama diganti), lalu batalkan; jam di luar buka ditawari jam terdekat", async () => {
    simpanPesanMasuk(leadId, "Bisa datang besok jam 9 malam?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Jam terdekat yang tersedia adalah");
    expect(tombol(terakhir())[0].teks).toMatch(/16\.00$/);

    simpanPesanMasuk(leadId, "Saya mau datang besok jam 3 sore", db);
    await balasPesan(leadId, db);
    const pertama = db.prepare("SELECT id FROM appointments WHERE lead_id = ? AND status = 'terjadwal'").get(leadId) as { id: number };

    await jalankanAksi(leadId, `uj:${pertama.id}`, db);
    expect(terakhir().isi).toMatch(/^Baik, Bapak\/Ibu\. Jadwal saat ini: /);
    expect(tombol(terakhir()).some((t) => t.data.startsWith("s:"))).toBe(true);

    simpanPesanMasuk(leadId, "lusa jam 10", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/^Terima kasih, Bapak\/Ibu\. Jadwal kunjungan sudah kami ubah \(sebelumnya /);
    const aktif = db.prepare("SELECT id FROM appointments WHERE lead_id = ? AND status = 'terjadwal'").all(leadId) as { id: number }[];
    expect(aktif).toHaveLength(1);
    expect(aktif[0].id).not.toBe(pertama.id);
    expect(db.prepare("SELECT status FROM appointments WHERE id = ?").get(pertama.id)).toEqual({ status: "batal" });

    await jalankanAksi(leadId, `bj:${aktif[0].id}`, db);
    expect(terakhir().isi).toMatch(/sudah kami batalkan/);
    expect(db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE lead_id = ? AND status = 'terjadwal'").get(leadId)).toEqual({ n: 0 });
    expect(lead().status).toBe("tertarik");
    const job = db.prepare("SELECT payload_json FROM jobs WHERE jenis = 'kirim_pemilik' ORDER BY id DESC").get() as { payload_json: string };
    expect(JSON.parse(job.payload_json).teks).toMatch(/^Jadwal kunjungan dibatalkan pembeli: Budi/);
  });

  it("dua unit model sama: tanpa pembeda pembeli diminta memilih unit; dengan tahun atau transmisi langsung ke unitnya", async () => {
    db.prepare(`INSERT INTO cars(showroom_id, merek, model, tahun, transmisi, bahan_bakar, warna, jarak_tempuh_km, harga, status, dibuat_pada)
      VALUES (?, 'Toyota', 'Avanza', 2020, 'manual', 'Bensin', 'Putih', 52000, 165000000, 'tersedia', ?)`).run(sid, sekarangIso());
    simpanPesanMasuk(leadId, "Avanza masih ada?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Kami memiliki 2 unit Toyota Avanza");
    expect(tombol(terakhir()).filter((t) => t.data.startsWith("m:")).map((t) => t.teks).sort()).toEqual([
      "Toyota Avanza 2020 · Rp 165.000.000", "Toyota Avanza 2022 · Rp 228.000.000",
    ]);

    // Menawar + kredit sambil menyebut model dengan 2 unit: tetap jujur soal potongan, sebutkan unitnya, dan minta pilih.
    simpanPesanMasuk(leadId, "Avanza masih ada? Bisa kurang nggak, terus kalau kredit DP 40 juta cicilannya berapa?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toMatch(/^Kami memiliki 2 unit Toyota Avanza:/);
    expect(terakhir().isi).toContain("tidak dapat memberikan potongan harga");
    expect(terakhir().isi).toContain("simulasi kredit dengan uang muka yang Bapak/Ibu inginkan dapat langsung kami hitung");
    expect(tombol(terakhir()).filter((t) => t.data.startsWith("m:"))).toHaveLength(2);
    expect(lead().perlu_pemilik).toBe(1);

    simpanPesanMasuk(leadId, "Avanza 2020 masih ada?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Toyota Avanza 2020 masih tersedia dengan harga Rp 165.000.000");

    simpanPesanMasuk(leadId, "Kalau Avanza yang matic harganya?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Toyota Avanza 2022 masih tersedia dengan harga Rp 228.000.000");
  });
});

describe("Dimas dengan Copilot (dipalsukan)", () => {
  it("memakai jawaban Copilot yang lolos pemeriksaan, emoji dibuang", async () => {
    palsu.teks.mockResolvedValue("Selamat malam, Bapak. 🚗 Mobil tersebut masih tersedia dengan harga Rp 268.000.000.");
    simpanPesanMasuk(leadId, "Masih tersedia?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toBe("Selamat malam, Bapak. Mobil tersebut masih tersedia dengan harga Rp 268.000.000.");
    const a = db.prepare("SELECT * FROM agent_activity WHERE agen = 'dimas' ORDER BY id DESC LIMIT 1").get() as AgentActivity;
    expect(a.mode).toBe("copilot");
  });

  it("jawaban Copilot dengan harga karangan diganti templat cadangan", async () => {
    palsu.teks.mockResolvedValue("Selamat malam, Bapak. Harganya Rp 250.000.000 saja.");
    simpanPesanMasuk(leadId, "Harganya berapa?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Rp 268.000.000");
  });

  it("Copilot merekomendasikan beberapa mobil dari seluruh stok tanpa 1 mobil terpilih sebelumnya", async () => {
    db.prepare("UPDATE leads SET car_id_diminati = NULL WHERE id = ?").run(leadId);
    palsu.teks.mockResolvedValue("Selamat malam, Bapak/Ibu. Untuk mobil keluarga 7 kursi, tersedia Toyota Avanza 2022 seharga Rp 228.000.000 dan Mitsubishi Xpander Cross 2022 seharga Rp 268.000.000.");
    simpanPesanMasuk(leadId, "Ada mobil keluarga 7 kursi?", db);
    await balasPesan(leadId, db);
    expect(terakhir().isi).toContain("Rp 228.000.000");
    expect(terakhir().isi).toContain("Rp 268.000.000");
    expect(tombol(terakhir()).filter((t) => t.data.startsWith("m:")).length).toBe(2);
    const a = db.prepare("SELECT * FROM agent_activity WHERE agen = 'dimas' ORDER BY id DESC LIMIT 1").get() as AgentActivity;
    expect(a.mode).toBe("copilot");
  });

  it("Copilot menjawab PERLU_PEMILIK", async () => {
    palsu.teks.mockResolvedValue("PERLU_PEMILIK");
    simpanPesanMasuk(leadId, "Apakah servisnya selalu di bengkel resmi?", db);
    await balasPesan(leadId, db);
    expect(lead().perlu_pemilik).toBe(1);
  });

  it("Lia memakai saran Copilot bila valid", async () => {
    palsu.json.mockResolvedValue({ saran: ["Unggah video baru Honda HR-V 2015 karena belum ditanyakan selama 7 hari.", "Konfirmasi kunjungan besok melalui telepon pada pagi hari."] });
    const hasil = await jalankanLia(sid, {}, db);
    expect(hasil.mode).toBe("copilot");
    expect(hasil.saran).toHaveLength(2);
  });
});
