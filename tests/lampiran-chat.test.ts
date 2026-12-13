import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InputFile, type Bot } from "grammy";
import { jenisLampiran, jenisUnggahan, labelLampiran, namaBerkasLampiran } from "@/lib/lampiran";
import { urlMedia } from "@/lib/media";
import type { Lead, Message } from "@/lib/types";
import { daftarAkun } from "@/server/auth";
import { bukaDb, setDb, type Db } from "@/server/db";
import { daftarLead } from "@/server/kueri";
import { isiCocok, kirimLampiranChat, namaBerkasAman } from "@/server/lampiran-chat";
import { pathDisk } from "@/server/media";
import { isiDataContoh } from "@/server/seed";
import { PengelolaTelegram } from "@/worker/telegram";

const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PDF = new TextEncoder().encode("%PDF-1.4\n% uji\n");
const MP4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);

let db: Db;
let sid: number;
const tulis = vi.fn(async () => undefined);

function buatLead(nama: string, showroom = sid, chat: string | null = "555"): Lead {
  const id = Number(db.prepare(`INSERT INTO leads(showroom_id, nama, telegram_chat_id, sumber, status, agen_aktif, perlu_pemilik, dibuat_pada)
    VALUES (?, ?, ?, 'telegram', 'tertarik', 'dimas', 1, ?)`).run(showroom, nama, chat, new Date().toISOString()).lastInsertRowid);
  return db.prepare("SELECT * FROM leads WHERE id = ?").get(id) as Lead;
}
const pesanLead = (id: number) => db.prepare("SELECT * FROM messages WHERE lead_id = ? ORDER BY id").all(id) as Message[];

beforeEach(async () => {
  db = bukaDb(":memory:");
  setDb(db);
  sid = await isiDataContoh(db, { tanpaVideo: true });
  tulis.mockClear();
});
afterEach(() => { setDb(undefined); db.close(); });

describe("Lampiran chat: aturan berkas", () => {
  it("mengenali jenis lampiran, nama asli, dan label pratinjau", () => {
    expect(jenisLampiran("media/a/foto.JPG")).toBe("foto");
    expect(jenisLampiran("media/a/klip.webm")).toBe("video");
    expect(jenisLampiran("media/a/suara.ogg")).toBe("suara");
    expect(jenisLampiran("media/a/brosur.pdf")).toBe("dokumen");
    expect(jenisLampiran("lokasi:-5.1,119.4")).toBeNull();
    expect(jenisUnggahan("halaman.html")).toBeNull();
    expect(jenisUnggahan("program.exe")).toBeNull();
    expect(jenisUnggahan("gambar.svg")).toBeNull();
    expect(jenisUnggahan("Rincian Kredit.XLSX")).toBe("dokumen");
    expect(namaBerkasLampiran("media/unggahan/pemilik/1/web-1700000000000-a1b2c3--Brosur Avanza (2022).pdf")).toBe("Brosur Avanza (2022).pdf");
    expect(labelLampiran("media/unggahan/pemilik/1/web-1-abcdef--brosur.pdf")).toBe("Dokumen: brosur.pdf");
    expect(labelLampiran("media/x/a.jpg")).toBe("Foto");
    expect(labelLampiran(null)).toBeNull();
  });

  it("nama berkas dibersihkan dan tautan media di-encode", () => {
    expect(namaBerkasAman("../../rahasia#1?.pdf")).toBe("rahasia-1.pdf");
    expect(namaBerkasAman("Brosur Avanza (2022).pdf")).toBe("Brosur Avanza (2022).pdf");
    expect(namaBerkasAman(".pdf")).toBe("berkas.pdf");
    expect(urlMedia("media/unggahan/pemilik/1/web-1-ab--Brosur 50%.pdf")).toBe("/api/media/unggahan/pemilik/1/web-1-ab--Brosur%2050%25.pdf");
    expect(urlMedia("media/iklan/1/a-tegak.mp4")).toBe("/api/media/iklan/1/a-tegak.mp4");
  });

  it("isi berkas harus sesuai jenisnya", () => {
    expect(isiCocok("jpg", JPG)).toBe(true);
    expect(isiCocok("pdf", PDF)).toBe(true);
    expect(isiCocok("mp4", MP4)).toBe(true);
    expect(isiCocok("docx", new Uint8Array([0x50, 0x4b, 3, 4, 0]))).toBe(true);
    expect(isiCocok("txt", new TextEncoder().encode("halo"))).toBe(true);
    expect(isiCocok("jpg", PDF)).toBe(false);
    expect(isiCocok("pdf", new TextEncoder().encode("<html><script>"))).toBe(false);
    expect(isiCocok("txt", new Uint8Array([0x4d, 0x5a, 0, 0]))).toBe(false);
  });
});

describe("Lampiran chat: kirim dari web", () => {
  it("foto dan dokumen tersimpan sebagai pesan pemilik, masuk antrean Telegram, dan tampil di daftar chat", async () => {
    const lead = buatLead("Andi");
    const foto = await kirimLampiranChat(sid, lead.id, { nama: "Interior.jpg", data: JPG }, "Ini foto interiornya, Pak", db, tulis);
    const dok = await kirimLampiranChat(sid, lead.id, { nama: "Brosur Avanza.pdf", data: PDF }, "", db, tulis);
    expect(foto).toMatchObject({ ok: true, jenis: "foto", nama: "Interior.jpg" });
    expect(dok).toMatchObject({ ok: true, jenis: "dokumen", nama: "Brosur Avanza.pdf" });
    expect(tulis).toHaveBeenCalledTimes(2);
    const [p1, p2] = pesanLead(lead.id);
    expect(p1).toMatchObject({ arah: "keluar", pengirim: "pemilik", isi: "Ini foto interiornya, Pak", status_kirim: "antre" });
    expect(p1.lampiran_path).toMatch(new RegExp(`^media/unggahan/pemilik/${sid}/web-\\d+-[0-9a-f]{6}--Interior\\.jpg$`));
    expect(p2.isi).toBe("");
    expect(namaBerkasLampiran(p2.lampiran_path!)).toBe("Brosur Avanza.pdf");
    expect(db.prepare("SELECT perlu_pemilik FROM leads WHERE id = ?").get(lead.id)).toEqual({ perlu_pemilik: 0 });
    expect(db.prepare("SELECT ringkasan FROM agent_activity WHERE showroom_id = ? AND aksi = 'media_pemilik' ORDER BY id DESC LIMIT 1").get(sid))
      .toEqual({ ringkasan: "Pemilik mengirim dokumen Brosur Avanza.pdf kepada Andi dari chat web" });
    const ringkas = daftarLead(sid, {}, db).find((l) => l.id === lead.id)!;
    expect(ringkas.pesan_terakhir).toBe("");
    expect(labelLampiran(ringkas.lampiran_terakhir)).toBe("Dokumen: Brosur Avanza.pdf");
  });

  it("calon pembeli tanpa Telegram: pesan tersimpan tanpa dikirim", async () => {
    const lead = buatLead("Manual", sid, null);
    expect(await kirimLampiranChat(sid, lead.id, { nama: "klip.mp4", data: MP4 }, "", db, tulis)).toMatchObject({ ok: true, jenis: "video" });
    expect(pesanLead(lead.id)[0].status_kirim).toBe("demo");
  });

  it("menolak pembeli showroom lain, format berbahaya, isi palsu, dan ukuran berlebih tanpa menyimpan berkas", async () => {
    const lain = daftarAkun({ nama: "Pemilik", email: "lain@contoh.id", sandi: "rahasia1", showroom: { nama: "Maju Motor", nomor_telepon: "0812", alamat: "Jalan Merdeka 1", kota: "Bandung", zona_waktu: "Asia/Jakarta" } }, db);
    if (!lain.ok) throw new Error(lain.pesan);
    const leadLain = buatLead("Bukan Milik", lain.showroomId);
    const lead = buatLead("Andi");
    const kasus: [number, string, Uint8Array, RegExp][] = [
      [leadLain.id, "foto.jpg", JPG, /tidak ditemukan/],
      [lead.id, "halaman.html", new TextEncoder().encode("<script>alert(1)</script>"), /format belum didukung/],
      [lead.id, "foto.jpg", PDF, /tidak sesuai/],
      [lead.id, "besar.jpg", (() => { const b = new Uint8Array(10 * 1024 * 1024 + 1); b.set(JPG); return b; })(), /melebihi 10 MB/],
      [lead.id, "kosong.pdf", new Uint8Array(), /kosong/],
    ];
    for (const [id, nama, data, pesan] of kasus) {
      const hasil = await kirimLampiranChat(sid, id, { nama, data }, "", db, tulis);
      expect(hasil.ok).toBe(false);
      expect(!hasil.ok && hasil.pesan).toMatch(pesan);
    }
    expect(tulis).not.toHaveBeenCalled();
    expect(pesanLead(lead.id)).toHaveLength(0);
    expect(pesanLead(leadLain.id)).toHaveLength(0);
  });
});

describe("Lampiran chat: bot Telegram", () => {
  const rel = "media/unggahan/pemilik/999999/web-1-abcdef--Rincian Kredit.pdf";
  const relWebm = "media/unggahan/pemilik/999999/web-2-abcdef--klip.webm";
  beforeEach(() => {
    mkdirSync(dirname(pathDisk(rel)), { recursive: true });
    writeFileSync(pathDisk(rel), PDF);
    writeFileSync(pathDisk(relWebm), new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]));
  });
  afterEach(() => rmSync(dirname(pathDisk(rel)), { recursive: true, force: true }));

  it("dokumen dan WEBM dikirim lewat sendDocument dengan nama aslinya, tanpa keterangan kosong", async () => {
    const api = {
      sendChatAction: vi.fn(async () => true),
      sendDocument: vi.fn(async () => ({ message_id: 41, document: { file_id: "DOK1" } })),
      sendVideo: vi.fn(),
      sendPhoto: vi.fn(),
      sendMessage: vi.fn(),
    };
    const pengelola = new PengelolaTelegram(sid, db, () => undefined);
    pengelola.bot = { api } as unknown as Bot;
    const pesan = (lampiran_path: string, isi: string) => ({ id: 1, lead_id: 1, arah: "keluar", isi, lampiran_path, tombol_json: null }) as Message;

    expect(await pengelola.kirimPesan(pesan(rel, "Ini rinciannya"), "555")).toBe("41");
    expect(api.sendChatAction).toHaveBeenCalledWith("555", "upload_document");
    const [, berkas, opsi] = api.sendDocument.mock.calls[0] as unknown as [string, InputFile, { caption?: string }];
    expect(berkas).toBeInstanceOf(InputFile);
    expect(berkas.filename).toBe("Rincian Kredit.pdf");
    expect(opsi.caption).toBe("Ini rinciannya");

    await pengelola.kirimPesan(pesan(relWebm, ""), "555");
    const [, berkasWebm, opsiWebm] = api.sendDocument.mock.calls[1] as unknown as [string, InputFile, { caption?: string }];
    expect(berkasWebm.filename).toBe("klip.webm");
    expect(opsiWebm.caption).toBeUndefined();
    expect(api.sendVideo).not.toHaveBeenCalled();
    expect(api.sendMessage).not.toHaveBeenCalled();
  });
});
