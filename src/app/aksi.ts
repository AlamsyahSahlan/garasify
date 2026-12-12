"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AGEN } from "@/lib/agen";
import { formatTokenValid, kodePemilikBaru } from "@/lib/telegram-aturan";
import { daftarAkun, keluar, masuk, NAMA_COOKIE, UMUR_SESI_DETIK } from "@/server/auth";
import { getDb, getSetting, sekarangIso, setSetting } from "@/server/db";
import { ambilLead, antrekanJob, catatAktivitas, perbaruiLead, simpanPesanKeluar } from "@/server/repo";
import { antrekanVideoContoh, isiMobilContoh } from "@/server/seed";
import { wajibMasukApi } from "@/server/sesi";

export type HasilAksi = { ok: boolean; pesan: string } | null;

const masukSchema = z.object({ email: z.string().trim().email().max(120), sandi: z.string().min(1).max(200) });

function setCookieSesi(toko: Awaited<ReturnType<typeof cookies>>, token: string) {
  toko.set(NAMA_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: UMUR_SESI_DETIK, secure: process.env.NODE_ENV === "production" && process.env.KEMUDI_BASE_URL?.startsWith("https") === true });
}

export async function aksiMasuk(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const data = masukSchema.safeParse({ email: form.get("email"), sandi: form.get("sandi") });
  if (!data.success) return { ok: false, pesan: "Isi email dan kata sandi dengan benar." };
  const token = masuk(data.data.email, data.data.sandi);
  if (!token) return { ok: false, pesan: "Email atau kata sandi salah." };
  setCookieSesi(await cookies(), token);
  redirect("/kantor");
}

const daftarSchema = z.object({
  nama: z.string().trim().min(2, "Nama lengkap minimal 2 huruf.").max(60, "Nama lengkap terlalu panjang."),
  email: z.string().trim().email("Format email tidak benar, contoh: anwar@gmail.com.").max(120, "Email terlalu panjang."),
  sandi: z.string().min(6, "Kata sandi minimal 6 karakter.").max(200, "Kata sandi terlalu panjang."),
  sandi_ulang: z.string(),
  nama_showroom: z.string().trim().min(2, "Nama showroom minimal 2 huruf.").max(80, "Nama showroom terlalu panjang."),
  nomor_telepon: z.string().trim().min(5, "Nomor telepon minimal 5 angka.").max(30, "Nomor telepon terlalu panjang."),
  alamat: z.string().trim().min(5, "Alamat minimal 5 huruf.").max(160, "Alamat terlalu panjang."),
  kota: z.string().trim().min(2, "Kota minimal 2 huruf.").max(60, "Nama kota terlalu panjang."),
});

export async function aksiDaftar(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const data = daftarSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: data.error.issues[0]?.message ?? "Periksa kembali isian." };
  const d = data.data;
  if (d.sandi !== d.sandi_ulang) return { ok: false, pesan: "Ulangi kata sandi dengan isi yang sama." };
  const db = getDb();
  const hasil = daftarAkun({ nama: d.nama, email: d.email, sandi: d.sandi, showroom: { nama: d.nama_showroom, nomor_telepon: d.nomor_telepon, alamat: d.alamat, kota: d.kota } }, db);
  if (!hasil.ok) return hasil;
  if (form.get("contoh") === "1") {
    isiMobilContoh(db);
    antrekanVideoContoh(db);
  }
  setCookieSesi(await cookies(), hasil.token);
  redirect("/kantor");
}

export async function aksiKeluar() {
  const toko = await cookies();
  keluar(toko.get(NAMA_COOKIE)?.value);
  toko.delete(NAMA_COOKIE);
  redirect("/masuk");
}

const idSchema = z.coerce.number().int().positive().max(1e9);

export async function aksiSetujuiAset(form: FormData) {
  await wajibMasukApi();
  const id = idSchema.parse(form.get("id"));
  const status = z.enum(["disetujui", "ditolak"]).parse(form.get("status"));
  const db = getDb();
  const aset = db.prepare("SELECT * FROM ad_assets WHERE id = ?").get(id) as { car_id: number; jenis: string; dibuat_pada: string } | undefined;
  if (!aset) return;
  // Setujui/tolak satu paket (video dan teks dari pekerjaan yang sama) sekaligus bila diminta.
  if (form.get("paket") === "1") db.prepare("UPDATE ad_assets SET status = ? WHERE car_id = ? AND dibuat_pada = ?").run(status, aset.car_id, aset.dibuat_pada);
  else db.prepare("UPDATE ad_assets SET status = ? WHERE id = ?").run(status, id);
  db.prepare("UPDATE agent_activity SET status = 'selesai' WHERE agen = 'rara' AND status = 'menunggu_persetujuan' AND ref_id = ?").run(aset.car_id);
  catatAktivitas({ agen: "rara", aksi: status === "disetujui" ? "disetujui" : "ditolak", ringkasan: `Pemilik ${status === "disetujui" ? "menyetujui" : "menolak"} iklan untuk mobil #${aset.car_id}`, ref_id: aset.car_id });
  revalidatePath(`/mobil/${aset.car_id}`);
}

export async function aksiBuatUlangVideo(form: FormData) {
  await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const db = getDb();
  const ada = db.prepare("SELECT 1 FROM jobs WHERE jenis = 'rara' AND status IN ('antre','berjalan') AND json_extract(payload_json, '$.car_id') = ?").get(carId);
  if (!ada) antrekanJob("rara", { car_id: carId });
  revalidatePath(`/mobil/${carId}`);
}

export async function aksiStatusMobil(form: FormData) {
  await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const status = z.enum(["tersedia", "dipesan", "terjual"]).parse(form.get("status"));
  getDb().prepare("UPDATE cars SET status = ?, terjual_pada = CASE WHEN ? = 'terjual' THEN ? ELSE NULL END WHERE id = ?").run(status, status, sekarangIso(), carId);
  revalidatePath(`/mobil/${carId}`);
}

const balasSchema = z.object({ lead_id: idSchema, isi: z.string().trim().min(1).max(2000) });

export async function aksiBalasManual(form: FormData) {
  await wajibMasukApi();
  const data = balasSchema.safeParse({ lead_id: form.get("lead_id"), isi: form.get("isi") });
  if (!data.success) return;
  const lead = ambilLead(data.data.lead_id);
  if (!lead) return;
  simpanPesanKeluar(lead, { pengirim: "pemilik", isi: data.data.isi });
  perbaruiLead(lead.id, { perlu_pemilik: 0 });
  revalidatePath("/pembeli");
}

export async function aksiAmbilAlih(form: FormData) {
  await wajibMasukApi();
  const leadId = idSchema.parse(form.get("lead_id"));
  const ambil = form.get("mode") === "ambil";
  perbaruiLead(leadId, { agen_aktif: ambil ? "pemilik" : "dimas", ...(ambil ? {} : { perlu_pemilik: 0 }) });
  const lead = ambilLead(leadId);
  catatAktivitas({ agen: "dimas", aksi: ambil ? "diambil_alih" : "diserahkan", ringkasan: ambil ? `Pemilik mengambil alih percakapan dengan ${lead?.nama}` : `Percakapan dengan ${lead?.nama} diserahkan kembali ke Dimas`, ref_id: leadId });
  revalidatePath("/pembeli");
}

export async function aksiStatusLead(form: FormData) {
  await wajibMasukApi();
  const leadId = idSchema.parse(form.get("lead_id"));
  const status = z.enum(["baru", "tertarik", "dijadwalkan", "datang", "membeli", "batal", "tidak_aktif"]).parse(form.get("status"));
  perbaruiLead(leadId, { status, ...(status === "tertarik" ? { jumlah_pengingat: 0 } : {}) });
  revalidatePath("/pembeli");
}

export async function aksiJadwal(form: FormData) {
  await wajibMasukApi();
  const id = idSchema.parse(form.get("id"));
  const aksi = z.enum(["datang", "batal", "membeli"]).parse(form.get("aksi"));
  const db = getDb();
  const janji = db.prepare("SELECT * FROM appointments WHERE id = ?").get(id) as { lead_id: number; car_id: number | null } | undefined;
  if (!janji) return;
  if (aksi === "batal") {
    db.prepare("UPDATE appointments SET status = 'batal' WHERE id = ?").run(id);
    perbaruiLead(janji.lead_id, { status: "batal" });
  } else {
    db.prepare("UPDATE appointments SET status = 'datang' WHERE id = ?").run(id);
    perbaruiLead(janji.lead_id, { status: aksi === "membeli" ? "membeli" : "datang" });
    if (aksi === "membeli" && janji.car_id) db.prepare("UPDATE cars SET status = 'terjual', terjual_pada = ? WHERE id = ?").run(sekarangIso(), janji.car_id);
  }
  const lead = ambilLead(janji.lead_id);
  catatAktivitas({ agen: "sinta", aksi: `jadwal_${aksi}`, ringkasan: `Kunjungan ${lead?.nama}: ${aksi === "datang" ? "sudah datang" : aksi === "batal" ? "dibatalkan" : "membeli mobil"}`, ref_id: janji.lead_id });
  revalidatePath("/jadwal");
}

export async function aksiJalankanSinta() {
  await wajibMasukApi();
  antrekanJob("sinta", { paksa: true });
  catatAktivitas({ agen: "sinta", aksi: "diminta", ringkasan: "Pemilik menekan Jalankan sekarang", status: "selesai" });
  revalidatePath("/kantor");
}

export async function aksiBuatLaporan() {
  await wajibMasukApi();
  antrekanJob("lia", {});
  revalidatePath("/laporan");
}

const perintahSchema = z.object({ agen: z.enum(AGEN.map((a) => a.kode) as [string, ...string[]]), teks: z.string().trim().min(2).max(500) });

export async function aksiPerintah(form: FormData) {
  await wajibMasukApi();
  const data = perintahSchema.safeParse({ agen: form.get("agen"), teks: form.get("teks") });
  if (!data.success) return;
  antrekanJob("perintah", { agen: data.data.agen, teks: data.data.teks });
  revalidatePath("/kantor");
}

const pengaturanSchema = z.object({
  nama: z.string().trim().min(2).max(80),
  alamat: z.string().trim().min(5).max(160),
  kota: z.string().trim().min(2).max(60),
  nomor_telepon: z.string().trim().min(5).max(30),
  jam_buka_mulai: z.coerce.number().int().min(0).max(23),
  jam_buka_selesai: z.coerce.number().int().min(1).max(24),
  bunga: z.coerce.number().min(0).max(30),
  batas_pengingat: z.coerce.number().int().min(1).max(10),
});

export async function aksiSimpanPengaturan(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  await wajibMasukApi();
  const data = pengaturanSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: "Periksa kembali isian. Semua kolom wajib diisi dengan benar." };
  const d = data.data;
  if (d.jam_buka_selesai <= d.jam_buka_mulai + 1) return { ok: false, pesan: "Jam tutup harus setidaknya 2 jam setelah jam buka." };
  const jam = `${String(d.jam_buka_mulai).padStart(2, "0")}.00–${String(d.jam_buka_selesai).padStart(2, "0")}.00 WITA`;
  getDb().prepare(`UPDATE showroom SET nama = ?, alamat = ?, kota = ?, nomor_telepon = ?, jam_buka = ?, jam_buka_mulai = ?, jam_buka_selesai = ?,
    bunga_flat_per_tahun = ?, batas_pengingat = ?`).run(d.nama, d.alamat, d.kota, d.nomor_telepon, jam, d.jam_buka_mulai, d.jam_buka_selesai, d.bunga, d.batas_pengingat);
  revalidatePath("/pengaturan");
  return { ok: true, pesan: "Pengaturan disimpan." };
}

export async function aksiSambungkanTelegram(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  await wajibMasukApi();
  const token = String(form.get("token") ?? "").trim();
  if (!formatTokenValid(token)) return { ok: false, pesan: "Format token tidak sesuai. Token berbentuk angka, titik dua, lalu deretan huruf, misalnya 123456789:ABCdef..." };
  let info: { ok: boolean; result?: { username: string; first_name: string }; description?: string };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    info = await res.json();
  } catch {
    return { ok: false, pesan: "Tidak dapat menghubungi Telegram. Periksa koneksi internet lalu coba lagi." };
  }
  if (!info.ok || !info.result) return { ok: false, pesan: "Token ditolak Telegram. Salin ulang token dari @BotFather." };
  setSetting("telegram_bot_token", token);
  setSetting("telegram_bot_username", info.result.username);
  setSetting("telegram_bot_nama", info.result.first_name);
  setSetting("telegram_status", JSON.stringify({ ok: true, pesan: `Tersambung sebagai @${info.result.username}` }));
  revalidatePath("/", "layout");
  return { ok: true, pesan: `Telegram tersambung: ${info.result.first_name} (@${info.result.username}). Pekerja latar mulai menerima pesan dalam beberapa detik.` };
}

export async function aksiPutuskanTelegram() {
  await wajibMasukApi();
  for (const k of ["telegram_bot_token", "telegram_bot_username", "telegram_bot_nama", "telegram_owner_chat_id", "telegram_owner_nama", "telegram_owner_balas_lead"]) setSetting(k, null);
  setSetting("telegram_status", JSON.stringify({ ok: false, pesan: "Telegram diputuskan." }));
  revalidatePath("/", "layout");
}

export async function aksiKodePemilikBaru() {
  await wajibMasukApi();
  setSetting("telegram_owner_link_code", kodePemilikBaru());
  revalidatePath("/pengaturan");
}

export async function aksiTeruskanChat() {
  await wajibMasukApi();
  setSetting("telegram_teruskan_chat", getSetting("telegram_teruskan_chat") === "0" ? "1" : "0");
  revalidatePath("/pengaturan");
}
