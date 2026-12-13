import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/copilot", () => ({
  copilotTeks: vi.fn(async () => { throw new Error("Copilot dipalsukan: tidak tersedia"); }),
  copilotJson: vi.fn(async () => { throw new Error("Copilot dipalsukan: tidak tersedia"); }),
}));
vi.mock("@/server/kolase", async (asli) => ({ ...(await asli<typeof import("@/server/kolase")>()), kolaseMobil: vi.fn(async () => "media/daftar/uji.jpg") }));

import { saringUpdate, type UpdateRingkas } from "@/lib/telegram-aturan";
import { formatTanggalJam } from "@/lib/waktu";
import type { Appointment, Car, Lead, Message, Tombol } from "@/lib/types";
import { catatanPeminatLain, perbaruiStatusMobil } from "@/agents/antrean";
import { balasPesan, jalankanAksi, labelAksi, POLA_AKSI } from "@/agents/percakapan";
import { jalankanSinta } from "@/agents/tugas";
import { daftarAkun } from "@/server/auth";
import { copilotTeks } from "@/server/copilot";
import { bukaDb, setDb, type Db } from "@/server/db";
import { tambahJadwalManual } from "@/server/jadwal";
import { ambilMobil, ambilShowroom, jadwalPeminatLain, mobilPengganti } from "@/server/repo";
import { isiDataContoh } from "@/server/seed";
import { prosesMasukan } from "@/server/telegram-masuk";

const HARI = 86_400_000;
let db: Db;
let sid: number;
let zona: string;
const kirim = async () => undefined;

const pesan = (teks: string, chatId = 777): UpdateRingkas => ({
  message: { message_id: 1, chat: { id: chatId, type: "private" }, from: { id: chatId, is_bot: false, first_name: "Budi", last_name: "Santoso" }, text: teks },
});

/** Waktu bulat (per jam) beberapa hari ke depan. */
const nanti = (hari: number, jam = 0) => new Date(Math.ceil((Date.now() + hari * HARI) / 3_600_000) * 3_600_000 + jam * 3_600_000);

function mobil(model: string): Car {
  return db.prepare("SELECT * FROM cars WHERE showroom_id = ? AND model = ?").get(sid, model) as Car;
}

function buatLead(nama: string, opsi: { chat?: string; username?: string; telepon?: string; sumber?: Lead["sumber"]; showroom?: number } = {}): Lead {
  const id = Number(db.prepare(`INSERT INTO leads(showroom_id, nama, telegram_chat_id, telegram_username, nomor_telepon, sumber, status, agen_aktif, dibuat_pada)
    VALUES (?, ?, ?, ?, ?, ?, 'tertarik', 'dimas', ?)`)
    .run(opsi.showroom ?? sid, nama, opsi.chat ?? null, opsi.username ?? null, opsi.telepon ?? null, opsi.sumber ?? "telegram", new Date().toISOString()).lastInsertRowid);
  return db.prepare("SELECT * FROM leads WHERE id = ?").get(id) as Lead;
}

function jadwalkan(lead: Lead, carId: number, waktu: Date): number {
  db.prepare("UPDATE leads SET status = 'dijadwalkan', car_id_diminati = ? WHERE id = ?").run(carId, lead.id);
  return Number(db.prepare("INSERT INTO appointments(showroom_id, lead_id, car_id, waktu_kunjungan, status, pengingat_terkirim, dibuat_pada) VALUES (?, ?, ?, ?, 'terjadwal', 0, ?)")
    .run(lead.showroom_id, lead.id, carId, waktu.toISOString(), new Date().toISOString()).lastInsertRowid);
}

const keluar = (leadId: number) => db.prepare("SELECT * FROM messages WHERE lead_id = ? AND arah = 'keluar' ORDER BY id").all(leadId) as Message[];
const terakhir = (leadId: number) => keluar(leadId).at(-1)!;
const tombol = (m: Message) => JSON.parse(m.tombol_json ?? "[]") as Tombol[];
const statusJadwal = (id: number) => (db.prepare("SELECT status FROM appointments WHERE id = ?").get(id) as Appointment).status;
const leadBot = () => db.prepare("SELECT * FROM leads WHERE telegram_chat_id = '777'").get() as Lead;

beforeEach(async () => {
  db = bukaDb(":memory:");
  setDb(db);
  sid = await isiDataContoh(db, { tanpaVideo: true });
  zona = ambilShowroom(sid, db).zona_waktu;
  db.exec("DELETE FROM appointments");
  vi.mocked(copilotTeks).mockClear();
});
afterEach(() => { setDb(undefined); db.close(); });

describe("Antrean peminat: jadwal calon pembeli lain", () => {
  it("detail mobil dan jawaban Dimas menyebut hari & jam kunjungan peminat lain tanpa nama/telepon, dan tidak menghitung jadwal sendiri", async () => {
    const brio = mobil("Brio");
    const rina = buatLead("Rina Lestari", { chat: "801", username: "rina_l", telepon: "0812-1111-2222" });
    const waktuRina = nanti(3);
    jadwalkan(rina, brio.id, waktuRina);
    const kapan = formatTanggalJam(waktuRina, zona);
    const catatan = `Catatan: unit ini masih tersedia, tetapi sudah ada calon pembeli lain yang dijadwalkan melihat unitnya pada ${kapan}.`;
    const bocor = /Rina|rina_l|0812-1111-2222/;

    await prosesMasukan(sid, saringUpdate(pesan(`/start mobil_${brio.id}`))!, db, kirim);
    const budi = leadBot();
    expect(terakhir(budi.id).isi).toContain(catatan);
    expect(terakhir(budi.id).isi).toContain("prioritas diberikan kepada pembeli yang lebih dulu memberikan tanda jadi");
    expect(terakhir(budi.id).isi).not.toMatch(bocor);

    await jalankanAksi(budi.id, `m:${brio.id}`, db);
    expect(terakhir(budi.id).isi).toContain(catatan);
    expect(terakhir(budi.id).isi).not.toMatch(bocor);

    await prosesMasukan(sid, saringUpdate(pesan("Brio masih ada?"))!, db, kirim);
    await balasPesan(budi.id, db);
    expect(terakhir(budi.id).pengirim).toBe("dimas");
    expect(terakhir(budi.id).isi).toContain(catatan);
    expect(terakhir(budi.id).isi).not.toMatch(bocor);
    // Copilot hanya menerima jumlah dan waktu kunjungan peminat lain, tanpa identitasnya.
    const input = JSON.stringify(vi.mocked(copilotTeks).mock.calls.at(-1)?.[1]);
    expect(input).toContain(`"jumlah_calon_pembeli_lain":1`);
    expect(input).toContain(kapan);
    expect(input).not.toMatch(bocor);

    // Jadwal milik pembeli yang sedang chat tidak dihitung sebagai peminat lain.
    const jadwalBudi = nanti(1);
    jadwalkan(budi, brio.id, jadwalBudi);
    expect(jadwalPeminatLain(sid, brio.id, budi.id, new Date(), db)).toEqual([waktuRina.toISOString()]);
    db.prepare("UPDATE appointments SET status = 'batal' WHERE lead_id = ?").run(rina.id);
    expect(catatanPeminatLain(brio, budi.id, zona, db)).toBeNull();
    await jalankanAksi(budi.id, `m:${brio.id}`, db);
    expect(terakhir(budi.id).isi).not.toContain("Catatan:");
  });

  it("beberapa peminat lain: jumlah dan waktu terdekat; jadwal lewat, batal, mobil lain, dan showroom lain diabaikan", () => {
    const brio = mobil("Brio");
    const [a, b, c] = ["A", "B", "C"].map((n) => buatLead(`Pembeli ${n}`));
    jadwalkan(a, brio.id, nanti(4));
    jadwalkan(b, brio.id, nanti(2));
    jadwalkan(c, brio.id, new Date(Date.now() - HARI));
    jadwalkan(c, mobil("Avanza").id, nanti(1));
    const lain = daftarAkun({ nama: "Pemilik", email: "lain@contoh.id", sandi: "rahasia1", showroom: { nama: "Maju Motor", nomor_telepon: "0812", alamat: "Jalan Merdeka 1", kota: "Bandung", zona_waktu: "Asia/Jakarta" } }, db);
    if (!lain.ok) throw new Error(lain.pesan);
    db.prepare("INSERT INTO appointments(showroom_id, lead_id, car_id, waktu_kunjungan, status, dibuat_pada) VALUES (?, ?, ?, ?, 'terjadwal', ?)")
      .run(lain.showroomId, buatLead("Asing", { showroom: lain.showroomId }).id, brio.id, nanti(1).toISOString(), new Date().toISOString());
    expect(catatanPeminatLain(brio, null, zona, db)).toBe(
      `Catatan: unit ini masih tersedia, tetapi sudah ada 2 calon pembeli lain yang dijadwalkan melihat unitnya, paling dekat pada ${formatTanggalJam(nanti(2), zona)}. ` +
      "Unit tetap dapat Bapak/Ibu lihat, dan prioritas diberikan kepada pembeli yang lebih dulu memberikan tanda jadi.",
    );
  });
});

describe("Antrean peminat: mobil berubah menjadi dipesan atau terjual", () => {
  it("jadwal aktif pembeli lain dibatalkan, pembeli Telegram dikabari Sinta beserta mobil pengganti, pemesan tidak terganggu", () => {
    const avanza = mobil("Avanza");
    const rina = buatLead("Rina", { chat: "801" });
    const sari = buatLead("Sari", { sumber: "manual", telepon: "0813" });
    const budi = buatLead("Budi", { chat: "777" });
    const waktuRina = nanti(2);
    const jRina = jadwalkan(rina, avanza.id, waktuRina);
    const jSari = jadwalkan(sari, avanza.id, nanti(3));
    const jBudi = jadwalkan(budi, avanza.id, nanti(1));
    const jLewat = jadwalkan(buatLead("Lama", { chat: "802" }), avanza.id, new Date(Date.now() - HARI));

    const hasil = perbaruiStatusMobil(sid, avanza.id, "dipesan", { kecualiLeadId: budi.id }, db);
    expect(hasil).toMatchObject({ ok: true, berubah: true, jadwalDibatalkan: 2, pembeliDikabari: 1, perluDitelepon: 1 });
    expect(ambilMobil(avanza.id, db)).toMatchObject({ status: "dipesan", dipesan_oleh: budi.id });
    expect([statusJadwal(jRina), statusJadwal(jSari), statusJadwal(jBudi), statusJadwal(jLewat)]).toEqual(["batal", "batal", "terjadwal", "terjadwal"]);

    const kabar = terakhir(rina.id);
    expect(kabar).toMatchObject({ pengirim: "sinta", status_kirim: "antre" });
    expect(kabar.isi).toContain("baru saja dipesan oleh pembeli lain");
    expect(kabar.isi).toContain(`jadwal kunjungan Bapak/Ibu pada ${formatTanggalJam(waktuRina, zona)} kami batalkan agar Bapak/Ibu tidak telanjur datang ke showroom`);
    const pengganti = mobilPengganti(sid, avanza, db);
    expect(pengganti.length).toBeGreaterThanOrEqual(2);
    expect(pengganti.every((c) => c.status === "tersedia" && c.id !== avanza.id && c.transmisi === avanza.transmisi)).toBe(true);
    const selisih = pengganti.map((c) => Math.abs(c.harga - avanza.harga));
    expect(selisih).toEqual([...selisih].sort((x, y) => x - y));
    expect(tombol(kabar).map((t) => t.data)).toEqual([...pengganti.map((c) => `m:${c.id}`), `wt:${avanza.id}`, "ml"]);
    expect(tombol(kabar).find((t) => t.data === `wt:${avanza.id}`)?.teks).toBe("Ingatkan jika batal dipesan");
    expect((db.prepare("SELECT status, agen_aktif FROM leads WHERE id = ?").get(rina.id) as Lead)).toMatchObject({ status: "tertarik", agen_aktif: "dimas" });
    expect(keluar(sari.id)).toHaveLength(0);
    expect(keluar(budi.id)).toHaveLength(0);
    const log = db.prepare("SELECT ringkasan FROM agent_activity WHERE showroom_id = ? AND agen = 'sinta' AND aksi = 'antrean_peminat'").all(sid) as { ringkasan: string }[];
    expect(log).toHaveLength(1);
    expect(log[0].ringkasan).toContain("2 jadwal kunjungan pembeli lain dibatalkan");
    expect(log[0].ringkasan).toContain("1 pembeli tanpa Telegram perlu dihubungi lewat telepon");
    // Status sama tidak mengulang pemberitahuan.
    expect(perbaruiStatusMobil(sid, avanza.id, "dipesan", {}, db)).toMatchObject({ berubah: false, jadwalDibatalkan: 0 });

    // Mobil yang dipesan lalu terjual: pemesan tetap dikecualikan, pembeli lain yang baru terjadwal dikabari "sudah terjual" tanpa tombol daftar tunggu.
    const dewi = buatLead("Dewi", { chat: "803" });
    const jDewi = jadwalkan(dewi, avanza.id, nanti(5));
    expect(perbaruiStatusMobil(sid, avanza.id, "terjual", {}, db)).toMatchObject({ jadwalDibatalkan: 1, pembeliDikabari: 1 });
    expect([statusJadwal(jDewi), statusJadwal(jBudi)]).toEqual(["batal", "terjadwal"]);
    expect(terakhir(dewi.id).isi).toContain("sudah terjual");
    expect(tombol(terakhir(dewi.id)).some((t) => t.data.startsWith("wt:"))).toBe(false);
    expect(ambilMobil(avanza.id, db)).toMatchObject({ status: "terjual", dipesan_oleh: budi.id });
  });

  it("status mobil showroom lain tidak bisa diubah", () => {
    const lain = daftarAkun({ nama: "Pemilik", email: "lain2@contoh.id", sandi: "rahasia1", showroom: { nama: "Maju Motor", nomor_telepon: "0812", alamat: "Jalan Merdeka 1", kota: "Bandung", zona_waktu: "Asia/Jakarta" } }, db);
    if (!lain.ok) throw new Error(lain.pesan);
    const avanza = mobil("Avanza");
    expect(perbaruiStatusMobil(lain.showroomId, avanza.id, "terjual", {}, db)).toEqual({ ok: false, pesan: "Mobil tidak ditemukan." });
    expect(ambilMobil(avanza.id, db)!.status).toBe("tersedia");
  });
});

describe("Antrean peminat: mobil pengganti dan daftar tunggu", () => {
  it("tautan dan pertanyaan mobil dipesan langsung menawarkan mobil pengganti; tombol wt: mencatat daftar tunggu", async () => {
    const innova = mobil("Kijang Innova");
    perbaruiStatusMobil(sid, innova.id, "dipesan", {}, db);
    expect(POLA_AKSI.test(`wt:${innova.id}`)).toBe(true);
    expect(labelAksi(`wt:${innova.id}`)).toBe("Ingatkan jika batal dipesan");

    await prosesMasukan(sid, saringUpdate(pesan(`/start mobil_${innova.id}`))!, db, kirim);
    const budi = leadBot();
    const sapa = terakhir(budi.id);
    expect(sapa.isi).toContain("Kijang Innova 2021 saat ini sedang dipesan oleh pembeli lain");
    expect(sapa.isi).toContain("mobil lain yang mirip dan masih tersedia");
    const data = tombol(sapa).map((t) => t.data);
    expect(data.filter((d) => d.startsWith("m:")).length).toBeGreaterThanOrEqual(2);
    expect(data.slice(-2)).toEqual([`wt:${innova.id}`, "ml"]);
    expect(budi.car_id_diminati).toBe(innova.id);

    await prosesMasukan(sid, saringUpdate(pesan("Innova masih ada?"))!, db, kirim);
    await balasPesan(budi.id, db);
    expect(terakhir(budi.id).isi).toContain("sedang dipesan oleh pembeli lain");
    expect(tombol(terakhir(budi.id)).map((t) => t.data)).toContain(`wt:${innova.id}`);

    await jalankanAksi(budi.id, `wt:${innova.id}`, db);
    expect(db.prepare("SELECT showroom_id, car_id, lead_id, diberitahu_pada FROM car_waitlist").all())
      .toEqual([{ showroom_id: sid, car_id: innova.id, lead_id: budi.id, diberitahu_pada: null }]);
    expect(terakhir(budi.id)).toMatchObject({ pengirim: "sinta" });
    expect(terakhir(budi.id).isi).toContain("Sinta akan langsung mengabari");
    // Menekan lagi tidak membuat baris ganda.
    await jalankanAksi(budi.id, `wt:${innova.id}`, db);
    expect(db.prepare("SELECT COUNT(*) AS n FROM car_waitlist").get()).toEqual({ n: 1 });

    // Pembeli dari showroom lain tidak bisa masuk daftar tunggu mobil showroom ini.
    const lain = daftarAkun({ nama: "Pemilik", email: "lain3@contoh.id", sandi: "rahasia1", showroom: { nama: "Maju Motor", nomor_telepon: "0812", alamat: "Jalan Merdeka 1", kota: "Bandung", zona_waktu: "Asia/Jakarta" } }, db);
    if (!lain.ok) throw new Error(lain.pesan);
    const asing = buatLead("Asing", { chat: "901", showroom: lain.showroomId });
    await jalankanAksi(asing.id, `wt:${innova.id}`, db);
    expect(db.prepare("SELECT COUNT(*) AS n FROM car_waitlist").get()).toEqual({ n: 1 });
    expect(keluar(asing.id)).toHaveLength(0);
  });

  it("mobil terjual: tanpa tombol daftar tunggu dan tidak bisa dijadwalkan", async () => {
    const hrv = mobil("HR-V");
    perbaruiStatusMobil(sid, hrv.id, "terjual", {}, db);
    const budi = buatLead("Budi", { chat: "777" });

    await jalankanAksi(budi.id, `m:${hrv.id}`, db);
    expect(terakhir(budi.id).isi).toContain("HR-V 2015 sudah terjual");
    expect(tombol(terakhir(budi.id)).some((t) => t.data.startsWith("wt:"))).toBe(false);
    expect(tombol(terakhir(budi.id)).at(-1)?.data).toBe("ml");

    await jalankanAksi(budi.id, `j:${hrv.id}`, db);
    expect(terakhir(budi.id).isi).toContain("sudah terjual");
    expect(tombol(terakhir(budi.id)).some((t) => t.data.startsWith("s:"))).toBe(false);

    // Waktu kunjungan yang diketik untuk mobil terjual juga tidak dicatat.
    db.prepare("UPDATE leads SET car_id_diminati = ?, agen_aktif = 'sinta' WHERE id = ?").run(hrv.id, budi.id);
    db.prepare("INSERT INTO messages(showroom_id, lead_id, arah, isi, pengirim, status_kirim, waktu) VALUES (?, ?, 'masuk', 'besok jam 10 pagi', 'pembeli', 'terkirim', ?)")
      .run(sid, budi.id, new Date().toISOString());
    await balasPesan(budi.id, db);
    expect(terakhir(budi.id).isi).toContain("sudah terjual");
    expect(db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE lead_id = ?").get(budi.id)).toEqual({ n: 0 });

    const besok = new Date(Date.now() + 2 * HARI).toISOString().slice(0, 10);
    expect(tambahJadwalManual(sid, { lead_id: budi.id, car_id: hrv.id, tanggal: besok, jam: "10:00" }, db))
      .toEqual({ ok: false, pesan: "Mobil ini sudah terjual. Pilih mobil lain yang masih tersedia." });
  });

  it("pengingat 24 jam Sinta tidak menyebut mobil dipesan/terjual sebagai masih tersedia", () => {
    const avanza = mobil("Avanza");
    const rina = buatLead("Rina", { chat: "801" });
    const budi = buatLead("Budi", { chat: "777" });
    db.prepare("UPDATE leads SET car_id_diminati = ? WHERE id IN (?, ?)").run(avanza.id, rina.id, budi.id);
    perbaruiStatusMobil(sid, avanza.id, "terjual", { kecualiLeadId: budi.id }, db);
    jalankanSinta(sid, { paksa: true }, db);
    const kabar = terakhir(rina.id);
    expect(kabar.pengirim).toBe("sinta");
    expect(kabar.isi).not.toContain("masih tersedia dan dapat");
    expect(kabar.isi).toContain("Toyota Avanza 2022 sudah terjual");
    expect(tombol(kabar).filter((t) => t.data.startsWith("m:")).length).toBeGreaterThanOrEqual(2);
    // Pembeli unit ini sendiri tidak diberi pengingat.
    expect(keluar(budi.id)).toHaveLength(0);
  });

  it("mobil dipesan kembali tersedia: peminat di daftar tunggu dikabari Sinta sekali saja", async () => {
    const innova = mobil("Kijang Innova");
    perbaruiStatusMobil(sid, innova.id, "dipesan", {}, db);
    const budi = buatLead("Budi", { chat: "777" });
    const rina = buatLead("Rina", { chat: "801" });
    await jalankanAksi(budi.id, `wt:${innova.id}`, db);
    await jalankanAksi(rina.id, `wt:${innova.id}`, db);

    const hasil = perbaruiStatusMobil(sid, innova.id, "tersedia", {}, db);
    expect(hasil).toMatchObject({ ok: true, daftarTungguDikabari: 2 });
    expect(ambilMobil(innova.id, db)).toMatchObject({ status: "tersedia", dipesan_oleh: null });
    for (const lead of [budi, rina]) {
      const kabar = terakhir(lead.id);
      expect(kabar).toMatchObject({ pengirim: "sinta", status_kirim: "antre" });
      expect(kabar.isi).toContain("Kijang Innova 2021 yang Bapak/Ibu tunggu kini kembali tersedia dengan harga Rp ");
      expect(kabar.isi).toContain("\nHarga: Rp ");
      expect(tombol(kabar)).toContainEqual({ teks: "Jadwalkan kunjungan", data: `j:${innova.id}` });
    }
    const sisa = db.prepare("SELECT COUNT(*) AS n FROM car_waitlist WHERE diberitahu_pada IS NULL").get() as { n: number };
    expect(sisa.n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM agent_activity WHERE aksi = 'daftar_tunggu_dikabari'").get()).toEqual({ n: 1 });

    const jumlah = keluar(budi.id).length;
    perbaruiStatusMobil(sid, innova.id, "dipesan", {}, db);
    perbaruiStatusMobil(sid, innova.id, "tersedia", {}, db);
    expect(keluar(budi.id)).toHaveLength(jumlah);
  });
});
