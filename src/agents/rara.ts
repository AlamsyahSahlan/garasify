import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { formatRupiah, LABEL_TRANSMISI, namaMobil, namaMobilPendek, rupiahSingkat } from "@/lib/format";
import { tautanBot } from "@/lib/telegram-aturan";
import type { Car, Showroom } from "@/lib/types";
import { formatBulanTahun } from "@/lib/waktu";
import { bersihkanTeksAgen, lolosGayaFormal } from "@/agents/gaya";
import { pajakHidup } from "@/agents/dimas";
import { jumlahKata, rencanakanSegmen, type BahanKlip } from "@/agents/rara-logika";
import { terjemahkanRevisi } from "@/agents/rara-revisi";
import { barisPembuka, pengaturanAwal, type PengaturanVideo, pengaturanVideoSchema, teksCicilanPenutup, teksSegmenVideo } from "@/lib/pengaturan-video";
import { copilotJson } from "@/server/copilot";
import { getDb, getSetelan, sekarangIso, type Db } from "@/server/db";
import { MEDIA_DIR, pathDisk, pathRelatifMedia, PUBLIC_DIR } from "@/server/media";
import { type BarisKartu, DURASI_TRANSISI, type GayaRender, renderIklan } from "@/server/render-iklan";
import { ambilMobil, ambilShowroom, antrekanJob, catatAktivitas, gantiDrafLama, mediaMobil, perbaruiAktivitas, progresJob } from "@/server/repo";
import { gayaShowroom, simpanGayaShowroom, simpanVersi, versiAktif, type VersiVideo } from "@/server/video-versi";
import { analisisKlip, durasiMedia } from "@/server/video";

export const INSTRUKSI_RARA = `Anda adalah Rara, penulis iklan untuk showroom mobil bekas di Indonesia.
Tulis HANYA dari data mobil yang diberikan. Jangan mengarang fitur, riwayat servis, atau kondisi.
Bahasa Indonesia formal dan sopan, kalimat baku, tanpa emoji, tanpa bahasa gaul, tanpa singkatan chat, tanpa kata berlebihan.
teks_layar: tepat 3 teks pendek untuk video, masing-masing maksimal 6 kata, contoh "Xpander 2019 · Matic", "45.000 km · Pajak hidup", "Rp 195 juta".
olx: maksimal 700 karakter. facebook: maksimal 500 karakter. instagram: maksimal 500 karakter, boleh 3 tagar di akhir. telegram: maksimal 300 karakter.
Sertakan harga persis seperti data, ajakan berkunjung ke showroom, dan tautan_telegram bila tersedia. Jangan menawarkan potongan harga.`;

export const teksRaraSchema = z.object({
  teks_layar: z.array(z.string().min(2).max(48)).min(3).max(3),
  olx: z.string().min(40).max(950),
  facebook: z.string().min(40).max(750),
  instagram: z.string().min(40).max(750),
  telegram: z.string().min(20).max(450),
});
export type TeksRara = z.infer<typeof teksRaraSchema>;

export function teksLayarCadangan(car: Car): string[] {
  const transmisi = LABEL_TRANSMISI[car.transmisi] ?? car.transmisi;
  return [
    `${car.model} ${car.tahun} · ${transmisi}`,
    `${car.jarak_tempuh_km.toLocaleString("id-ID")} km · ${!car.pajak_berlaku_sampai ? car.warna : pajakHidup(car) ? "Pajak hidup" : "Pajak perlu diperpanjang"}`,
    rupiahSingkat(car.harga),
  ];
}

/** Memastikan tautan langsung ke bot Telegram mobil ini tercantum di keempat teks iklan bila bot tersambung. */
export function sisipkanTautanBot(teks: TeksRara, tautan: string | null): TeksRara {
  if (!tautan) return teks;
  const tambah = (isi: string, kalimat: string) => (isi.includes(tautan) ? isi : `${isi.trim()} ${kalimat}`);
  const tambahIg = (isi: string) => {
    if (isi.includes(tautan)) return isi;
    const idxTagar = isi.indexOf("\n\n#");
    if (idxTagar !== -1) return `${isi.slice(0, idxTagar).trim()} Tanya langsung lewat Telegram: ${tautan}${isi.slice(idxTagar)}`;
    return `${isi.trim()} Tanya langsung lewat Telegram: ${tautan}`;
  };
  return {
    teks_layar: teks.teks_layar,
    olx: tambah(teks.olx, `Info lengkap, video, dan simulasi kredit lewat Telegram: ${tautan}`),
    facebook: tambah(teks.facebook, `Tanya langsung lewat Telegram: ${tautan}`),
    instagram: tambahIg(teks.instagram),
    telegram: tambah(teks.telegram, `Lihat rincian, video, dan simulasi kredit: ${tautan}`),
  };
}

export function teksCadangan(car: Car, showroom: Showroom, botUsername?: string | null): TeksRara {
  const transmisi = LABEL_TRANSMISI[car.transmisi] ?? car.transmisi;
  const pajak = car.pajak_berlaku_sampai ? `pajak berlaku hingga ${formatBulanTahun(car.pajak_berlaku_sampai)}` : "pajak akan dikonfirmasi";
  const inti = `${namaMobil(car)}, warna ${car.warna}, transmisi ${transmisi}, bahan bakar ${car.bahan_bakar}. Jarak tempuh ${car.jarak_tempuh_km.toLocaleString("id-ID")} kilometer, ${pajak}.`;
  const lokasi = `${showroom.nama}, ${showroom.alamat}, ${showroom.kota}. Buka setiap hari pukul ${showroom.jam_buka}.`;
  const kondisi = car.kondisi ? ` Kondisi: ${car.kondisi}.` : "";
  const kelengkapan = car.kelengkapan ? ` Kelengkapan: ${car.kelengkapan}.` : "";
  const tautan = botUsername ? tautanBot(botUsername, car.id) : null;
  const dasar: TeksRara = {
    teks_layar: teksLayarCadangan(car),
    olx: `Dijual ${inti}${kondisi}${kelengkapan} Harga ${formatRupiah(car.harga)}. Unit dapat dilihat langsung di ${lokasi} Hubungi ${showroom.nomor_telepon}.`,
    facebook: `Dijual ${inti} Harga ${formatRupiah(car.harga)}.${kondisi} Silakan berkunjung ke ${lokasi} Telepon ${showroom.nomor_telepon}.`,
    instagram: `${namaMobilPendek(car)} tersedia di ${showroom.nama}. ${inti} Harga ${formatRupiah(car.harga)}. Kunjungi kami di ${showroom.alamat}, ${showroom.kota}.\n\n#mobilbekas #${showroom.kota.toLowerCase().replace(/\s+/g, "")} #${showroom.nama.toLowerCase().replace(/\s+/g, "")}`,
    telegram: `${namaMobilPendek(car)}, ${transmisi}, ${car.jarak_tempuh_km.toLocaleString("id-ID")} km. Harga ${formatRupiah(car.harga)}. Lihat langsung di ${showroom.nama}, ${showroom.kota}.`,
  };
  return sisipkanTautanBot(dasar, tautan);
}

/** Validasi ulang keluaran Copilot: teks layar ≤6 kata, gaya formal, harga sesuai data. */
export function teksRaraValid(t: TeksRara, car: Car): TeksRara | null {
  const bersih: TeksRara = {
    teks_layar: t.teks_layar.map(bersihkanTeksAgen),
    olx: bersihkanTeksAgen(t.olx), facebook: bersihkanTeksAgen(t.facebook),
    instagram: bersihkanTeksAgen(t.instagram), telegram: bersihkanTeksAgen(t.telegram),
  };
  if (bersih.teks_layar.some((s) => jumlahKata(s) > 6 || !s)) return null;
  const semua = [...bersih.teks_layar, bersih.olx, bersih.facebook, bersih.instagram, bersih.telegram];
  if (semua.some((s) => !lolosGayaFormal(s))) return null;
  if (semua.some((s) => /(diskon|potongan harga|discount)/i.test(s))) return null;
  for (const s of [bersih.olx, bersih.facebook, bersih.instagram, bersih.telegram]) {
    const nominal = [...s.matchAll(/Rp\s?([\d.]+)(?!\s*(juta|miliar))/g)].map((m) => Number(m[1].replace(/\./g, "")));
    if (nominal.some((n) => n !== car.harga)) return null;
  }
  return bersih;
}

function pathFont(): string {
  const kandidat = [join(PUBLIC_DIR, "fonts", "PlusJakartaSans-Bold.ttf"), "C:\\Windows\\Fonts\\arialbd.ttf", "C:\\Windows\\Fonts\\arial.ttf"];
  const ada = kandidat.find((k) => existsSync(k));
  if (!ada) throw new Error("Font untuk video tidak ditemukan.");
  return ada;
}

export function pathMusik(): string | null {
  const p = join(PUBLIC_DIR, "audio", "musik-tenang.mp3");
  return existsSync(p) ? p : null;
}

/** Foto terbaik mobil untuk sampul dan latar penutup: foto bagian depan lebih dulu, lalu foto pertama. */
function fotoTerbaik(carId: number, db: Db): string | null {
  const row = db.prepare("SELECT path FROM car_media WHERE car_id = ? AND jenis = 'foto' ORDER BY CASE label WHEN 'depan' THEN 0 WHEN 'samping' THEN 1 ELSE 2 END, urutan, id LIMIT 1")
    .get(carId) as { path: string } | undefined;
  if (!row) return null;
  try {
    const file = pathDisk(row.path);
    return existsSync(file) ? file : null;
  } catch {
    return null;
  }
}

/** Teks iklan versi dasar dipakai ulang saat revisi video (revisi hanya mengubah video). */
function teksDariVersi(v: VersiVideo | undefined, car: Car, showroom: Showroom, bot: string | null): TeksRara {
  const cadangan = teksCadangan(car, showroom, bot);
  const ambil = (jenis: string) => v?.teks.find((a) => a.jenis === jenis)?.path_atau_isi;
  return {
    teks_layar: v?.data?.teks_layar?.length ? v.data.teks_layar : cadangan.teks_layar,
    olx: ambil("teks_olx") ?? cadangan.olx,
    facebook: ambil("teks_facebook") ?? cadangan.facebook,
    instagram: ambil("teks_instagram") ?? cadangan.instagram,
    telegram: ambil("teks_telegram") ?? cadangan.telegram,
  };
}

const VOLUME_MUSIK = { pelan: 0.18, sedang: 0.32, mati: 0 } as const;

type BarisRevisi = { id: number; perintah: string; pengaturan_json: string | null };

/**
 * Pekerjaan Rara: analisis klip, tulis teks (Copilot/cadangan), render video tegak dan mendatar sesuai PengaturanVideo.
 * Dengan `revisiId`, Rara lebih dulu menerjemahkan perintah revisi penjual (Copilot/cadangan) lalu menyimpan hasilnya sebagai versi baru.
 */
export async function jalankanRara(jobId: number, carId: number, opsi: { tanpaCopilot?: boolean; setujui?: boolean; revisiId?: number } = {}, db: Db = getDb()) {
  const car = ambilMobil(carId, db);
  if (!car) throw new Error("Mobil tidak ditemukan.");
  const sid = car.showroom_id;
  const showroom = ambilShowroom(sid, db);
  const nama = namaMobilPendek(car);
  const revisi = opsi.revisiId
    ? db.prepare("SELECT id, perintah, pengaturan_json FROM revisi_video WHERE id = ? AND car_id = ? AND showroom_id = ?").get(opsi.revisiId, carId, sid) as BarisRevisi | undefined
    : undefined;
  if (opsi.revisiId && !revisi) throw new Error("Data revisi video tidak ditemukan.");
  const aktivitas = catatAktivitas(sid, { agen: "rara", aksi: revisi ? "revisi_video" : "buat_video", ringkasan: `${revisi ? "Merevisi" : "Menyiapkan"} video ${nama}`, status: "berjalan", ref_id: carId }, db);
  const lapor = (persen: number, teks: string) => {
    progresJob(jobId, persen, teks, db);
    perbaruiAktivitas(aktivitas, { ringkasan: `${teks} (${Math.round(persen)}%) · ${nama}` }, db);
  };
  try {
    const media = mediaMobil(carId, db);
    if (!media.length) throw new Error("Belum ada klip atau foto untuk mobil ini.");
    const dasar = versiAktif(carId, db);
    const bot = getSetelan(sid, "telegram_bot_token", db) ? getSetelan(sid, "telegram_bot_username", db) : null;
    let pengaturan: PengaturanVideo;
    let mode: "copilot" | "cadangan" | null = null;
    if (revisi) {
      if (revisi.pengaturan_json) {
        pengaturan = pengaturanVideoSchema.parse(JSON.parse(revisi.pengaturan_json));
      } else {
        lapor(3, "Rara membaca perintah revisi");
        const sebelum = dasar?.data?.pengaturan ?? pengaturanAwal(showroom.warna_utama, gayaShowroom(sid, db));
        const hasil = await terjemahkanRevisi(revisi.perintah, sebelum, {
          car, warnaShowroom: showroom.warna_utama,
          media: media.map((m) => ({ id: m.id, label: m.label, urutan: m.urutan, jenis: m.jenis, durasi: m.durasi_detik })),
        }, { tanpaCopilot: opsi.tanpaCopilot });
        if (hasil.simpanGaya) simpanGayaShowroom(sid, hasil.pengaturan, db);
        db.prepare("UPDATE revisi_video SET ringkasan = ?, mode = ?, pengaturan_json = ?, status = ? WHERE id = ?")
          .run(hasil.ringkasan, hasil.mode, JSON.stringify(hasil.pengaturan), hasil.berubah ? "proses" : "tanpa_perubahan", revisi.id);
        if (!hasil.berubah) {
          // Tidak ada perubahan: jatah revisi tidak terpakai (catatan kuota video revisi lama, bila ada, ikut dibatalkan).
          db.prepare("DELETE FROM pemakaian_video WHERE job_id = ?").run(jobId);
          progresJob(jobId, 100, "Tidak ada perubahan", db);
          perbaruiAktivitas(aktivitas, { status: "selesai", mode: hasil.mode, ringkasan: `Perintah revisi video ${nama} tidak mengubah video` }, db);
          return { mode: hasil.mode, segmen: 0, tanpaPerubahan: true };
        }
        pengaturan = hasil.pengaturan;
        mode = hasil.mode;
      }
      db.prepare("UPDATE revisi_video SET status = 'proses' WHERE id = ?").run(revisi.id);
    } else {
      pengaturan = pengaturanAwal(showroom.warna_utama, gayaShowroom(sid, db));
    }

    const bahan: (BahanKlip & { file: string })[] = [];
    for (let i = 0; i < media.length; i++) {
      const m = media[i];
      const file = pathDisk(m.path);
      lapor(5 + (i / media.length) * 15, `Menganalisis klip ${i + 1} dari ${media.length}`);
      if (m.jenis === "video") {
        const durasi = m.durasi_detik ?? (await durasiMedia(file));
        if (m.durasi_detik == null) db.prepare("UPDATE car_media SET durasi_detik = ? WHERE id = ?").run(durasi, m.id);
        const sampel = await analisisKlip(file);
        bahan.push({ id: m.id, jenis: "video", label: m.label, urutan: m.urutan, durasi, sampel, file });
      } else {
        bahan.push({ id: m.id, jenis: "foto", label: m.label, urutan: m.urutan, durasi: 0, file });
      }
    }
    const segmen = rencanakanSegmen(bahan, {
      durasiIsi: pengaturan.durasi_target - pengaturan.durasi_penutup,
      klip: pengaturan.klip,
      tumpang: pengaturan.transisi === "fade" ? 0 : DURASI_TRANSISI,
    });
    if (!segmen.length) throw new Error("Semua klip disembunyikan. Tampilkan minimal satu klip.");

    let teks: TeksRara;
    if (revisi) {
      teks = teksDariVersi(dasar, car, showroom, bot);
    } else {
      lapor(22, "Menulis teks iklan");
      const tautan = bot ? tautanBot(bot, car.id) : null;
      teks = teksCadangan(car, showroom, bot);
      mode = "cadangan";
      if (!opsi.tanpaCopilot) {
        try {
          const hasil = await copilotJson(INSTRUKSI_RARA, {
            mobil: { nama: namaMobil(car), warna: car.warna, transmisi: LABEL_TRANSMISI[car.transmisi] ?? car.transmisi, bahan_bakar: car.bahan_bakar,
              jarak_tempuh_km: car.jarak_tempuh_km, harga: formatRupiah(car.harga), pajak_hidup: car.pajak_berlaku_sampai ? pajakHidup(car) : "tidak ada data, jangan sebut pajak",
              pajak_berlaku_sampai: car.pajak_berlaku_sampai ? formatBulanTahun(car.pajak_berlaku_sampai) : null, kondisi: car.kondisi, kelengkapan: car.kelengkapan },
            showroom: { nama: showroom.nama, alamat: showroom.alamat, kota: showroom.kota, telepon: showroom.nomor_telepon, jam_buka: showroom.jam_buka },
            telegram_bot: bot ? `@${bot}` : null,
            tautan_telegram: tautan,
          }, teksRaraSchema);
          const valid = teksRaraValid(hasil, car);
          if (valid) { teks = sisipkanTautanBot(valid, tautan); mode = "copilot"; }
        } catch { /* mode cadangan */ }
      }
    }
    const bunga = showroom.bunga_flat_per_tahun;
    const tulisan = teksSegmenVideo(segmen, pengaturan, teks.teks_layar, car.harga, bunga);
    const byId = new Map(bahan.map((b) => [b.id, b]));
    const segmenRender = segmen.map((s, i) => {
      const sampel = (byId.get(s.mediaId)!.sampel ?? []).filter((x) => x.t >= s.mulai && x.t < s.mulai + s.panjang);
      const kecerahan = sampel.length ? sampel.reduce((a, x) => a + x.kecerahan, 0) / sampel.length : null;
      return { file: byId.get(s.mediaId)!.file, jenis: s.jenis, mulai: s.mulai, panjang: s.panjang, teks: tulisan[i], kecerahan, gerak: s.gerak ?? null };
    });
    const folder = join(MEDIA_DIR, "iklan", String(carId));
    await mkdir(folder, { recursive: true });
    const p = pengaturan.penutup;
    const kartu: BarisKartu[] = [
      ...(p.judul ? [{ teks: p.judul, peran: "judul" as const }] : []),
      { teks: nama, peran: "utama" },
      { teks: formatRupiah(car.harga), peran: "harga" },
      ...(pengaturan.preset === "fokus_kredit" ? [{ teks: teksCicilanPenutup(car.harga, bunga, pengaturan.kredit), peran: "info" as const }] : []),
      { teks: showroom.nama, peran: "showroom" },
      ...(p.tampil_telepon ? [{ teks: showroom.nomor_telepon, peran: "kecil" as const }] : []),
      ...(p.tampil_bot && bot ? [{ teks: `Telegram @${bot}`, peran: "kecil" as const }] : []),
      ...(p.tampil_alamat ? [{ teks: `${showroom.alamat.replace(/^Jalan /, "Jl. ")}, ${showroom.kota}`, peran: "kecil" as const }] : []),
    ];
    const foto = fotoTerbaik(carId, db);
    const gaya: GayaRender = {
      transisi: pengaturan.transisi,
      gayaWarna: pengaturan.gaya_warna,
      teks: pengaturan.teks,
      pembuka: barisPembuka(pengaturan, car),
      penutup: { latar: p.latar, warna_latar: p.warna_latar, warna_teks: p.warna_teks, durasi: pengaturan.durasi_penutup, gambar: foto },
      volumeMusik: pengaturan.musik.aktif ? VOLUME_MUSIK[pengaturan.musik.volume] : 0,
    };
    const hasilVideo: Record<"tegak" | "mendatar", string> = { tegak: "", mendatar: "" };
    const orientasi = ["tegak", "mendatar"] as const;
    for (let o = 0; o < orientasi.length; o++) {
      const arah = orientasi[o];
      const nameFile = `${jobId}-${arah}.mp4`;
      await renderIklan({
        segmen: segmenRender, orientasi: arah, keluaran: join(folder, nameFile), poster: join(folder, `${jobId}-${arah}.jpg`),
        kartu, namaShowroom: showroom.nama, gaya, musik: pathMusik(), font: pathFont(),
        sampul: { gambar: foto, judul: nama, harga: formatRupiah(car.harga), sub: `${showroom.nama} · ${showroom.kota}` },
        kerja: join(MEDIA_DIR, "kerja", `${jobId}-${arah}`),
        onProgres: (langkah, total, ket) => lapor(25 + o * 37 + (langkah / total) * 37, `${ket} (video ${arah})`),
      });
      hasilVideo[arah] = pathRelatifMedia("iklan", String(carId), nameFile);
    }
    const status = opsi.setujui ? "disetujui" : "draf";
    // Versi baru menggantikan versi lama yang belum disetujui (tetap tersimpan di riwayat versi).
    gantiDrafLama(carId, db);
    const versi = simpanVersi({
      sid, carId, status, waktu: sekarangIso(), videoTegak: hasilVideo.tegak, videoMendatar: hasilVideo.mendatar,
      teks: { olx: teks.olx, facebook: teks.facebook, instagram: teks.instagram, telegram: teks.telegram },
      data: { pengaturan, teks_layar: teks.teks_layar },
    }, db);
    if (revisi) db.prepare("UPDATE revisi_video SET status = 'selesai', versi = ? WHERE id = ?").run(versi, revisi.id);
    progresJob(jobId, 100, "Selesai", db);
    const judulVersi = revisi ? `Versi ${versi} (hasil revisi)` : `Versi ${versi}`;
    if (opsi.setujui) {
      perbaruiAktivitas(aktivitas, { status: "selesai", mode, ringkasan: `Video iklan ${nama} ${judulVersi} dibuat dan siap dikirim ke pembeli` }, db);
    } else {
      perbaruiAktivitas(aktivitas, { status: "menunggu_persetujuan", mode, ringkasan: `Video tegak dan mendatar ${nama} ${judulVersi} siap ditinjau` }, db);
      // Pemilik bisa langsung melihat dan menyetujui video dari Telegram.
      if (getSetelan(sid, "telegram_owner_chat_id", db)) {
        antrekanJob(sid, "kirim_pemilik", {
          teks: `Video iklan ${nama} ${judulVersi} sudah jadi. Periksa videonya, lalu tekan Setujui video agar video ini dikirim ke pembeli.`,
          lampiran: hasilVideo.tegak, tombol: [{ teks: "Setujui video", data: `sv:${carId}` }],
        }, db);
      }
    }
    return { mode, segmen: segmen.length, versi };
  } catch (error) {
    perbaruiAktivitas(aktivitas, { status: "gagal", ringkasan: `Gagal ${revisi ? "merevisi" : "membuat"} video ${nama}: ${error instanceof Error ? error.message.slice(0, 160) : "galat"}` }, db);
    throw error;
  }
}