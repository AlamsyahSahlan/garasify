import { PAKET, masaAktifBaru, type KodePaket } from "@/lib/paket";
import { formatRupiah } from "@/lib/format";
import { formatTanggal } from "@/lib/waktu";
import { NAMA_APLIKASI } from "@/lib/merek";
import { getDb, getSetelan, sekarangIso, transaksi, type Db } from "@/server/db";
import { ambilShowroom, antrekanJob } from "@/server/repo";

export type StatusPembayaran = "menunggu_konfirmasi" | "disetujui" | "ditolak";

export type Pembayaran = {
  id: number; showroom_id: number; user_id: number | null; paket: KodePaket; jumlah: number; metode: string; bukti_path: string;
  catatan: string | null; status: StatusPembayaran; alasan: string | null; dibuat_pada: string; diputuskan_pada: string | null;
};

export type PembayaranLengkap = Pembayaran & { nama_showroom: string; slug: string; email_pengirim: string | null };

export const LABEL_STATUS_BAYAR: Record<StatusPembayaran, string> = {
  menunggu_konfirmasi: "Menunggu konfirmasi", disetujui: "Disetujui", ditolak: "Ditolak",
};

/** Instruksi pembayaran dari .env.local (transfer bank dan/atau kode QRIS). */
export function infoRekening() {
  const env = (k: string) => process.env[k]?.trim() || null;
  return {
    bank: env("KEMUDI_BAYAR_BANK") ?? "BCA",
    rekening: env("KEMUDI_BAYAR_REKENING") ?? "1234567890",
    atasNama: env("KEMUDI_BAYAR_ATAS_NAMA") ?? `PT ${NAMA_APLIKASI} Indonesia`,
    /** Isi teks QRIS (dari aplikasi bank/merchant) untuk dibuatkan kode QR. */
    qris: env("KEMUDI_BAYAR_QRIS"),
    contoh: !env("KEMUDI_BAYAR_REKENING"),
  };
}

type Hasil = { ok: true; pesan: string; id?: number } | { ok: false; pesan: string };

export function pembayaranShowroom(sid: number, db: Db = getDb()): Pembayaran[] {
  return db.prepare("SELECT * FROM pembayaran WHERE showroom_id = ? ORDER BY id DESC LIMIT 20").all(sid) as Pembayaran[];
}

export function ajukanPembayaran(sid: number, userId: number, paket: KodePaket, buktiPath: string, catatan: string | null, db: Db = getDb()): Hasil {
  if (paket === "gratis") return { ok: false, pesan: "Paket Gratis tidak perlu dibayar." };
  const menunggu = db.prepare("SELECT 1 FROM pembayaran WHERE showroom_id = ? AND status = 'menunggu_konfirmasi'").get(sid);
  if (menunggu) return { ok: false, pesan: "Masih ada bukti bayar yang menunggu konfirmasi. Tunggu hasilnya sebelum mengirim lagi." };
  const hasil = db.prepare(`INSERT INTO pembayaran(showroom_id, user_id, paket, jumlah, metode, bukti_path, catatan, status, dibuat_pada)
    VALUES (?, ?, ?, ?, 'transfer', ?, ?, 'menunggu_konfirmasi', ?)`).run(sid, userId, paket, PAKET[paket].harga, buktiPath, catatan, sekarangIso());
  return {
    ok: true, id: Number(hasil.lastInsertRowid),
    pesan: `Bukti bayar Paket ${PAKET[paket].nama} (${formatRupiah(PAKET[paket].harga)}) terkirim. Paket aktif setelah dikonfirmasi pengelola ${NAMA_APLIKASI}.`,
  };
}

export function daftarPembayaranAdmin(status?: StatusPembayaran, db: Db = getDb()): PembayaranLengkap[] {
  const syarat = status ? "WHERE p.status = ?" : "";
  return (db.prepare(`SELECT p.*, s.nama AS nama_showroom, s.slug, u.email AS email_pengirim FROM pembayaran p
    JOIN showroom s ON s.id = p.showroom_id LEFT JOIN users u ON u.id = p.user_id ${syarat}
    ORDER BY p.status = 'menunggu_konfirmasi' DESC, p.id DESC LIMIT 100`).all(...(status ? [status] : [])) as PembayaranLengkap[]).map((p) => ({ ...p }));
}

function beriTahuPemilik(sid: number, teks: string, db: Db) {
  if (getSetelan(sid, "telegram_owner_chat_id", db)) antrekanJob(sid, "kirim_pemilik", { teks }, db);
}

/** Pengelola menyetujui bukti bayar: paket langsung aktif 30 hari (diperpanjang bila paket yang sama masih aktif). */
export function setujuiPembayaran(id: number, db: Db = getDb(), sekarang = Date.now()): Hasil {
  const hasil = transaksi(db, (): Hasil => {
    const p = db.prepare("SELECT * FROM pembayaran WHERE id = ?").get(id) as Pembayaran | undefined;
    if (!p) return { ok: false, pesan: `Pembayaran #${id} tidak ditemukan.` };
    if (p.status !== "menunggu_konfirmasi") return { ok: false, pesan: `Pembayaran #${id} sudah ${LABEL_STATUS_BAYAR[p.status].toLowerCase()}.` };
    const showroom = ambilShowroom(p.showroom_id, db);
    const masa = masaAktifBaru(showroom, p.paket, sekarang);
    db.prepare("UPDATE showroom SET paket = ?, paket_mulai = ?, paket_berakhir = ? WHERE id = ?").run(p.paket, masa.mulai, masa.berakhir, p.showroom_id);
    db.prepare("UPDATE pembayaran SET status = 'disetujui', diputuskan_pada = ? WHERE id = ?").run(new Date(sekarang).toISOString(), id);
    const sampai = formatTanggal(masa.berakhir, { zona: showroom.zona_waktu });
    beriTahuPemilik(p.showroom_id, `Pembayaran Paket ${PAKET[p.paket].nama} sudah dikonfirmasi. Paket aktif sampai ${sampai}. Terima kasih.`, db);
    return { ok: true, pesan: `Paket ${PAKET[p.paket].nama} untuk ${showroom.nama} aktif sampai ${sampai}.` };
  });
  return hasil;
}

export function tolakPembayaran(id: number, alasan: string, db: Db = getDb()): Hasil {
  const bersih = alasan.trim().slice(0, 300);
  if (bersih.length < 3) return { ok: false, pesan: "Tuliskan alasan penolakan." };
  const p = db.prepare("SELECT * FROM pembayaran WHERE id = ?").get(id) as Pembayaran | undefined;
  if (!p) return { ok: false, pesan: `Pembayaran #${id} tidak ditemukan.` };
  if (p.status !== "menunggu_konfirmasi") return { ok: false, pesan: `Pembayaran #${id} sudah ${LABEL_STATUS_BAYAR[p.status].toLowerCase()}.` };
  db.prepare("UPDATE pembayaran SET status = 'ditolak', alasan = ?, diputuskan_pada = ? WHERE id = ?").run(bersih, sekarangIso(), id);
  beriTahuPemilik(p.showroom_id, `Bukti bayar Paket ${PAKET[p.paket].nama} ditolak. Alasan: ${bersih}. Silakan kirim ulang dari menu Langganan.`, db);
  return { ok: true, pesan: `Pembayaran #${id} ditolak.` };
}
