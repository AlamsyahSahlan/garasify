import { ambilGaya, bacaDataVersi, bacaGaya, type DataVersi, type GayaVideo, HANYA_SIMPAN_GAYA, pengaturanAwal, type PengaturanVideo, pengaturanVideoSchema } from "@/lib/pengaturan-video";
import type { AdAsset } from "@/lib/types";
import { getDb, getSetelan, sekarangIso, setSetelan, transaksi, type Db } from "@/server/db";
import { cekKuotaVideo, jobVideoAktif } from "@/server/kuota";
import { ambilShowroom, catatAktivitas, mediaMobil, mobilShowroom } from "@/server/repo";

/** Revisi gratis per mobil yang tidak mengurangi kuota video bulanan paket. */
export const BATAS_REVISI_GRATIS = 3;
export const KUNCI_GAYA = "gaya_video";

export type VersiVideo = {
  versi: number;
  dibuat_pada: string;
  status: AdAsset["status"];
  tegak?: AdAsset;
  mendatar?: AdAsset;
  teks: AdAsset[];
  data: DataVersi | null;
};

/** Semua versi video iklan mobil (terbaru dulu). Satu versi = paket video + teks dari satu pekerjaan Rara. */
export function daftarVersi(carId: number, db: Db = getDb()): VersiVideo[] {
  const rows = db.prepare("SELECT * FROM ad_assets WHERE car_id = ? ORDER BY dibuat_pada, id").all(carId) as AdAsset[];
  const grup = new Map<string, AdAsset[]>();
  for (const r of rows) grup.set(r.dibuat_pada, [...(grup.get(r.dibuat_pada) ?? []), r]);
  const hasil: VersiVideo[] = [];
  let ke = 0;
  for (const [dibuat_pada, aset] of grup) {
    ke++;
    const tegak = aset.find((a) => a.jenis === "video_tegak");
    const mendatar = aset.find((a) => a.jenis === "video_mendatar");
    hasil.push({
      versi: aset.find((a) => a.versi != null)?.versi ?? ke,
      dibuat_pada,
      status: (tegak ?? aset[0]).status,
      tegak, mendatar,
      teks: aset.filter((a) => a.jenis.startsWith("teks_")),
      data: bacaDataVersi(tegak?.pengaturan_json ?? mendatar?.pengaturan_json),
    });
  }
  return hasil.reverse();
}

/** Versi yang tampil di halaman mobil: versi terbaru yang tidak ditolak (bisa draf), atau versi terbaru bila semua ditolak. */
export function versiAktif(carId: number, db: Db = getDb()): VersiVideo | undefined {
  const daftar = daftarVersi(carId, db).filter((v) => v.tegak || v.mendatar);
  return daftar.find((v) => v.status !== "ditolak") ?? daftar[0];
}

/** Versi yang dikirim Dimas ke pembeli: versi terbaru yang sudah disetujui. */
export function versiPembeli(carId: number, db: Db = getDb()): VersiVideo | undefined {
  return daftarVersi(carId, db).find((v) => v.status === "disetujui" && v.tegak);
}

/** Gaya favorit showroom yang otomatis dipakai Rara untuk video mobil berikutnya. */
export function gayaShowroom(sid: number, db: Db = getDb()): GayaVideo | null {
  return bacaGaya(getSetelan(sid, KUNCI_GAYA, db));
}

export function simpanGayaShowroom(sid: number, p: PengaturanVideo, db: Db = getDb()): GayaVideo {
  const gaya = ambilGaya(pengaturanVideoSchema.parse(p));
  setSetelan(sid, KUNCI_GAYA, JSON.stringify(gaya), db);
  catatAktivitas(sid, { agen: "rara", aksi: "simpan_gaya", ringkasan: "Gaya video disimpan sebagai gaya bawaan showroom untuk video berikutnya" }, db);
  return gaya;
}

/** Pengaturan video versi yang sedang aktif (versi lama tanpa data memakai bawaan showroom). */
export function pengaturanAktif(sid: number, carId: number, db: Db = getDb()): PengaturanVideo {
  const v = versiAktif(carId, db);
  return v?.data?.pengaturan ?? pengaturanAwal(ambilShowroom(sid, db).warna_utama, gayaShowroom(sid, db));
}

export type PaketVersi = {
  sid: number; carId: number; status: "draf" | "disetujui"; waktu: string;
  videoTegak: string; videoMendatar: string;
  teks: { olx: string; facebook: string; instagram: string; telegram: string };
  data: DataVersi;
};

/** Menyimpan satu versi baru (video tegak, mendatar, dan 4 teks) tanpa menghapus versi sebelumnya. */
export function simpanVersi(v: PaketVersi, db: Db = getDb()): number {
  const { n } = db.prepare("SELECT COALESCE(MAX(versi), 0) + 1 AS n FROM ad_assets WHERE car_id = ?").get(v.carId) as { n: number };
  const json = JSON.stringify(v.data);
  const simpan = db.prepare("INSERT INTO ad_assets(showroom_id, car_id, jenis, path_atau_isi, status, dibuat_pada, versi, pengaturan_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  simpan.run(v.sid, v.carId, "video_tegak", v.videoTegak, v.status, v.waktu, n, json);
  simpan.run(v.sid, v.carId, "video_mendatar", v.videoMendatar, v.status, v.waktu, n, json);
  simpan.run(v.sid, v.carId, "teks_olx", v.teks.olx, v.status, v.waktu, n, null);
  simpan.run(v.sid, v.carId, "teks_facebook", v.teks.facebook, v.status, v.waktu, n, null);
  simpan.run(v.sid, v.carId, "teks_instagram", v.teks.instagram, v.status, v.waktu, n, null);
  simpan.run(v.sid, v.carId, "teks_telegram", v.teks.telegram, v.status, v.waktu, n, null);
  return n;
}

export type Hasil = { ok: true; pesan: string } | { ok: false; pesan: string };

/**
 * "Gunakan versi ini": versi terpilih menjadi video aktif dan disetujui (dikirim Dimas ke pembeli),
 * versi yang lebih baru ditandai tidak dipakai. File video semua versi tetap disimpan.
 */
export function gunakanVersi(sid: number, carId: number, versi: number, db: Db = getDb()): Hasil {
  const car = mobilShowroom(sid, carId, db);
  if (!car) return { ok: false, pesan: "Mobil tidak ditemukan." };
  if (jobVideoAktif(carId, db)) return { ok: false, pesan: "Rara masih membuat video mobil ini. Tunggu sampai selesai." };
  const pilih = daftarVersi(carId, db).find((v) => v.versi === versi && (v.tegak || v.mendatar));
  if (!pilih) return { ok: false, pesan: "Versi video tidak ditemukan." };
  transaksi(db, () => {
    db.prepare("UPDATE ad_assets SET status = 'disetujui' WHERE car_id = ? AND dibuat_pada = ?").run(carId, pilih.dibuat_pada);
    db.prepare("UPDATE ad_assets SET status = 'ditolak' WHERE car_id = ? AND dibuat_pada > ? AND status != 'ditolak'").run(carId, pilih.dibuat_pada);
    db.prepare("UPDATE agent_activity SET status = 'selesai' WHERE showroom_id = ? AND agen = 'rara' AND status = 'menunggu_persetujuan' AND ref_id = ?").run(sid, carId);
    catatAktivitas(sid, { agen: "rara", aksi: "gunakan_versi", ringkasan: `Pemilik memakai kembali video Versi ${versi} untuk ${car.merek} ${car.model} ${car.tahun}`, ref_id: carId }, db);
  });
  return { ok: true, pesan: `Versi ${versi} sekarang menjadi video aktif dan dikirim Dimas ke pembeli.` };
}

export type RevisiVideo = {
  id: number; perintah: string; ringkasan: string | null; mode: string | null; status: string; gratis: number;
  versi: number | null; dibuat_pada: string; job_status: string | null; job_error: string | null;
};

export function riwayatRevisi(sid: number, carId: number, db: Db = getDb(), batas = 20): RevisiVideo[] {
  return db.prepare(`SELECT r.id, r.perintah, r.ringkasan, r.mode, r.status, r.gratis, r.versi, r.dibuat_pada, j.status AS job_status, j.error AS job_error
    FROM revisi_video r LEFT JOIN jobs j ON j.id = r.job_id WHERE r.showroom_id = ? AND r.car_id = ? ORDER BY r.id DESC LIMIT ?`)
    .all(sid, carId, batas) as RevisiVideo[];
}

/** Revisi gratis yang sudah terpakai: revisi yang benar-benar merakit video (tanpa perubahan dan gagal tidak dihitung). */
export function revisiGratisTerpakai(sid: number, carId: number, db: Db = getDb()): number {
  const { n } = db.prepare(`SELECT COUNT(*) AS n FROM revisi_video r LEFT JOIN jobs j ON j.id = r.job_id
    WHERE r.showroom_id = ? AND r.car_id = ? AND r.gratis = 1 AND r.status IN ('antre', 'proses', 'selesai') AND (j.id IS NULL OR j.status != 'gagal')`)
    .get(sid, carId) as { n: number };
  return n;
}

export type MasukanRevisi =
  | { perintah: string }
  | { perintah: string; pengaturan: PengaturanVideo; ringkasan: string };

export type HasilRevisi = { ok: true; pesan: string; jobId: number | null; gratis: boolean } | { ok: false; pesan: string };

/**
 * Satu-satunya pintu revisi video: memeriksa mobil milik showroom yang masuk, mencegah antrean ganda,
 * memakai 3 revisi gratis per mobil lalu kuota video paket, kemudian mengantre pekerjaan Rara.
 */
export function mintaRevisi(sid: number, carId: number, masukan: MasukanRevisi, db: Db = getDb()): HasilRevisi {
  const car = mobilShowroom(sid, carId, db);
  if (!car) return { ok: false, pesan: "Mobil tidak ditemukan." };
  const perintah = masukan.perintah.replace(/\s+/g, " ").trim().slice(0, 500);
  if (perintah.length < 2) return { ok: false, pesan: "Tulis perubahan yang diinginkan, misalnya \"Perlama video jadi 40 detik\"." };
  if (jobVideoAktif(carId, db)) return { ok: false, pesan: "Rara masih membuat video mobil ini. Tunggu sampai selesai, lalu kirim revisi lagi." };
  const aktif = versiAktif(carId, db);
  if (!aktif) return { ok: false, pesan: "Belum ada video untuk direvisi. Tekan \"Buat ulang video\" lebih dulu." };
  if (!mediaMobil(carId, db).length) return { ok: false, pesan: "Foto atau video asli mobil ini sudah dihapus. Tambahkan foto atau video dulu." };

  // "Simpan gaya ini untuk video berikutnya" saja: langsung disimpan, tanpa merakit ulang video dan tanpa memakai jatah revisi.
  if (!("pengaturan" in masukan) && HANYA_SIMPAN_GAYA.test(perintah)) {
    simpanGayaShowroom(sid, pengaturanAktif(sid, carId, db), db);
    db.prepare("INSERT INTO revisi_video(showroom_id, car_id, perintah, ringkasan, mode, status, dibuat_pada) VALUES (?, ?, ?, ?, 'cadangan', 'tanpa_perubahan', ?)")
      .run(sid, carId, perintah, "Baik. Gaya video ini disimpan sebagai gaya bawaan showroom dan otomatis dipakai untuk video mobil berikutnya.", sekarangIso());
    return { ok: true, pesan: "Gaya video disimpan sebagai gaya bawaan showroom.", jobId: null, gratis: true };
  }

  return transaksi(db, () => {
    const terpakai = revisiGratisTerpakai(sid, carId, db);
    const gratis = terpakai < BATAS_REVISI_GRATIS;
    if (!gratis) {
      const kuota = cekKuotaVideo(sid, db);
      if (!kuota.ok) return { ok: false as const, pesan: `${BATAS_REVISI_GRATIS} revisi gratis untuk mobil ini sudah terpakai. ${kuota.pesan}` };
    }
    const manual = "pengaturan" in masukan;
    const waktu = sekarangIso();
    const revisi = db.prepare(`INSERT INTO revisi_video(showroom_id, car_id, perintah, ringkasan, pengaturan_json, mode, status, gratis, dibuat_pada)
      VALUES (?, ?, ?, ?, ?, ?, 'antre', ?, ?)`).run(sid, carId, perintah, manual ? masukan.ringkasan : null,
      manual ? JSON.stringify(pengaturanVideoSchema.parse(masukan.pengaturan)) : null, manual ? "manual" : null, gratis ? 1 : 0, waktu);
    const revisiId = Number(revisi.lastInsertRowid);
    const job = db.prepare("INSERT INTO jobs(showroom_id, jenis, payload_json, dibuat_pada) VALUES (?, 'rara', ?, ?)")
      .run(sid, JSON.stringify({ car_id: carId, revisi_id: revisiId }), waktu);
    const jobId = Number(job.lastInsertRowid);
    db.prepare("UPDATE revisi_video SET job_id = ? WHERE id = ?").run(jobId, revisiId);
    if (!gratis) db.prepare("INSERT INTO pemakaian_video(showroom_id, car_id, job_id, waktu) VALUES (?, ?, ?, ?)").run(sid, carId, jobId, waktu);
    return {
      ok: true as const, jobId, gratis,
      pesan: gratis
        ? `Rara mulai merevisi video (revisi gratis ${terpakai + 1} dari ${BATAS_REVISI_GRATIS}).`
        : "Rara mulai merevisi video. Revisi ini memakai 1 kuota video paket.",
    };
  });
}
