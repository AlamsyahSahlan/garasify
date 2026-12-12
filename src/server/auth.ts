import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { NAMA_APLIKASI } from "@/lib/merek";
import { kodePemilikBaru } from "@/lib/telegram-aturan";
import type { Peran, StatusAkun } from "@/lib/types";
import { teksJamBuka, ZONA_BAWAAN, zonaValid } from "@/lib/waktu";
import { getDb, getSetelan, getSetting, pindahkanSetelanLama, sekarangIso, setSetelan, transaksi, type Db } from "@/server/db";
import { batasKaryawan } from "@/server/kuota";
import { antrekanJob } from "@/server/repo";

export const NAMA_COOKIE = "kemudi_sesi";
export const UMUR_SESI_DETIK = 7 * 24 * 60 * 60;
export const LAMA_KODE_RESET_MENIT = 10;
const MAKS_PERCOBAAN_KODE = 5;
const MAKS_PERMINTAAN_KODE = 3;

export function hashSandi(sandi: string): string {
  const garam = randomBytes(16);
  const hasil = scryptSync(sandi, garam, 32);
  return `scrypt$${garam.toString("hex")}$${hasil.toString("hex")}`;
}

export function cocokSandi(sandi: string, simpanan: string): boolean {
  const [jenis, garam, hash] = simpanan.split("$");
  if (jenis !== "scrypt" || !garam || !hash) return false;
  const hasil = scryptSync(sandi, Buffer.from(garam, "hex"), 32);
  const target = Buffer.from(hash, "hex");
  return target.length === hasil.length && timingSafeEqual(hasil, target);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export type Pengguna = { id: number; email: string; nama: string; showroom_id: number; peran: Peran; status: StatusAkun };

type BarisUser = Pengguna & { password_hash: string; showroom_id: number | null };

export function adaAkun(db: Db = getDb()): boolean {
  return !!db.prepare("SELECT 1 FROM users LIMIT 1").get();
}

export function slugDari(nama: string): string {
  return nama.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "showroom";
}

/** Slug showroom unik: "jaya-mobil", lalu "jaya-mobil-2", dan seterusnya. */
export function slugUnik(nama: string, db: Db = getDb()): string {
  const dasar = slugDari(nama);
  for (let i = 1; ; i++) {
    const slug = i === 1 ? dasar : `${dasar}-${i}`;
    if (!db.prepare("SELECT 1 FROM showroom WHERE slug = ?").get(slug)) return slug;
  }
}

export type DataDaftar = {
  nama: string; email: string; sandi: string;
  showroom: { nama: string; nomor_telepon: string; alamat: string; kota: string; zona_waktu?: string };
};

/** Pendaftaran selalu terbuka: setiap pendaftar membuat showroom baru dan menjadi pemiliknya (Paket Gratis). */
export function daftarAkun(d: DataDaftar, db: Db = getDb()): { ok: true; token: string; showroomId: number } | { ok: false; pesan: string } {
  const email = d.email.trim().toLowerCase();
  const s = d.showroom;
  const zona = zonaValid(s.zona_waktu) ? s.zona_waktu : ZONA_BAWAAN;
  const hasil = transaksi(db, () => {
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) return null;
    const pertama = !db.prepare("SELECT 1 FROM showroom LIMIT 1").get();
    const waktu = sekarangIso();
    const baru = db.prepare(`INSERT INTO showroom(nama, slug, nomor_telepon, alamat, kota, jam_buka, zona_waktu, paket, dibuat_pada)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'gratis', ?)`).run(s.nama, slugUnik(s.nama, db), s.nomor_telepon, s.alamat, s.kota, teksJamBuka(8, 17, zona), zona, waktu);
    const sid = Number(baru.lastInsertRowid);
    // Bot Telegram yang tersimpan sejak versi satu-showroom dipakai oleh showroom pertama.
    if (pertama && getSetting("telegram_bot_token", db)) pindahkanSetelanLama(sid, db);
    if (!getSetelan(sid, "telegram_owner_link_code", db)) setSetelan(sid, "telegram_owner_link_code", kodePemilikBaru(), db);
    db.prepare("INSERT INTO users(email, nama, password_hash, showroom_id, peran, status, dibuat_pada) VALUES (?, ?, ?, ?, 'pemilik', 'aktif', ?)")
      .run(email, d.nama.trim(), hashSandi(d.sandi), sid, waktu);
    return sid;
  });
  if (!hasil) return { ok: false, pesan: "Email ini sudah terdaftar. Silakan masuk, atau pakai email lain." };
  return { ok: true, token: masuk(email, d.sandi, db)!, showroomId: hasil };
}

function ambilUserEmail(email: string, db: Db): BarisUser | undefined {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase()) as BarisUser | undefined;
}

/** Alasan gagal masuk yang aman ditampilkan (tidak membocorkan apakah email terdaftar, kecuali akun nonaktif). */
export function alasanGagalMasuk(email: string, sandi: string, db: Db = getDb()): string {
  const user = ambilUserEmail(email, db);
  if (user && user.status === "nonaktif" && cocokSandi(sandi, user.password_hash)) return "Akun Anda sedang dinonaktifkan oleh pemilik showroom.";
  return "Email atau kata sandi salah.";
}

export function masuk(email: string, sandi: string, db: Db = getDb()): string | null {
  const user = ambilUserEmail(email, db);
  if (!user || user.status !== "aktif" || !user.showroom_id || !cocokSandi(sandi, user.password_hash)) return null;
  const token = randomBytes(32).toString("base64url");
  const kedaluwarsa = new Date(Date.now() + UMUR_SESI_DETIK * 1000).toISOString();
  db.prepare("DELETE FROM sessions WHERE kedaluwarsa < ?").run(new Date().toISOString());
  db.prepare("INSERT INTO sessions(token_hash, user_id, kedaluwarsa) VALUES (?, ?, ?)").run(hashToken(token), user.id, kedaluwarsa);
  return token;
}

export function penggunaDariToken(token: string | undefined | null, db: Db = getDb()): Pengguna | null {
  if (!token || token.length > 100) return null;
  const row = db.prepare(`SELECT u.id, u.email, u.nama, u.showroom_id, u.peran, u.status FROM sessions s
    JOIN users u ON u.id = s.user_id JOIN showroom r ON r.id = u.showroom_id
    WHERE s.token_hash = ? AND s.kedaluwarsa > ? AND u.status = 'aktif'`).get(hashToken(token), new Date().toISOString()) as Pengguna | undefined;
  return row ? { ...row } : null;
}

export function keluar(token: string | undefined, db: Db = getDb()) {
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

type Hasil = { ok: true; pesan: string } | { ok: false; pesan: string };

/** Ganti kata sandi dari Pengaturan: wajib kata sandi lama. Sesi lain milik akun ini ikut dikeluarkan. */
export function gantiSandi(userId: number, lama: string, baru: string, db: Db = getDb(), tokenSekarang?: string): Hasil {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as BarisUser | undefined;
  if (!user || !cocokSandi(lama, user.password_hash)) return { ok: false, pesan: "Kata sandi lama salah." };
  if (baru.length < 6) return { ok: false, pesan: "Kata sandi baru minimal 6 karakter." };
  if (lama === baru) return { ok: false, pesan: "Kata sandi baru harus berbeda dari kata sandi lama." };
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashSandi(baru), userId);
  if (tokenSekarang) db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(userId, hashToken(tokenSekarang));
  else db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  return { ok: true, pesan: "Kata sandi berhasil diganti." };
}

export type AkunShowroom = { id: number; email: string; nama: string; peran: Peran; status: StatusAkun; dibuat_pada: string | null };

export function daftarAkunShowroom(sid: number, db: Db = getDb()): AkunShowroom[] {
  return db.prepare("SELECT id, email, nama, peran, status, dibuat_pada FROM users WHERE showroom_id = ? ORDER BY peran = 'karyawan', id")
    .all(sid) as AkunShowroom[];
}

/** Pemilik menambah akun karyawan/penjual. Jumlahnya dibatasi paket aktif showroom. */
export function tambahKaryawan(sid: number, d: { nama: string; email: string; sandi: string }, db: Db = getDb()): Hasil {
  const email = d.email.trim().toLowerCase();
  return transaksi(db, (): Hasil => {
    const batas = batasKaryawan(sid, db);
    if (batas.terpakai >= batas.maks) {
      return { ok: false, pesan: batas.maks === 0
        ? `Paket ${batas.namaPaket} tidak termasuk akun karyawan. Naikkan ke Starter (2 akun) atau Pro (10 akun) di menu Langganan.`
        : `Batas akun karyawan Paket ${batas.namaPaket} sudah tercapai (${batas.terpakai} dari ${batas.maks}). Hapus akun lama atau naikkan paket.` };
    }
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) return { ok: false, pesan: "Email ini sudah dipakai akun lain." };
    db.prepare("INSERT INTO users(email, nama, password_hash, showroom_id, peran, status, dibuat_pada) VALUES (?, ?, ?, ?, 'karyawan', 'aktif', ?)")
      .run(email, d.nama.trim(), hashSandi(d.sandi), sid, sekarangIso());
    return { ok: true, pesan: `Akun karyawan ${d.nama.trim()} dibuat. Karyawan bisa masuk dengan email ${email}.` };
  });
}

function ambilKaryawan(sid: number, userId: number, db: Db) {
  return db.prepare("SELECT * FROM users WHERE id = ? AND showroom_id = ?").get(userId, sid) as BarisUser | undefined;
}

/** Hanya akun karyawan di showroom yang sama yang bisa diaktifkan/dinonaktifkan. Akun pemilik dilindungi. */
export function ubahStatusKaryawan(sid: number, userId: number, status: StatusAkun, db: Db = getDb()): Hasil {
  const user = ambilKaryawan(sid, userId, db);
  if (!user) return { ok: false, pesan: "Akun tidak ditemukan." };
  if (user.peran === "pemilik") return { ok: false, pesan: "Akun pemilik tidak bisa dinonaktifkan." };
  db.prepare("UPDATE users SET status = ? WHERE id = ?").run(status, userId);
  if (status === "nonaktif") db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  return { ok: true, pesan: status === "aktif" ? `${user.nama} diaktifkan kembali.` : `${user.nama} dinonaktifkan dan langsung dikeluarkan.` };
}

export function hapusKaryawan(sid: number, userId: number, db: Db = getDb()): Hasil {
  const user = ambilKaryawan(sid, userId, db);
  if (!user) return { ok: false, pesan: "Akun tidak ditemukan." };
  if (user.peran === "pemilik") return { ok: false, pesan: "Akun pemilik tidak bisa dihapus." };
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  db.prepare("DELETE FROM reset_sandi WHERE user_id = ?").run(userId);
  db.prepare("DELETE FROM users WHERE id = ?").run(userId);
  return { ok: true, pesan: `Akun ${user.nama} dihapus.` };
}

function hashKode(userId: number, kode: string) {
  return createHash("sha256").update(`${userId}:${kode}`).digest("hex");
}

/**
 * Lupa kata sandi: kode 6 digit dikirim ke akun Telegram pemilik showroom yang tertaut.
 * Mengembalikan terkirim=false bila email tidak dikenal atau Telegram belum tertaut (pesan ke pengguna tetap sama).
 */
export function mintaKodeReset(email: string, db: Db = getDb(), sekarang = Date.now()): { terkirim: boolean; kode?: string } {
  const user = ambilUserEmail(email, db);
  if (!user?.showroom_id || user.status !== "aktif") return { terkirim: false };
  const sid = user.showroom_id;
  if (!getSetelan(sid, "telegram_owner_chat_id", db) || !getSetelan(sid, "telegram_bot_token", db)) return { terkirim: false };
  const sejak = new Date(sekarang - 15 * 60_000).toISOString();
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM reset_sandi WHERE user_id = ? AND dibuat_pada >= ?").get(user.id, sejak) as { n: number };
  if (n >= MAKS_PERMINTAAN_KODE) return { terkirim: false };
  const kode = String(randomInt(0, 1_000_000)).padStart(6, "0");
  db.prepare("UPDATE reset_sandi SET dipakai = 1 WHERE user_id = ? AND dipakai = 0").run(user.id);
  db.prepare("INSERT INTO reset_sandi(user_id, kode_hash, kedaluwarsa, dibuat_pada) VALUES (?, ?, ?, ?)")
    .run(user.id, hashKode(user.id, kode), new Date(sekarang + LAMA_KODE_RESET_MENIT * 60_000).toISOString(), new Date(sekarang).toISOString());
  antrekanJob(sid, "kirim_pemilik", {
    teks: `Kode reset kata sandi ${NAMA_APLIKASI} untuk akun ${user.nama} (${user.email}): ${kode}\n\n` +
      `Kode berlaku ${LAMA_KODE_RESET_MENIT} menit. Jangan bagikan kode ini kepada orang lain. Abaikan pesan ini bila tidak ada yang meminta reset.`,
  }, db);
  return { terkirim: true, kode };
}

export function resetDenganKode(email: string, kode: string, sandiBaru: string, db: Db = getDb(), sekarang = Date.now()): Hasil {
  const gagal: Hasil = { ok: false, pesan: "Kode salah atau sudah kedaluwarsa. Minta kode baru." };
  const user = ambilUserEmail(email, db);
  if (!user) return gagal;
  const baris = db.prepare("SELECT * FROM reset_sandi WHERE user_id = ? AND dipakai = 0 ORDER BY id DESC LIMIT 1").get(user.id) as
    { id: number; kode_hash: string; kedaluwarsa: string; percobaan: number } | undefined;
  if (!baris || Date.parse(baris.kedaluwarsa) <= sekarang || baris.percobaan >= MAKS_PERCOBAAN_KODE) return gagal;
  const cocok = timingSafeEqual(Buffer.from(baris.kode_hash, "hex"), Buffer.from(hashKode(user.id, kode.trim()), "hex"));
  if (!cocok) {
    db.prepare("UPDATE reset_sandi SET percobaan = percobaan + 1 WHERE id = ?").run(baris.id);
    return gagal;
  }
  if (sandiBaru.length < 6) return { ok: false, pesan: "Kata sandi baru minimal 6 karakter." };
  db.prepare("UPDATE reset_sandi SET dipakai = 1 WHERE id = ?").run(baris.id);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashSandi(sandiBaru), user.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
  return { ok: true, pesan: "Kata sandi sudah diganti. Silakan masuk dengan kata sandi baru." };
}

/** Kata sandi sementara yang mudah dibacakan: tanpa huruf/angka yang mirip (0/O, 1/l/I). */
export function sandiSementara(): string {
  const huruf = "abcdefghjkmnpqrstuvwxyz";
  const kata = Array.from({ length: 4 }, () => huruf[randomInt(0, huruf.length)]).join("");
  return `Mobil-${kata}${randomInt(2000, 9999)}`;
}

/** Pemilik membuat kata sandi baru untuk karyawannya yang lupa. Karyawan langsung dikeluarkan dari semua perangkat. */
export function aturUlangSandiKaryawan(sid: number, userId: number, db: Db = getDb()): Hasil & { sandi?: string } {
  const user = ambilKaryawan(sid, userId, db);
  if (!user || user.peran === "pemilik") return { ok: false, pesan: "Akun karyawan tidak ditemukan." };
  const sandi = sandiSementara();
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashSandi(sandi), userId);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  return { ok: true, sandi, pesan: `Kata sandi baru ${user.nama}: ${sandi}. Berikan kepada ${user.nama}, lalu minta ia menggantinya di menu Pengaturan.` };
}

/** Cadangan lewat terminal (npm run reset-sandi) atau halaman admin bila Telegram pemilik belum tertaut. */
export function resetSandiLangsung(email: string, sandiBaru: string, db: Db = getDb()): Hasil {
  const user = ambilUserEmail(email, db);
  if (!user) return { ok: false, pesan: `Akun dengan email ${email} tidak ditemukan.` };
  if (sandiBaru.length < 6) return { ok: false, pesan: "Kata sandi baru minimal 6 karakter." };
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashSandi(sandiBaru), user.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
  return { ok: true, pesan: `Kata sandi ${user.nama} (${user.email}) sudah diganti.` };
}
