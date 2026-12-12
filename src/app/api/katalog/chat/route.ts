import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { LABEL_PENGIRIM } from "@/lib/agen";
import { urlMedia } from "@/lib/media";
import type { Lead, Message, Tombol } from "@/lib/types";
import { BATAS_PESAN, JENDELA_BATAS_MS, POLA_AKSI, teksTombol, teruskanKePemilik } from "@/agents/percakapan";
import { COOKIE_PENGUNJUNG as COOKIE, hashPengunjung as hash } from "@/server/akses-media";
import { getDb, sekarangIso } from "@/server/db";
import { ambilLead, antrekanJob, catatAktivitas, mobilShowroom, pesanLead, perbaruiLead, showroomDariSlug, simpanPesanMasuk } from "@/server/repo";

const pembuatanLead = new Map<string, number[]>();

async function kunciPengunjung(buat: boolean): Promise<string | null> {
  const toko = await cookies();
  let nilai = toko.get(COOKIE)?.value;
  if (!nilai && buat) {
    nilai = randomBytes(24).toString("base64url");
    toko.set(COOKIE, nilai, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 90 });
  }
  return nilai ? hash(nilai) : null;
}

/** Satu pengunjung punya percakapan terpisah di setiap showroom. */
function leadPengunjung(kunci: string | null, sid: number): Lead | undefined {
  if (!kunci) return undefined;
  return getDb().prepare("SELECT * FROM leads WHERE kunci_pengunjung = ? AND showroom_id = ? ORDER BY id DESC LIMIT 1").get(kunci, sid) as Lead | undefined;
}

function bentukPesan(m: Message) {
  return {
    id: m.id,
    arah: m.arah,
    pengirim: m.arah === "masuk" ? "Anda" : LABEL_PENGIRIM[m.pengirim],
    isi: m.isi,
    lampiran: m.lampiran_path ? (m.lampiran_path.startsWith("lokasi:") ? m.lampiran_path : urlMedia(m.lampiran_path)) : null,
    tombol: m.tombol_json ? (JSON.parse(m.tombol_json) as Tombol[]).filter((t) => !t.data.startsWith("__")) : [],
    waktu: m.waktu,
  };
}

function mengetik(leadId: number) {
  return !!getDb().prepare("SELECT 1 FROM jobs WHERE jenis IN ('balas_pesan', 'aksi') AND status IN ('antre', 'berjalan') AND json_extract(payload_json, '$.lead_id') = ? LIMIT 1").get(leadId);
}

function terlaluBanyak(leadId: number) {
  const sejak = new Date(Date.now() - JENDELA_BATAS_MS).toISOString();
  const { n } = getDb().prepare("SELECT COUNT(*) AS n FROM messages WHERE lead_id = ? AND arah = 'masuk' AND waktu >= ?").get(leadId, sejak) as { n: number };
  return n >= BATAS_PESAN;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const setelah = Math.max(0, Number(url.searchParams.get("setelah")) || 0);
  const showroom = showroomDariSlug(url.searchParams.get("slug") ?? "");
  if (!showroom) return NextResponse.json({ lead: null, pesan: [], mengetik: false });
  const lead = leadPengunjung(await kunciPengunjung(false), showroom.id);
  if (!lead) return NextResponse.json({ lead: null, pesan: [], mengetik: false });
  return NextResponse.json({ lead: { nama: lead.nama }, pesan: pesanLead(lead.id, getDb(), setelah).map(bentukPesan), mengetik: mengetik(lead.id) });
}

const slug = z.string().trim().min(1).max(80);
const bodySchema = z.discriminatedUnion("aksi", [
  z.object({
    aksi: z.literal("mulai"), slug, nama: z.string().trim().min(2).max(60), car_id: z.number().int().positive().nullable().optional(),
    // Nomor WhatsApp/HP boleh kosong; bila diisi harus wajar (8–15 angka) agar pemilik bisa menghubungi balik.
    telepon: z.string().trim().max(30).optional().transform((t) => (t ? t.replace(/[^\d+]/g, "") : ""))
      .refine((t) => !t || /^\+?\d{8,15}$/.test(t), "Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890."),
  }),
  z.object({ aksi: z.literal("pesan"), slug, teks: z.string().trim().min(1).max(1000), car_id: z.number().int().positive().nullable().optional() }),
  z.object({ aksi: z.literal("tombol"), slug, data: z.string().regex(POLA_AKSI) }),
]);

export async function POST(request: Request) {
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch (e) {
    const pesan = e instanceof z.ZodError ? e.issues.find((i) => i.path[0] === "telepon")?.message : undefined;
    return NextResponse.json({ ok: false, pesan: pesan ?? "Permintaan tidak valid." }, { status: 400 });
  }
  const db = getDb();
  const showroom = showroomDariSlug(body.slug, db);
  if (!showroom) return NextResponse.json({ ok: false, pesan: "Showroom tidak ditemukan." }, { status: 404 });
  const sid = showroom.id;
  const kunci = await kunciPengunjung(true);
  let lead = leadPengunjung(kunci, sid);

  if (body.aksi === "mulai") {
    if (!lead) {
      const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "lokal";
      const kini = Date.now();
      const riwayat = (pembuatanLead.get(ip) ?? []).filter((t) => kini - t < JENDELA_BATAS_MS);
      if (riwayat.length >= 20) return NextResponse.json({ ok: false, pesan: "Mohon maaf, terlalu banyak percakapan baru. Silakan coba beberapa menit lagi." }, { status: 429 });
      pembuatanLead.set(ip, [...riwayat, kini]);
      const car = body.car_id ? mobilShowroom(sid, body.car_id, db) : undefined;
      const hasil = db.prepare(`INSERT INTO leads(showroom_id, nama, nomor_telepon, car_id_diminati, sumber, status, agen_aktif, kunci_pengunjung, dibuat_pada)
        VALUES (?, ?, ?, ?, 'katalog', 'baru', 'dimas', ?, ?)`).run(sid, body.nama, body.telepon || null, car?.id ?? null, kunci, sekarangIso());
      lead = ambilLead(Number(hasil.lastInsertRowid))!;
      catatAktivitas(sid, { agen: "dimas", aksi: "lead_baru", ringkasan: `Calon pembeli baru dari katalog: ${body.nama}`, ref_id: lead.id });
      const kontak = body.telepon ? ` Nomor WhatsApp: ${body.telepon}.` : "";
      teruskanKePemilik(lead, (car ? `Memulai chat di katalog, halaman ${car.merek} ${car.model} ${car.tahun}.` : "Memulai chat di katalog.") + kontak);
    } else {
      if (lead.nama !== body.nama) perbaruiLead(lead.id, { nama: body.nama });
      if (body.telepon && lead.nomor_telepon !== body.telepon) perbaruiLead(lead.id, { nomor_telepon: body.telepon });
    }
    return NextResponse.json({ ok: true, lead: { nama: body.nama } });
  }

  if (!lead) return NextResponse.json({ ok: false, pesan: "Isi nama terlebih dahulu." }, { status: 400 });
  if (terlaluBanyak(lead.id)) {
    return NextResponse.json({ ok: false, pesan: "Mohon maaf, Bapak/Ibu, pesan yang masuk terlalu banyak dalam waktu singkat. Silakan mencoba kembali beberapa menit lagi." }, { status: 429 });
  }
  if (body.aksi === "pesan") {
    if (body.car_id && body.car_id !== lead.car_id_diminati && mobilShowroom(sid, body.car_id, db)) perbaruiLead(lead.id, { car_id_diminati: body.car_id });
    simpanPesanMasuk(lead.id, body.teks);
    if (lead.agen_aktif === "pemilik") {
      antrekanJob(sid, "kirim_pemilik", { teks: `Pesan baru dari ${lead.nama} (katalog): ${body.teks.slice(0, 500)}` });
    } else {
      teruskanKePemilik(lead, body.teks);
      antrekanJob(sid, "balas_pesan", { lead_id: lead.id });
    }
  } else {
    const teks = teksTombol(lead.id, body.data);
    simpanPesanMasuk(lead.id, teks);
    teruskanKePemilik(lead, teks);
    antrekanJob(sid, "aksi", { lead_id: lead.id, data: body.data });
  }
  return NextResponse.json({ ok: true });
}
