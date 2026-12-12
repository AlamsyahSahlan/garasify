import { rm, rmdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/copilot", () => ({
  copilotTeks: vi.fn(async () => { throw new Error("Copilot dipalsukan: tidak tersedia"); }),
  copilotJson: vi.fn(async () => { throw new Error("Copilot dipalsukan: tidak tersedia"); }),
}));
vi.mock("@/server/kolase", async (asli) => ({ ...(await asli<typeof import("@/server/kolase")>()), kolaseMobil: vi.fn(async () => "media/daftar/uji.jpg") }));

import { bacaPemilik, bacaStart, keHtmlTelegram, saringUpdate, type UpdateRingkas } from "@/lib/telegram-aturan";
import { jalankanAksi, kodeLead } from "@/agents/percakapan";
import { bukaDb, getSetelan, setDb, setSetelan, type Db } from "@/server/db";
import { daftarAkun } from "@/server/auth";
import { isiDataContoh } from "@/server/seed";
import { prosesMasukan } from "@/server/telegram-masuk";
import type { Lead, Message } from "@/lib/types";

const orang = { id: 777, is_bot: false, first_name: "Budi", last_name: "Santoso", username: "budi_s" };
const pesan = (teks: string, extra: Partial<NonNullable<UpdateRingkas["message"]>> = {}): UpdateRingkas => ({
  message: { message_id: 1, chat: { id: 777, type: "private" }, from: orang, text: teks, ...extra },
});

describe("Telegram: penyaring update", () => {
  it("menerima chat pribadi dari manusia", () => {
    expect(saringUpdate(pesan("Halo"))).toMatchObject({ jenis: "pesan", chatId: "777", nama: "Budi Santoso", username: "budi_s", teks: "Halo" });
  });

  it("mengabaikan grup, channel, bot, dan pesan diedit", () => {
    expect(saringUpdate(pesan("Halo", { chat: { id: -100, type: "group" } }))).toBeNull();
    expect(saringUpdate(pesan("Halo", { chat: { id: -100, type: "supergroup" } }))).toBeNull();
    expect(saringUpdate({ channel_post: { text: "x" } })).toBeNull();
    expect(saringUpdate(pesan("Halo", { from: { ...orang, is_bot: true } }))).toBeNull();
    expect(saringUpdate({ edited_message: { text: "ubah" } })).toBeNull();
    expect(saringUpdate(pesan("", {}))).toBeNull();
  });

  it("tombol inline dan kontak", () => {
    expect(saringUpdate({ callback_query: { id: "q1", from: orang, message: { chat: { id: 777, type: "private" } }, data: "k:3" } }))
      .toMatchObject({ jenis: "tombol", data: "k:3", chatId: "777" });
    expect(saringUpdate({ callback_query: { id: "q2", from: { ...orang, is_bot: true }, data: "k:3" } })).toBeNull();
    expect(saringUpdate(pesan("", { text: undefined, contact: { phone_number: "0812", user_id: 777 } }))).toMatchObject({ jenis: "kontak", telepon: "0812" });
    expect(saringUpdate(pesan("", { text: undefined, contact: { phone_number: "0812", user_id: 999 } }))).toBeNull();
  });

  it("foto, video, dan dokumen gambar/video menjadi masukan media", () => {
    const foto = saringUpdate(pesan("", { text: undefined, caption: " Jok depan ", photo: [{ file_id: "kecil", width: 90, height: 90 }, { file_id: "besar", width: 1280, height: 720, file_size: 2000 }] }));
    expect(foto).toMatchObject({ jenis: "media", tipe: "foto", fileId: "besar", ekstensi: "jpg", ukuran: 2000, caption: "Jok depan" });
    expect(saringUpdate(pesan("", { text: undefined, video: { file_id: "v", mime_type: "video/quicktime" } }))).toMatchObject({ tipe: "video", ekstensi: "mov", caption: null });
    expect(saringUpdate(pesan("", { text: undefined, document: { file_id: "d", mime_type: "image/png" } }))).toMatchObject({ tipe: "foto", ekstensi: "png" });
    expect(saringUpdate(pesan("", { text: undefined, document: { file_id: "d", mime_type: "application/pdf" } }))).toBeNull();
  });

  it("deep link /start mobil_<id> dan /pemilik <kode>", () => {
    expect(bacaStart("/start")).toEqual({ start: true, carId: null });
    expect(bacaStart("/start mobil_12")).toEqual({ start: true, carId: 12 });
    expect(bacaStart("/start@JayaMotorDemoBot mobil_7")).toEqual({ start: true, carId: 7 });
    expect(bacaStart("/start mobil_abc")).toEqual({ start: true, carId: null });
    expect(bacaStart("mulai")).toEqual({ start: false, carId: null });
    expect(bacaPemilik("/pemilik 123456")).toBe("123456");
    expect(bacaPemilik("/pemilik 12345")).toBeNull();
    expect(bacaPemilik("/pemilik abcdef")).toBeNull();
    // Tautan sekali ketuk dari Pengaturan: t.me/<bot>?start=pemilik_<kode>
    expect(bacaPemilik("/start pemilik_654321")).toBe("654321");
    expect(bacaPemilik("/start@JayaMotorDemoBot pemilik_654321")).toBe("654321");
    expect(bacaPemilik("/start pemilik_12")).toBeNull();
    expect(bacaPemilik("/start mobil_12")).toBeNull();
  });

  it("blok tabel menjadi <pre> dan karakter HTML di-escape", () => {
    expect(keHtmlTelegram("Simulasi <A&B>\n```\n1 tahun  Rp 1\n```\nSelesai")).toBe("Simulasi &lt;A&amp;B&gt;\n<pre>1 tahun  Rp 1</pre>\nSelesai");
  });
});

describe("Telegram: pemrosesan pesan (bot dipalsukan)", () => {
  let db: Db;
  let sid: number;
  const terkirim: { chatId: string; teks: string }[] = [];
  const kirim = async (chatId: string, teks: string) => { terkirim.push({ chatId, teks }); };

  beforeEach(async () => {
    db = bukaDb(":memory:");
    setDb(db);
    sid = await isiDataContoh(db, { tanpaVideo: true });
    terkirim.length = 0;
  });
  afterEach(() => { setDb(undefined); db.close(); });

  it("/start mobil_<id> membuat lead yang terkait mobil dan mengirim detail", async () => {
    const car = db.prepare("SELECT * FROM cars WHERE model = 'Avanza'").get() as { id: number };
    db.prepare("INSERT INTO ad_assets(car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, 'video_tegak', 'media/iklan/x.mp4', 'disetujui', ?)").run(car.id, new Date().toISOString());
    const m = saringUpdate(pesan(`/start mobil_${car.id}`))!;
    await prosesMasukan(sid, m, db, kirim);
    const lead = db.prepare("SELECT * FROM leads WHERE telegram_chat_id = '777'").get() as Lead;
    expect(lead.car_id_diminati).toBe(car.id);
    expect(lead.sumber).toBe("telegram");
    expect(lead.status).toBe("tertarik");
    const keluar = db.prepare("SELECT * FROM messages WHERE lead_id = ? AND arah = 'keluar' ORDER BY id").all(lead.id) as Message[];
    expect(keluar).toHaveLength(1);
    expect(keluar[0].status_kirim).toBe("antre");
    expect(keluar[0].isi).toMatch(/^Selamat (pagi|siang|sore|malam), Bapak\/Ibu Budi Santoso\./);
    expect(keluar[0].isi).toContain("\nHarga: Rp 228.000.000\n");
    expect(keluar[0].lampiran_path).toBe("media/iklan/x.mp4");
    expect(JSON.parse(keluar[0].tombol_json!).map((t: { teks: string }) => t.teks)).toEqual(["Simulasi kredit", "Jadwalkan kunjungan", "Lihat mobil lain"]);
  });

  it("/start tanpa mobil: satu pesan sapaan dengan 3 mobil terbaru, Lihat mobil lain, dan tombol nomor telepon", async () => {
    await prosesMasukan(sid, saringUpdate(pesan("/start"))!, db, kirim);
    const lead = db.prepare("SELECT * FROM leads WHERE telegram_chat_id = '777'").get() as Lead;
    const keluar = db.prepare("SELECT * FROM messages WHERE lead_id = ? AND arah = 'keluar'").all(lead.id) as Message[];
    expect(keluar).toHaveLength(1);
    expect(keluar[0].lampiran_path).toBe("media/daftar/uji.jpg");
    const tombol = JSON.parse(keluar[0].tombol_json!) as { data: string }[];
    expect(tombol.map((t) => t.data.slice(0, 2))).toEqual(["m:", "m:", "m:", "ml", "__"]);
  });

  it("memilih mobil tanpa video tetap mengirim fotonya", async () => {
    await prosesMasukan(sid, saringUpdate(pesan("/start"))!, db, kirim);
    const lead = db.prepare("SELECT * FROM leads WHERE telegram_chat_id = '777'").get() as Lead;
    const car = db.prepare("SELECT id FROM cars WHERE model = 'Brio'").get() as { id: number };
    await jalankanAksi(lead.id, `m:${car.id}`, db);
    const keluar = db.prepare("SELECT * FROM messages WHERE lead_id = ? AND arah = 'keluar' ORDER BY id DESC LIMIT 1").get(lead.id) as Message;
    expect(keluar.lampiran_path).toBe("/demo/photos/brio.jpg");
    expect(keluar.isi).toContain("\nHarga: Rp 158.000.000\n");
  });

  it("chat pembeli diteruskan ke Telegram pemilik, kecuali penerusan dimatikan", async () => {
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    await prosesMasukan(sid, saringUpdate(pesan("Apakah Brio masih ada?"))!, db, kirim);
    const jobs = () => db.prepare("SELECT payload_json FROM jobs WHERE jenis = 'kirim_pemilik'").all().map((j) => JSON.parse((j as { payload_json: string }).payload_json));
    expect(jobs()).toHaveLength(1);
    expect(jobs()[0].teks).toBe("Chat dari Budi Santoso (Telegram):\nApakah Brio masih ada?");
    expect(jobs()[0].tombol).toEqual([{ teks: "Balas pembeli ini", data: expect.stringMatching(/^pb:\d+\.[0-9a-z]+$/) }]);
    setSetelan(sid, "telegram_teruskan_chat", "0", db);
    await prosesMasukan(sid, saringUpdate(pesan("Berapa harganya?"))!, db, kirim);
    expect(jobs()).toHaveLength(1);
  });

  it("menekan tombol keyboard mencatat teksnya sebagai pesan pembeli lalu menjalankan aksinya", async () => {
    await prosesMasukan(sid, saringUpdate(pesan("/start"))!, db, kirim);
    const lead = db.prepare("SELECT * FROM leads WHERE telegram_chat_id = '777'").get() as Lead;
    const [pilihan] = JSON.parse((db.prepare("SELECT tombol_json FROM messages WHERE lead_id = ? AND arah = 'keluar' ORDER BY id DESC LIMIT 1").get(lead.id) as Message).tombol_json!) as { teks: string; data: string }[];
    await prosesMasukan(sid, saringUpdate(pesan(pilihan.teks))!, db, kirim);
    const masuk = db.prepare("SELECT isi FROM messages WHERE lead_id = ? AND arah = 'masuk' ORDER BY id DESC LIMIT 1").get(lead.id) as Message;
    expect(masuk.isi).toBe(pilihan.teks);
    const job = db.prepare("SELECT jenis, payload_json FROM jobs ORDER BY id DESC LIMIT 1").get() as { jenis: string; payload_json: string };
    expect(job.jenis).toBe("aksi");
    expect(JSON.parse(job.payload_json)).toEqual({ lead_id: lead.id, data: pilihan.data });
  });

  it("tombol inline lama mencatat teks tombolnya, bukan label umum", async () => {
    await prosesMasukan(sid, saringUpdate(pesan("/start"))!, db, kirim);
    const lead = db.prepare("SELECT * FROM leads WHERE telegram_chat_id = '777'").get() as Lead;
    const [pilihan] = JSON.parse((db.prepare("SELECT tombol_json FROM messages WHERE lead_id = ? AND arah = 'keluar' ORDER BY id DESC LIMIT 1").get(lead.id) as Message).tombol_json!) as { teks: string; data: string }[];
    await prosesMasukan(sid, saringUpdate({ callback_query: { id: "q", from: orang, message: { chat: { id: 777, type: "private" } }, data: pilihan.data } })!, db, kirim);
    const masuk = db.prepare("SELECT isi FROM messages WHERE lead_id = ? AND arah = 'masuk' ORDER BY id DESC LIMIT 1").get(lead.id) as Message;
    expect(masuk.isi).toBe(pilihan.teks);
  });

  it("/pemilik <kode> menautkan akun pemilik dan kode lama tidak berlaku lagi", async () => {
    const kode = getSetelan(sid, "telegram_owner_link_code", db)!;
    await prosesMasukan(sid, saringUpdate(pesan("/pemilik 000000"))!, db, kirim);
    expect(getSetelan(sid, "telegram_owner_chat_id", db)).toBeNull();
    expect(terkirim.at(-1)!.teks).toMatch(/tidak sesuai/);
    await prosesMasukan(sid, saringUpdate(pesan(`/pemilik ${kode}`))!, db, kirim);
    expect(getSetelan(sid, "telegram_owner_chat_id", db)).toBe("777");
    expect(getSetelan(sid, "telegram_owner_link_code", db)).not.toBe(kode);
    expect(terkirim.at(-1)!.teks).toMatch(/tertaut sebagai pemilik Jaya Mobil/);
    expect(db.prepare("SELECT COUNT(*) AS n FROM leads WHERE telegram_chat_id = '777'").get()).toEqual({ n: 0 });
  });

  it("pemilik membalas pembeli lewat tombol Balas pembeli ini", async () => {
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    const lead = db.prepare("SELECT * FROM leads ORDER BY id LIMIT 1").get() as Lead;
    const pemilik = { ...orang, id: 555 };
    await prosesMasukan(sid, { jenis: "tombol", chatId: "555", nama: "Anwar", username: null, data: `pb:${kodeLead(lead)}`, callbackId: "x" }, db, kirim);
    await prosesMasukan(sid, saringUpdate({ message: { message_id: 3, chat: { id: 555, type: "private" }, from: pemilik, text: "Silakan datang besok, Pak." } })!, db, kirim);
    const terakhir = db.prepare("SELECT * FROM messages WHERE lead_id = ? ORDER BY id DESC LIMIT 1").get(lead.id) as Message;
    expect(terakhir.pengirim).toBe("pemilik");
    expect(terakhir.isi).toBe("Silakan datang besok, Pak.");
  });

  it("tombol pemilik lama tidak tertuju ke pembeli lain yang mendapat nomor sama", async () => {
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    const lead = db.prepare("SELECT * FROM leads ORDER BY id LIMIT 1").get() as Lead;
    const brio = db.prepare("SELECT id FROM cars WHERE model = 'Brio'").get() as { id: number };
    for (const data of [`pb:${lead.id}`, `pb:${lead.id}.zz`, `km:${lead.id}.zz:${brio.id}:interior`]) {
      await prosesMasukan(sid, { jenis: "tombol", chatId: "555", nama: "Anwar", username: null, data, callbackId: "x" }, db, kirim);
      expect(terkirim.at(-1)!.teks).toMatch(/^Tombol ini sudah tidak berlaku/);
    }
    expect(getSetelan(sid, "telegram_owner_balas_lead", db)).toBeNull();
    expect(getSetelan(sid, "telegram_owner_kirim_media", db)).toBeNull();
  });

  it("pemilik menyetujui video baru lewat tombol Setujui video", async () => {
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    const car = db.prepare("SELECT id FROM cars WHERE model = 'Brio'").get() as { id: number };
    const waktu = new Date().toISOString();
    for (const jenis of ["video_tegak", "video_mendatar", "teks_olx"]) {
      db.prepare("INSERT INTO ad_assets(car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, ?, 'x', 'draf', ?)").run(car.id, jenis, waktu);
    }
    await prosesMasukan(sid, { jenis: "tombol", chatId: "555", nama: "Anwar", username: null, data: `sv:${car.id}`, callbackId: "y" }, db, kirim);
    expect(db.prepare("SELECT DISTINCT status FROM ad_assets WHERE car_id = ?").all(car.id)).toEqual([{ status: "disetujui" }]);
    expect(terkirim.at(-1)!.teks).toMatch(/^Video iklan Honda Brio 2020 sudah disetujui/);
  });

  it("pesan biasa masuk antrean balasan Dimas", async () => {
    await prosesMasukan(sid, saringUpdate(pesan("Apakah Brio masih ada?"))!, db, kirim);
    const job = db.prepare("SELECT * FROM jobs WHERE jenis = 'balas_pesan'").get() as { payload_json: string };
    expect(job).toBeTruthy();
  });

  it("pemilik mengirim foto dari HP: diteruskan ke pembeli dan disimpan ke data mobil", async () => {
    setSetelan(sid, "telegram_owner_chat_id", "555", db);
    const lead = db.prepare("SELECT * FROM leads ORDER BY id LIMIT 1").get() as Lead;
    const brio = db.prepare("SELECT id FROM cars WHERE model = 'Brio'").get() as { id: number };
    const pemilik = { ...orang, id: 555 };
    const fotoPemilik = saringUpdate({ message: { message_id: 9, chat: { id: 555, type: "private" }, from: pemilik, photo: [{ file_id: "abc", width: 1280, height: 720 }] } })!;
    const unduhan: string[] = [];
    const unduh = async (_: string, tujuan: string) => { unduhan.push(tujuan); await writeFile(tujuan, "foto"); };
    try {
      await prosesMasukan(sid, fotoPemilik, db, kirim, { unduh });
      expect(terkirim.at(-1)!.teks).toMatch(/^Tekan tombol "Kirim foto\/video"/);

      await prosesMasukan(sid, { jenis: "tombol", chatId: "555", nama: "Anwar", username: null, data: `km:${kodeLead(lead)}:${brio.id}:interior`, callbackId: "z" }, db, kirim);
      expect(terkirim.at(-1)!.teks).toMatch(/^Silakan kirim foto atau video bagian dalam \(interior\) Honda Brio 2020/);
      await prosesMasukan(sid, fotoPemilik, db, kirim, { unduh });

      const media = db.prepare("SELECT * FROM car_media WHERE car_id = ? AND label = 'interior'").get(brio.id) as { jenis: string; path: string };
      expect(media.jenis).toBe("foto");
      expect(media.path).toMatch(new RegExp(`^media/unggahan/${brio.id}/tg-\\d+-[0-9a-f]+\\.jpg$`));
      const keluar = db.prepare("SELECT * FROM messages WHERE lead_id = ? ORDER BY id DESC LIMIT 1").get(lead.id) as Message;
      expect(keluar).toMatchObject({ pengirim: "pemilik", lampiran_path: media.path, isi: "Berikut foto bagian dalam (interior) Honda Brio 2020, Bapak/Ibu." });
      expect(terkirim.at(-1)!.teks).toBe(`Foto bagian dalam (interior) Honda Brio 2020 telah diteruskan kepada ${lead.nama} dan disimpan ke data mobil.`);

      await prosesMasukan(sid, saringUpdate({ message: { message_id: 10, chat: { id: 555, type: "private" }, from: pemilik, text: "selesai" } })!, db, kirim);
      expect(getSetelan(sid, "telegram_owner_kirim_media", db)).toBeNull();
    } finally {
      for (const f of unduhan) {
        await rm(f, { force: true });
        await rmdir(dirname(f)).catch(() => undefined); // hanya terhapus bila kosong
      }
    }
  });

  it("foto dari pembeli diabaikan", async () => {
    await prosesMasukan(sid, saringUpdate(pesan("", { text: undefined, photo: [{ file_id: "p", width: 10, height: 10 }] }))!, db, kirim);
    expect(db.prepare("SELECT COUNT(*) AS n FROM leads WHERE telegram_chat_id = '777'").get()).toEqual({ n: 0 });
  });

  it("bot showroom lain: pembeli yang sama punya percakapan terpisah dan tombol pemilik tidak menembus showroom", async () => {
    const lain = daftarAkun({ nama: "Rina", email: "rina@contoh.id", sandi: "rahasia1", showroom: { nama: "Maju Motor", nomor_telepon: "0812", alamat: "Jalan Sudirman 1", kota: "Jakarta", zona_waktu: "Asia/Jakarta" } }, db);
    if (!lain.ok) throw new Error(lain.pesan);
    await prosesMasukan(sid, saringUpdate(pesan("Apakah Brio masih ada?"))!, db, kirim);
    await prosesMasukan(lain.showroomId, saringUpdate(pesan("Halo"))!, db, kirim);
    const leads = db.prepare("SELECT showroom_id FROM leads WHERE telegram_chat_id = '777' ORDER BY id").all() as { showroom_id: number }[];
    expect(leads.map((l) => l.showroom_id)).toEqual([sid, lain.showroomId]);

    setSetelan(lain.showroomId, "telegram_owner_chat_id", "999", db);
    const leadA = db.prepare("SELECT * FROM leads WHERE showroom_id = ? ORDER BY id LIMIT 1").get(sid) as Lead;
    const brio = db.prepare("SELECT id FROM cars WHERE model = 'Brio' AND showroom_id = ?").get(sid) as { id: number };
    for (const data of [`pb:${kodeLead(leadA)}`, `sv:${brio.id}`]) {
      await prosesMasukan(lain.showroomId, { jenis: "tombol", chatId: "999", nama: "Rina", username: null, data, callbackId: "w" }, db, kirim);
    }
    expect(getSetelan(lain.showroomId, "telegram_owner_balas_lead", db)).toBeNull();
    expect(terkirim.at(-1)!.teks).toMatch(/^Tidak ada video baru/);
  });
});
