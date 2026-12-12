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
import { copilotJson } from "@/server/copilot";
import { getDb, getSetelan, sekarangIso, type Db } from "@/server/db";
import { MEDIA_DIR, pathDisk, pathRelatifMedia, PUBLIC_DIR } from "@/server/media";
import { renderIklan } from "@/server/render-iklan";
import { ambilMobil, ambilShowroom, antrekanJob, catatAktivitas, gantiDrafLama, mediaMobil, perbaruiAktivitas, progresJob } from "@/server/repo";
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

/** Pekerjaan Rara: analisis klip, tulis teks (Copilot/cadangan), render video tegak dan mendatar. */
export async function jalankanRara(jobId: number, carId: number, opsi: { tanpaCopilot?: boolean; setujui?: boolean } = {}, db: Db = getDb()) {
  const car = ambilMobil(carId, db);
  if (!car) throw new Error("Mobil tidak ditemukan.");
  const sid = car.showroom_id;
  const showroom = ambilShowroom(sid, db);
  const nama = namaMobilPendek(car);
  const aktivitas = catatAktivitas(sid, { agen: "rara", aksi: "buat_video", ringkasan: `Menyiapkan video ${nama}`, status: "berjalan", ref_id: carId }, db);
  const lapor = (persen: number, teks: string) => {
    progresJob(jobId, persen, teks, db);
    perbaruiAktivitas(aktivitas, { ringkasan: `${teks} (${Math.round(persen)}%) · ${nama}` }, db);
  };
  try {
    const media = mediaMobil(carId, db);
    if (!media.length) throw new Error("Belum ada klip atau foto untuk mobil ini.");
    const bahan: (BahanKlip & { file: string })[] = [];
    for (let i = 0; i < media.length; i++) {
      const m = media[i];
      const file = pathDisk(m.path);
      lapor(2 + (i / media.length) * 18, `Menganalisis klip ${i + 1} dari ${media.length}`);
      if (m.jenis === "video") {
        const durasi = m.durasi_detik ?? (await durasiMedia(file));
        if (m.durasi_detik == null) db.prepare("UPDATE car_media SET durasi_detik = ? WHERE id = ?").run(durasi, m.id);
        const sampel = await analisisKlip(file);
        bahan.push({ id: m.id, jenis: "video", label: m.label, urutan: m.urutan, durasi, sampel, file });
      } else {
        bahan.push({ id: m.id, jenis: "foto", label: m.label, urutan: m.urutan, durasi: 0, file });
      }
    }
    const segmen = rencanakanSegmen(bahan);
    lapor(22, "Menulis teks iklan");
    const bot = getSetelan(sid, "telegram_bot_token", db) ? getSetelan(sid, "telegram_bot_username", db) : null;
    const tautan = bot ? tautanBot(bot, car.id) : null;
    let teks = teksCadangan(car, showroom, bot);
    let mode: "copilot" | "cadangan" = "cadangan";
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
    const byId = new Map(bahan.map((b) => [b.id, b]));
    const urutTeks = teks.teks_layar;
    const segmenRender = segmen.map((s, i) => {
      const sampel = (byId.get(s.mediaId)!.sampel ?? []).filter((x) => x.t >= s.mulai && x.t < s.mulai + s.panjang);
      const kecerahan = sampel.length ? sampel.reduce((a, x) => a + x.kecerahan, 0) / sampel.length : null;
      return { file: byId.get(s.mediaId)!.file, jenis: s.jenis, mulai: s.mulai, panjang: s.panjang, teks: urutTeks[i] ?? null, kecerahan, gerak: s.gerak ?? null };
    });
    const folder = join(MEDIA_DIR, "iklan", String(carId));
    await mkdir(folder, { recursive: true });
    const kartu = {
      nama: showroom.nama, harga: formatRupiah(car.harga), telepon: showroom.nomor_telepon, bot: bot ? `@${bot}` : null,
      alamat: `${showroom.alamat.replace(/^Jalan /, "Jl. ")}, ${showroom.kota}`,
    };
    const hasilVideo: Record<"tegak" | "mendatar", string> = { tegak: "", mendatar: "" };
    const orientasi = ["tegak", "mendatar"] as const;
    for (let o = 0; o < orientasi.length; o++) {
      const arah = orientasi[o];
      const nameFile = `${jobId}-${arah}.mp4`;
      await renderIklan({
        segmen: segmenRender, orientasi: arah, keluaran: join(folder, nameFile), poster: join(folder, `${jobId}-${arah}.jpg`),
        kartu, namaShowroom: showroom.nama, warna: showroom.warna_utama, musik: pathMusik(), font: pathFont(),
        kerja: join(MEDIA_DIR, "kerja", `${jobId}-${arah}`),
        onProgres: (langkah, total, ket) => lapor(25 + o * 37 + (langkah / total) * 37, `${ket} (video ${arah})`),
      });
      hasilVideo[arah] = pathRelatifMedia("iklan", String(carId), nameFile);
    }
    const waktu = sekarangIso();
    const status = opsi.setujui ? "disetujui" : "draf";
    // Paket baru menggantikan paket lama yang belum disetujui, agar tidak ada iklan usang yang terus "menunggu persetujuan".
    gantiDrafLama(carId, db);
    const simpan = db.prepare("INSERT INTO ad_assets(showroom_id, car_id, jenis, path_atau_isi, status, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?)");
    simpan.run(sid, carId, "video_tegak", hasilVideo.tegak, status, waktu);
    simpan.run(sid, carId, "video_mendatar", hasilVideo.mendatar, status, waktu);
    simpan.run(sid, carId, "teks_olx", teks.olx, status, waktu);
    simpan.run(sid, carId, "teks_facebook", teks.facebook, status, waktu);
    simpan.run(sid, carId, "teks_instagram", teks.instagram, status, waktu);
    simpan.run(sid, carId, "teks_telegram", teks.telegram, status, waktu);
    progresJob(jobId, 100, "Selesai", db);
    if (opsi.setujui) {
      perbaruiAktivitas(aktivitas, { status: "selesai", mode, ringkasan: `Video iklan ${nama} dibuat dan siap dikirim ke pembeli` }, db);
    } else {
      perbaruiAktivitas(aktivitas, { status: "menunggu_persetujuan", mode, ringkasan: `Video tegak dan mendatar ${nama} siap ditinjau` }, db);
      // Pemilik bisa langsung melihat dan menyetujui video dari Telegram.
      if (getSetelan(sid, "telegram_owner_chat_id", db)) {
        antrekanJob(sid, "kirim_pemilik", {
          teks: `Video iklan ${nama} sudah jadi. Periksa videonya, lalu tekan Setujui video agar video ini dikirim ke pembeli.`,
          lampiran: hasilVideo.tegak, tombol: [{ teks: "Setujui video", data: `sv:${carId}` }],
        }, db);
      }
    }
    return { mode, segmen: segmen.length };
  } catch (error) {
    perbaruiAktivitas(aktivitas, { status: "gagal", ringkasan: `Gagal membuat video ${nama}: ${error instanceof Error ? error.message.slice(0, 160) : "galat"}` }, db);
    throw error;
  }
}
