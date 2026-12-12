"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AGEN } from "@/lib/agen";
import { formatTokenValid, kodePemilikBaru } from "@/lib/telegram-aturan";
import { teksJamBuka, zonaValid } from "@/lib/waktu";
import { COOKIE_ADMIN, cocokKunciAdmin, adminMasuk, kunciAdmin, tandaAdmin, UMUR_SESI_ADMIN_DETIK } from "@/server/admin";
import { perbaruiStatusMobil } from "@/agents/antrean";
import {
  alasanGagalMasuk, aturUlangSandiKaryawan, daftarAkun, gantiSandi, hapusKaryawan, keluar, masuk, mintaKodeReset, NAMA_COOKIE, resetDenganKode,
  resetSandiLangsung, sandiSementara, tambahKaryawan, ubahStatusKaryawan, UMUR_SESI_DETIK, type Pengguna,
} from "@/server/auth";
import { getDb, getSetelan, setSetelan } from "@/server/db";
import { tambahJadwalManual, ubahJadwal } from "@/server/jadwal";
import { antrekanVideo } from "@/server/kuota";
import { setujuiPembayaran, tolakPembayaran } from "@/server/langganan";
import { dataMobilSchema, hapusMediaMobil, hapusMobil, pesanGalatMobil, ubahMobil } from "@/server/mobil";
import { koordinatDariIsian } from "@/server/peta";
import { antrekanJob, catatAktivitas, leadShowroom, mediaMobil, mobilShowroom, perbaruiLead, simpanPesanKeluar } from "@/server/repo";
import { antrekanVideoContoh, isiMobilContoh, MOBIL_CONTOH_DAFTAR } from "@/server/seed";
import { AksesDitolak, tokenSaatIni, wajibMasukApi, wajibPemilikApi } from "@/server/sesi";
import { gunakanVersi, mintaRevisi, pengaturanAktif } from "@/server/video-versi";
import {
  bersihkanPengaturan, GAYA_WARNA_VIDEO, hapusLabel, klipEfektif, namaKlipDari, pengaturanVideoSchema, ringkasPerubahan, samaPengaturan, TRANSISI_VIDEO,
} from "@/lib/pengaturan-video";

export type HasilAksi = { ok: boolean; pesan: string } | null;

const idSchema = z.coerce.number().int().positive().max(1e9);

function setCookieSesi(toko: Awaited<ReturnType<typeof cookies>>, token: string) {
  toko.set(NAMA_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: UMUR_SESI_DETIK, secure: process.env.NODE_ENV === "production" && process.env.KEMUDI_BASE_URL?.startsWith("https") === true });
}

/** Untuk aksi berformulir khusus pemilik: karyawan mendapat pesan, bukan halaman galat. */
async function pemilikAtauPesan(): Promise<Pengguna | { ok: false; pesan: string }> {
  try {
    return await wajibPemilikApi();
  } catch (e) {
    if (e instanceof AksesDitolak) return { ok: false, pesan: e.message };
    throw e;
  }
}

function adalahPengguna(x: Pengguna | { ok: false; pesan: string }): x is Pengguna {
  return "showroom_id" in x;
}

// ---------- Akun ----------

const masukSchema = z.object({ email: z.string().trim().email().max(120), sandi: z.string().min(1).max(200) });

export async function aksiMasuk(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const data = masukSchema.safeParse({ email: form.get("email"), sandi: form.get("sandi") });
  if (!data.success) return { ok: false, pesan: "Isi email dan kata sandi dengan benar." };
  const token = masuk(data.data.email, data.data.sandi);
  if (!token) return { ok: false, pesan: alasanGagalMasuk(data.data.email, data.data.sandi) };
  setCookieSesi(await cookies(), token);
  redirect("/dasbor");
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
  zona_waktu: z.string().refine(zonaValid, "Pilih zona waktu showroom (WIB, WITA, atau WIT)."),
});

export async function aksiDaftar(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const data = daftarSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: data.error.issues[0]?.message ?? "Periksa kembali isian." };
  const d = data.data;
  if (d.sandi !== d.sandi_ulang) return { ok: false, pesan: "Ulangi kata sandi dengan isi yang sama." };
  const db = getDb();
  const hasil = daftarAkun({
    nama: d.nama, email: d.email, sandi: d.sandi,
    showroom: { nama: d.nama_showroom, nomor_telepon: d.nomor_telepon, alamat: d.alamat, kota: d.kota, zona_waktu: d.zona_waktu },
  }, db);
  if (!hasil.ok) return hasil;
  if (form.get("contoh") === "1") {
    isiMobilContoh(hasil.showroomId, db, Date.now(), MOBIL_CONTOH_DAFTAR);
    antrekanVideoContoh(hasil.showroomId, db);
  }
  setCookieSesi(await cookies(), hasil.token);
  redirect("/dasbor");
}

export async function aksiKeluar() {
  const toko = await cookies();
  keluar(toko.get(NAMA_COOKIE)?.value);
  toko.delete(NAMA_COOKIE);
  redirect("/masuk");
}

export type HasilLupa = { ok: boolean; pesan: string; email?: string; selesai?: boolean } | null;

export async function aksiLupaSandi(_: HasilLupa, form: FormData): Promise<HasilLupa> {
  const email = z.string().trim().email().max(120).safeParse(form.get("email"));
  if (!email.success) return { ok: false, pesan: "Isi email akun dengan benar." };
  mintaKodeReset(email.data);
  return {
    ok: true, email: email.data,
    pesan: "Jika email terdaftar dan Telegram pemilik showroom sudah tertaut, kode 6 digit sudah dikirim ke Telegram pemilik. Kode berlaku 10 menit.",
  };
}

const resetSchema = z.object({
  email: z.string().trim().email().max(120),
  kode: z.string().trim().regex(/^\d{6}$/, "Kode terdiri dari 6 angka."),
  sandi: z.string().min(6, "Kata sandi baru minimal 6 karakter.").max(200),
  sandi_ulang: z.string(),
});

export async function aksiResetSandi(_: HasilLupa, form: FormData): Promise<HasilLupa> {
  const data = resetSchema.safeParse(Object.fromEntries(form));
  const email = String(form.get("email") ?? "");
  if (!data.success) return { ok: false, email, pesan: data.error.issues[0]?.message ?? "Periksa kembali isian." };
  if (data.data.sandi !== data.data.sandi_ulang) return { ok: false, email, pesan: "Ulangi kata sandi baru dengan isi yang sama." };
  const hasil = resetDenganKode(data.data.email, data.data.kode, data.data.sandi);
  return { ...hasil, email, selesai: hasil.ok };
}

const gantiSandiSchema = z.object({
  sandi_lama: z.string().min(1, "Isi kata sandi lama.").max(200),
  sandi_baru: z.string().min(6, "Kata sandi baru minimal 6 karakter.").max(200),
  sandi_ulang: z.string(),
});

export async function aksiGantiSandi(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const pengguna = await wajibMasukApi();
  const data = gantiSandiSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: data.error.issues[0]?.message ?? "Periksa kembali isian." };
  if (data.data.sandi_baru !== data.data.sandi_ulang) return { ok: false, pesan: "Konfirmasi kata sandi baru tidak sama." };
  return gantiSandi(pengguna.id, data.data.sandi_lama, data.data.sandi_baru, getDb(), await tokenSaatIni());
}

const karyawanSchema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 huruf.").max(60),
  email: z.string().trim().email("Format email tidak benar.").max(120),
  sandi: z.string().min(6, "Kata sandi minimal 6 karakter.").max(200),
});

export async function aksiTambahKaryawan(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const p = await pemilikAtauPesan();
  if (!adalahPengguna(p)) return p;
  const data = karyawanSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: data.error.issues[0]?.message ?? "Periksa kembali isian." };
  const hasil = tambahKaryawan(p.showroom_id, data.data);
  if (hasil.ok) revalidatePath("/pengaturan");
  return hasil;
}

export async function aksiStatusKaryawan(form: FormData) {
  const p = await wajibPemilikApi();
  ubahStatusKaryawan(p.showroom_id, idSchema.parse(form.get("user_id")), form.get("status") === "aktif" ? "aktif" : "nonaktif");
  revalidatePath("/pengaturan");
}

export async function aksiResetSandiKaryawan(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const p = await pemilikAtauPesan();
  if (!adalahPengguna(p)) return p;
  const id = idSchema.safeParse(form.get("user_id"));
  if (!id.success) return { ok: false, pesan: "Akun tidak ditemukan." };
  const { ok, pesan } = aturUlangSandiKaryawan(p.showroom_id, id.data);
  return { ok, pesan };
}

export async function aksiHapusKaryawan(form: FormData) {
  const p = await wajibPemilikApi();
  hapusKaryawan(p.showroom_id, idSchema.parse(form.get("user_id")));
  revalidatePath("/pengaturan");
}

// ---------- Mobil & iklan ----------

export async function aksiSetujuiAset(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const id = idSchema.parse(form.get("id"));
  const status = z.enum(["disetujui", "ditolak"]).parse(form.get("status"));
  const db = getDb();
  const aset = db.prepare("SELECT a.* FROM ad_assets a JOIN cars c ON c.id = a.car_id WHERE a.id = ? AND c.showroom_id = ?").get(id, sid) as
    { car_id: number; jenis: string; dibuat_pada: string } | undefined;
  if (!aset) return;
  // Setujui/tolak satu paket (video dan teks dari pekerjaan yang sama) sekaligus bila diminta.
  if (form.get("paket") === "1") db.prepare("UPDATE ad_assets SET status = ? WHERE car_id = ? AND dibuat_pada = ?").run(status, aset.car_id, aset.dibuat_pada);
  else db.prepare("UPDATE ad_assets SET status = ? WHERE id = ?").run(status, id);
  db.prepare("UPDATE agent_activity SET status = 'selesai' WHERE showroom_id = ? AND agen = 'rara' AND status = 'menunggu_persetujuan' AND ref_id = ?").run(sid, aset.car_id);
  catatAktivitas(sid, { agen: "rara", aksi: status === "disetujui" ? "disetujui" : "ditolak", ringkasan: `Pemilik ${status === "disetujui" ? "menyetujui" : "menolak"} iklan untuk mobil #${aset.car_id}`, ref_id: aset.car_id });
  revalidatePath(`/mobil/${aset.car_id}`);
}

/** "Buat ulang video" dan perintah video ke Rara: ditolak dengan pesan jelas bila kuota video paket habis. */
export async function aksiBuatUlangVideo(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const car = mobilShowroom(sid, carId);
  if (!car) return { ok: false, pesan: "Mobil tidak ditemukan." };
  const hasil = antrekanVideo(sid, carId);
  revalidatePath(`/mobil/${carId}`);
  revalidatePath("/kantor");
  return hasil.ok ? { ok: true, pesan: `Rara mulai membuat video ${car.merek} ${car.model} ${car.tahun}.` } : hasil;
}

// ---------- Revisi video (Copilot Revisi Video) ----------

/** Perintah revisi bebas dari kolom chat atau tombol perintah cepat. */
export async function aksiRevisiVideo(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const perintah = z.string().trim().min(2).max(500).safeParse(form.get("perintah"));
  if (!perintah.success) return { ok: false, pesan: "Tulis perubahan yang diinginkan (2 sampai 500 huruf)." };
  const hasil = mintaRevisi(sid, carId, { perintah: perintah.data });
  revalidatePath(`/mobil/${carId}`);
  revalidatePath("/kantor");
  return { ok: hasil.ok, pesan: hasil.pesan };
}

const pilihan = <T extends readonly string[]>(daftar: T, nilai: FormDataEntryValue | null, cadangan: T[number]): T[number] =>
  (daftar as readonly string[]).includes(String(nilai)) ? (String(nilai) as T[number]) : cadangan;

/** Panel "Ubah cepat": penjual mengubah pengaturan langsung tanpa chat (tetap divalidasi skema yang sama). */
export async function aksiUbahCepatVideo(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const car = mobilShowroom(sid, carId);
  if (!car) return { ok: false, pesan: "Mobil tidak ditemukan." };
  const sebelum = pengaturanAktif(sid, carId);
  const media = mediaMobil(carId);
  const teksForm = (k: string) => String(form.get(k) ?? "").slice(0, 80);
  const angkaForm = (k: string) => Number(form.get(k));
  const musik = pilihan(["mati", "pelan", "sedang"] as const, form.get("musik"), sebelum.musik.volume);
  const klip = klipEfektif(sebelum.klip, media).map((c, i) => {
    const teks = teksForm(`klip_${c.media_id}_teks`).trim();
    const durasi = String(form.get(`klip_${c.media_id}_durasi`) ?? "").trim();
    const urutan = Number(form.get(`klip_${c.media_id}_urutan`));
    return {
      urutan: Number.isFinite(urutan) && urutan > 0 ? urutan : i + 1, indeks: i,
      klip: {
        media_id: c.media_id,
        durasi: durasi ? Number(durasi.replace(",", ".")) : null,
        sembunyi: form.get(`klip_${c.media_id}_sembunyi`) === "on",
        jenis_teks: teks ? "kustom" as const : c.jenis_teks === "kustom" ? "otomatis" as const : c.jenis_teks,
        teks: teks || null,
      },
    };
  }).sort((a, b) => a.urutan - b.urutan || a.indeks - b.indeks).map((x) => x.klip);
  const calon = pengaturanVideoSchema.safeParse({
    ...sebelum,
    durasi_target: angkaForm("durasi_target"),
    durasi_penutup: angkaForm("durasi_penutup"),
    transisi: pilihan(TRANSISI_VIDEO, form.get("transisi"), sebelum.transisi),
    gaya_warna: pilihan(GAYA_WARNA_VIDEO, form.get("gaya_warna"), sebelum.gaya_warna),
    musik: { aktif: musik !== "mati", volume: musik },
    teks: {
      ...sebelum.teks,
      posisi: pilihan(["atas", "tengah", "bawah"] as const, form.get("teks_posisi"), sebelum.teks.posisi),
      ukuran: pilihan(["sedang", "besar"] as const, form.get("teks_ukuran"), sebelum.teks.ukuran),
      warna: teksForm("teks_warna"),
    },
    pembuka: { aktif: form.get("pembuka_aktif") === "on", teks: teksForm("pembuka_teks").trim() },
    klip,
    penutup: {
      latar: pilihan(["warna", "foto_buram"] as const, form.get("penutup_latar"), sebelum.penutup.latar),
      warna_latar: teksForm("penutup_warna_latar"),
      warna_teks: teksForm("penutup_warna_teks"),
      judul: teksForm("penutup_judul").trim(),
      tampil_telepon: form.get("tampil_telepon") === "on",
      tampil_bot: form.get("tampil_bot") === "on",
      tampil_alamat: form.get("tampil_alamat") === "on",
    },
  });
  if (!calon.success) {
    return { ok: false, pesan: "Periksa isian: durasi video 15–60 detik, durasi klip 2–10 detik, penutup 3–6 detik, dan warna format #RRGGBB." };
  }
  const { pengaturan, peringatan } = bersihkanPengaturan(calon.data, { harga: car.harga, mediaIds: media.map((m) => m.id), sebelum });
  if (samaPengaturan(pengaturan, sebelum) || samaPengaturan(pengaturan, { ...sebelum, klip: klipEfektif(sebelum.klip, media).map(hapusLabel) })) {
    return { ok: false, pesan: "Belum ada yang diubah." };
  }
  const daftar = ringkasPerubahan(sebelum, pengaturan, namaKlipDari(media));
  const hasil = mintaRevisi(sid, carId, {
    perintah: `Ubah cepat: ${daftar.join("; ")}`.slice(0, 500),
    pengaturan,
    ringkasan: [`Baik. ${daftar.join("; ")}.`, ...peringatan].join(" "),
  });
  revalidatePath(`/mobil/${carId}`);
  return { ok: hasil.ok, pesan: hasil.pesan };
}

/** "Gunakan versi ini": versi video lama kembali menjadi video aktif. */
export async function aksiGunakanVersi(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const versi = idSchema.parse(form.get("versi"));
  gunakanVersi(sid, carId, versi);
  revalidatePath(`/mobil/${carId}`);
  redirect(`/mobil/${carId}`);
}

/** Menyimpan gaya video aktif sebagai gaya bawaan showroom untuk video mobil berikutnya. */
export async function aksiSimpanGayaVideo(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  if (!mobilShowroom(sid, carId)) return { ok: false, pesan: "Mobil tidak ditemukan." };
  const hasil = mintaRevisi(sid, carId, { perintah: "Simpan gaya ini untuk video berikutnya" });
  revalidatePath(`/mobil/${carId}`);
  return { ok: hasil.ok, pesan: hasil.ok ? "Gaya video ini disimpan. Rara memakainya otomatis untuk video mobil berikutnya." : hasil.pesan };
}

export async function aksiStatusMobil(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const status = z.enum(["tersedia", "dipesan", "terjual"]).parse(form.get("status"));
  // Pembeli yang memesan/membeli unit ini (opsional): jadwal kunjungannya tidak ikut dibatalkan.
  const pemesan = Number(form.get("lead_id") ?? 0);
  const kecualiLeadId = pemesan > 0 && leadShowroom(sid, pemesan) ? pemesan : null;
  perbaruiStatusMobil(sid, carId, status, { kecualiLeadId });
  revalidatePath(`/mobil/${carId}`);
  revalidatePath("/jadwal");
  revalidatePath("/pembeli");
}

export async function aksiUbahMobil(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  const data = dataMobilSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: pesanGalatMobil(data.error) };
  const hasil = ubahMobil(sid, carId, data.data);
  revalidatePath(`/mobil/${carId}`);
  return hasil;
}

export async function aksiHapusMobil(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const carId = idSchema.parse(form.get("car_id"));
  if (form.get("konfirmasi") !== "HAPUS") return { ok: false, pesan: "Ketik HAPUS (huruf besar) untuk mengonfirmasi." };
  const hasil = await hapusMobil(sid, carId);
  if (!hasil.ok) return hasil;
  revalidatePath("/mobil");
  redirect("/mobil");
}

export async function aksiHapusMedia(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const hasil = await hapusMediaMobil(sid, idSchema.parse(form.get("media_id")));
  if (hasil.ok && hasil.carId) revalidatePath(`/mobil/${hasil.carId}`);
}

// ---------- Pembeli ----------

const balasSchema = z.object({ lead_id: idSchema, isi: z.string().trim().min(1).max(2000) });

export async function aksiBalasManual(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const data = balasSchema.safeParse({ lead_id: form.get("lead_id"), isi: form.get("isi") });
  if (!data.success) return;
  const lead = leadShowroom(sid, data.data.lead_id);
  if (!lead) return;
  simpanPesanKeluar(lead, { pengirim: "pemilik", isi: data.data.isi });
  perbaruiLead(lead.id, { perlu_pemilik: 0, dibaca_pada: new Date().toISOString() });
  revalidatePath("/pembeli");
}

export async function aksiAmbilAlih(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const lead = leadShowroom(sid, idSchema.parse(form.get("lead_id")));
  if (!lead) return;
  const ambil = form.get("mode") === "ambil";
  perbaruiLead(lead.id, { agen_aktif: ambil ? "pemilik" : "dimas", ...(ambil ? {} : { perlu_pemilik: 0 }) });
  catatAktivitas(sid, { agen: "dimas", aksi: ambil ? "diambil_alih" : "diserahkan", ringkasan: ambil ? `Pemilik mengambil alih percakapan dengan ${lead.nama}` : `Percakapan dengan ${lead.nama} diserahkan kembali ke Dimas`, ref_id: lead.id });
  revalidatePath("/pembeli");
}

export async function aksiStatusLead(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const lead = leadShowroom(sid, idSchema.parse(form.get("lead_id")));
  if (!lead) return;
  const status = z.enum(["baru", "tertarik", "dijadwalkan", "datang", "membeli", "batal", "tidak_aktif"]).parse(form.get("status"));
  perbaruiLead(lead.id, { status, ...(status === "tertarik" ? { jumlah_pengingat: 0 } : {}) });
  revalidatePath("/pembeli");
}

// ---------- Jadwal ----------

export async function aksiJadwal(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const id = idSchema.parse(form.get("id"));
  const aksi = z.enum(["datang", "batal", "membeli"]).parse(form.get("aksi"));
  const db = getDb();
  const janji = db.prepare("SELECT * FROM appointments WHERE id = ? AND showroom_id = ?").get(id, sid) as { lead_id: number; car_id: number | null } | undefined;
  if (!janji) return;
  if (aksi === "batal") {
    db.prepare("UPDATE appointments SET status = 'batal' WHERE id = ?").run(id);
    perbaruiLead(janji.lead_id, { status: "batal" });
  } else {
    db.prepare("UPDATE appointments SET status = 'datang' WHERE id = ?").run(id);
    perbaruiLead(janji.lead_id, { status: aksi === "membeli" ? "membeli" : "datang" });
    if (aksi === "membeli" && janji.car_id) perbaruiStatusMobil(sid, janji.car_id, "terjual", { kecualiLeadId: janji.lead_id }, db);
  }
  const lead = leadShowroom(sid, janji.lead_id);
  catatAktivitas(sid, { agen: "sinta", aksi: `jadwal_${aksi}`, ringkasan: `Kunjungan ${lead?.nama}: ${aksi === "datang" ? "sudah datang" : aksi === "batal" ? "dibatalkan" : "membeli mobil"}`, ref_id: janji.lead_id });
  revalidatePath("/jadwal");
}

const jadwalManualSchema = z.object({
  lead_id: z.string().optional(),
  nama: z.string().trim().max(60).optional(),
  telepon: z.string().trim().max(30).optional(),
  car_id: z.string().optional(),
  tanggal: z.string().min(1, "Pilih tanggal kunjungan."),
  jam: z.string().min(1, "Pilih jam kunjungan."),
});

export async function aksiTambahJadwal(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const data = jadwalManualSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: data.error.issues[0]?.message ?? "Periksa kembali isian." };
  const d = data.data;
  const hasil = tambahJadwalManual(sid, {
    lead_id: d.lead_id && d.lead_id !== "baru" ? Number(d.lead_id) : null, nama: d.nama, telepon: d.telepon,
    car_id: d.car_id ? Number(d.car_id) : null, tanggal: d.tanggal, jam: d.jam,
  });
  if (hasil.ok) revalidatePath("/jadwal");
  return hasil;
}

export async function aksiUbahJadwal(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const { showroom_id: sid } = await wajibMasukApi();
  const hasil = ubahJadwal(sid, idSchema.parse(form.get("id")), String(form.get("tanggal") ?? ""), String(form.get("jam") ?? ""));
  if (hasil.ok) revalidatePath("/jadwal");
  return hasil;
}

// ---------- Agen ----------

export async function aksiJalankanSinta() {
  const { showroom_id: sid } = await wajibMasukApi();
  antrekanJob(sid, "sinta", { paksa: true });
  catatAktivitas(sid, { agen: "sinta", aksi: "diminta", ringkasan: "Pemilik menekan Jalankan sekarang", status: "selesai" });
  revalidatePath("/kantor");
}

export async function aksiBuatLaporan() {
  const { showroom_id: sid } = await wajibMasukApi();
  antrekanJob(sid, "lia", {});
  revalidatePath("/laporan");
}

const perintahSchema = z.object({ agen: z.enum(AGEN.map((a) => a.kode) as [string, ...string[]]), teks: z.string().trim().min(2).max(500) });

export async function aksiPerintah(form: FormData) {
  const { showroom_id: sid } = await wajibMasukApi();
  const data = perintahSchema.safeParse({ agen: form.get("agen"), teks: form.get("teks") });
  if (!data.success) return;
  antrekanJob(sid, "perintah", { agen: data.data.agen, teks: data.data.teks });
  revalidatePath("/kantor");
}

// ---------- Pengaturan showroom & Telegram (khusus pemilik) ----------

const pengaturanSchema = z.object({
  nama: z.string().trim().min(2).max(80),
  alamat: z.string().trim().min(5).max(160),
  kota: z.string().trim().min(2).max(60),
  nomor_telepon: z.string().trim().min(5).max(30),
  jam_buka_mulai: z.coerce.number().int().min(0).max(23),
  jam_buka_selesai: z.coerce.number().int().min(1).max(24),
  bunga: z.coerce.number().min(0).max(30),
  batas_pengingat: z.coerce.number().int().min(1).max(10),
  zona_waktu: z.string().refine(zonaValid),
  peta: z.string().max(2000).optional().default(""),
});

export async function aksiSimpanPengaturan(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const p = await pemilikAtauPesan();
  if (!adalahPengguna(p)) return p;
  const data = pengaturanSchema.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, pesan: "Periksa kembali isian. Semua kolom wajib diisi dengan benar." };
  const d = data.data;
  if (d.jam_buka_selesai <= d.jam_buka_mulai + 1) return { ok: false, pesan: "Jam tutup harus setidaknya 2 jam setelah jam buka." };
  const titik = await koordinatDariIsian(d.peta);
  if (titik === "salah") {
    return { ok: false, pesan: "Titik lokasi tidak terbaca. Di Google Maps, tekan lama lokasi showroom, salin angka koordinatnya (contoh: -5.1352, 119.4883), lalu tempel di sini. Tautan Bagikan dari Google Maps juga bisa." };
  }
  getDb().prepare(`UPDATE showroom SET nama = ?, alamat = ?, kota = ?, nomor_telepon = ?, jam_buka = ?, jam_buka_mulai = ?, jam_buka_selesai = ?,
    bunga_flat_per_tahun = ?, batas_pengingat = ?, zona_waktu = ?, lat = ?, lng = ? WHERE id = ?`).run(d.nama, d.alamat, d.kota, d.nomor_telepon,
    teksJamBuka(d.jam_buka_mulai, d.jam_buka_selesai, d.zona_waktu), d.jam_buka_mulai, d.jam_buka_selesai, d.bunga, d.batas_pengingat, d.zona_waktu,
    titik?.lat ?? null, titik?.lng ?? null, p.showroom_id);
  revalidatePath("/", "layout");
  return { ok: true, pesan: titik ? `Pengaturan disimpan. Titik lokasi: ${titik.lat}, ${titik.lng}.` : "Pengaturan disimpan." };
}

export async function aksiSambungkanTelegram(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const p = await pemilikAtauPesan();
  if (!adalahPengguna(p)) return p;
  const sid = p.showroom_id;
  const token = String(form.get("token") ?? "").trim();
  if (!formatTokenValid(token)) return { ok: false, pesan: "Format token tidak sesuai. Token berbentuk angka, titik dua, lalu deretan huruf, misalnya 123456789:ABCdef..." };
  const dipakai = getDb().prepare("SELECT 1 FROM showroom_settings WHERE key = 'telegram_bot_token' AND value = ? AND showroom_id != ?").get(token, sid);
  if (dipakai) return { ok: false, pesan: "Bot ini sudah dipakai showroom lain. Setiap showroom memakai bot sendiri: buat bot baru di @BotFather." };
  let info: { ok: boolean; result?: { username: string; first_name: string }; description?: string };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    info = await res.json();
  } catch {
    return { ok: false, pesan: "Tidak dapat menghubungi Telegram. Periksa koneksi internet lalu coba lagi." };
  }
  if (!info.ok || !info.result) return { ok: false, pesan: "Token ditolak Telegram. Salin ulang token dari @BotFather." };
  setSetelan(sid, "telegram_bot_token", token);
  setSetelan(sid, "telegram_bot_username", info.result.username);
  setSetelan(sid, "telegram_bot_nama", info.result.first_name);
  setSetelan(sid, "telegram_status", JSON.stringify({ ok: true, pesan: `Tersambung sebagai @${info.result.username}` }));
  if (!getSetelan(sid, "telegram_owner_link_code")) setSetelan(sid, "telegram_owner_link_code", kodePemilikBaru());
  revalidatePath("/", "layout");
  return { ok: true, pesan: `Telegram tersambung: ${info.result.first_name} (@${info.result.username}). Pekerja latar mulai menerima pesan dalam beberapa detik.` };
}

export async function aksiPutuskanTelegram() {
  const { showroom_id: sid } = await wajibPemilikApi();
  for (const k of ["telegram_bot_token", "telegram_bot_username", "telegram_bot_nama", "telegram_owner_chat_id", "telegram_owner_nama", "telegram_owner_balas_lead", "telegram_owner_kirim_media"]) setSetelan(sid, k, null);
  setSetelan(sid, "telegram_status", JSON.stringify({ ok: false, pesan: "Telegram diputuskan." }));
  revalidatePath("/", "layout");
}

export async function aksiKodePemilikBaru() {
  const { showroom_id: sid } = await wajibPemilikApi();
  setSetelan(sid, "telegram_owner_link_code", kodePemilikBaru());
  revalidatePath("/pengaturan");
}

export async function aksiTeruskanChat() {
  const { showroom_id: sid } = await wajibPemilikApi();
  setSetelan(sid, "telegram_teruskan_chat", getSetelan(sid, "telegram_teruskan_chat") === "0" ? "1" : "0");
  revalidatePath("/pengaturan");
}

// ---------- Pengelola aplikasi (admin) ----------

export async function aksiMasukAdmin(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  if (!kunciAdmin()) return { ok: false, pesan: "Kunci admin belum diatur. Isi KEMUDI_ADMIN_KUNCI (minimal 8 karakter) di .env.local lalu jalankan ulang." };
  if (!cocokKunciAdmin(String(form.get("kunci") ?? ""))) return { ok: false, pesan: "Kunci admin salah." };
  (await cookies()).set(COOKIE_ADMIN, tandaAdmin()!, { httpOnly: true, sameSite: "lax", path: "/", maxAge: UMUR_SESI_ADMIN_DETIK });
  redirect("/admin");
}

export async function aksiKeluarAdmin() {
  (await cookies()).delete(COOKIE_ADMIN);
  redirect("/admin");
}

export async function aksiAdminResetSandi(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  if (!(await adminMasuk())) return { ok: false, pesan: "Sesi admin berakhir. Masuk lagi dengan kunci admin." };
  const email = z.string().trim().email().max(120).safeParse(form.get("email"));
  if (!email.success) return { ok: false, pesan: "Isi email akun dengan benar." };
  const sandi = sandiSementara();
  const hasil = resetSandiLangsung(email.data, sandi);
  return hasil.ok ? { ok: true, pesan: `${hasil.pesan} Kata sandi sementara: ${sandi}. Sampaikan kepada pemilik akun dan minta ia menggantinya.` } : hasil;
}

export async function aksiPutuskanPembayaran(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  if (!(await adminMasuk())) return { ok: false, pesan: "Sesi admin berakhir. Masuk lagi dengan kunci admin." };
  const id = idSchema.parse(form.get("id"));
  const hasil = form.get("keputusan") === "setujui" ? setujuiPembayaran(id) : tolakPembayaran(id, String(form.get("alasan") ?? ""));
  revalidatePath("/admin");
  return hasil;
}
