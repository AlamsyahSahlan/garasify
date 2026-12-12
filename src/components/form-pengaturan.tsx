"use client";

import { useActionState } from "react";
import { aksiSambungkanTelegram, aksiSimpanPengaturan, type HasilAksi } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";
import type { Showroom } from "@/lib/types";

function Pesan({ hasil }: { hasil: HasilAksi }) {
  if (!hasil) return null;
  return (
    <p role="status" className={`rounded-k border px-3 py-2 text-sm ${hasil.ok ? "border-utama-garis bg-utama-muda text-utama" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>{hasil.pesan}</p>
  );
}

export function FormShowroom({ s }: { s: Showroom }) {
  const [hasil, aksi] = useActionState(aksiSimpanPengaturan, null);
  const jam = Array.from({ length: 25 }, (_, i) => i);
  return (
    <form action={aksi} className="grid gap-3 p-4 sm:grid-cols-2">
      <div><label className="label" htmlFor="nama">Nama showroom</label><input id="nama" name="nama" defaultValue={s.nama} required maxLength={80} className="masukan" /></div>
      <div><label className="label" htmlFor="nomor_telepon">Nomor telepon</label><input id="nomor_telepon" name="nomor_telepon" defaultValue={s.nomor_telepon} required maxLength={30} className="masukan" /></div>
      <div><label className="label" htmlFor="alamat">Alamat</label><input id="alamat" name="alamat" defaultValue={s.alamat} required maxLength={160} className="masukan" /></div>
      <div><label className="label" htmlFor="kota">Kota</label><input id="kota" name="kota" defaultValue={s.kota} required maxLength={60} className="masukan" /></div>
      <div>
        <span className="label">Jam buka (WITA)</span>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="jam_buka_mulai">Jam buka</label>
          <select id="jam_buka_mulai" name="jam_buka_mulai" defaultValue={s.jam_buka_mulai} className="masukan">{jam.slice(0, 24).map((j) => <option key={j} value={j}>{String(j).padStart(2, "0")}.00</option>)}</select>
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="jam_buka_selesai">Jam tutup</label>
          <select id="jam_buka_selesai" name="jam_buka_selesai" defaultValue={s.jam_buka_selesai} className="masukan">{jam.slice(1).map((j) => <option key={j} value={j}>{String(j).padStart(2, "0")}.00</option>)}</select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="bunga">Bunga flat per tahun (%)</label><input id="bunga" name="bunga" type="number" step="0.1" min="0" max="30" defaultValue={s.bunga_flat_per_tahun} className="masukan" /></div>
        <div><label className="label" htmlFor="batas_pengingat">Batas pengingat</label><input id="batas_pengingat" name="batas_pengingat" type="number" min="1" max="10" defaultValue={s.batas_pengingat} className="masukan" /></div>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <TombolKirim className="tombol tombol-utama">Simpan</TombolKirim>
        <Pesan hasil={hasil} />
      </div>
    </form>
  );
}

export function FormTokenTelegram({ akhiran }: { akhiran: string | null }) {
  const [hasil, aksi] = useActionState(aksiSambungkanTelegram, null);
  return (
    <form action={aksi} className="space-y-2">
      <label className="label" htmlFor="token">Token Bot Telegram</label>
      <div className="flex flex-wrap gap-2">
        <input id="token" name="token" type="password" autoComplete="off" spellCheck={false} required className="masukan min-w-0 flex-1 font-mono"
          placeholder={akhiran ? `Token tersimpan, berakhiran ...${akhiran}. Tempel token baru untuk mengganti.` : "Tempel token dari @BotFather"} />
        <TombolKirim className="tombol tombol-utama" proses="Memeriksa...">Sambungkan</TombolKirim>
      </div>
      <Pesan hasil={hasil} />
    </form>
  );
}
