"use client";

import { useActionState } from "react";
import { aksiGantiSandi, aksiSambungkanTelegram, aksiSimpanPengaturan, aksiTambahKaryawan, type HasilAksi } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";
import type { Showroom } from "@/lib/types";
import { DAFTAR_ZONA, singkatanZona } from "@/lib/waktu";

function Pesan({ hasil }: { hasil: HasilAksi }) {
  if (!hasil) return null;
  return (
    <p role="status" className={`rounded-k border px-3 py-2 text-sm ${hasil.ok ? "border-utama-garis bg-utama-muda text-utama-tua" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>{hasil.pesan}</p>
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
        <span className="label">Jam buka ({singkatanZona(s.zona_waktu)})</span>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="jam_buka_mulai">Jam buka</label>
          <select id="jam_buka_mulai" name="jam_buka_mulai" defaultValue={s.jam_buka_mulai} className="masukan">{jam.slice(0, 24).map((j) => <option key={j} value={j}>{String(j).padStart(2, "0")}.00</option>)}</select>
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="jam_buka_selesai">Jam tutup</label>
          <select id="jam_buka_selesai" name="jam_buka_selesai" defaultValue={s.jam_buka_selesai} className="masukan">{jam.slice(1).map((j) => <option key={j} value={j}>{String(j).padStart(2, "0")}.00</option>)}</select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="zona_waktu">Zona waktu</label>
        <select id="zona_waktu" name="zona_waktu" defaultValue={s.zona_waktu} className="masukan">
          {DAFTAR_ZONA.map((z) => <option key={z.kode} value={z.kode}>{z.singkat} · {z.nama}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="peta">Titik lokasi di peta (untuk tombol lokasi di Telegram)</label>
        <input id="peta" name="peta" defaultValue={s.lat != null && s.lng != null ? `${s.lat}, ${s.lng}` : ""} maxLength={2000} className="masukan"
          placeholder="Tempel tautan Google Maps atau koordinat, contoh: -5.1352, 119.4883" />
        <p className="mt-1 text-xs text-samar">
          Di Google Maps, tekan lama lokasi showroom lalu salin angkanya, atau tekan Bagikan lalu salin tautannya. Pembeli yang bertanya &quot;lokasi&quot; akan menerima alamat, tautan peta, dan pin lokasi.
          {s.lat != null && s.lng != null && <> <a className="font-semibold text-utama underline" href={`https://www.google.com/maps?q=${s.lat},${s.lng}`} target="_blank" rel="noreferrer">Cek titik sekarang</a></>}
        </p>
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

export function FormGantiSandi() {
  const [hasil, aksi] = useActionState(aksiGantiSandi, null);
  return (
    <form action={aksi} className="grid gap-3 p-4 sm:grid-cols-3">
      <div><label className="label" htmlFor="sandi_lama">Kata sandi lama</label><input id="sandi_lama" name="sandi_lama" type="password" required autoComplete="current-password" className="masukan" /></div>
      <div><label className="label" htmlFor="sandi_baru">Kata sandi baru</label><input id="sandi_baru" name="sandi_baru" type="password" required minLength={6} autoComplete="new-password" className="masukan" /></div>
      <div><label className="label" htmlFor="sandi_ulang_baru">Ulangi kata sandi baru</label><input id="sandi_ulang_baru" name="sandi_ulang" type="password" required minLength={6} autoComplete="new-password" className="masukan" /></div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <TombolKirim className="tombol tombol-utama" proses="Menyimpan...">Ganti kata sandi</TombolKirim>
        <Pesan hasil={hasil} />
      </div>
    </form>
  );
}

export function FormTambahKaryawan({ penuh }: { penuh: boolean }) {
  const [hasil, aksi] = useActionState(aksiTambahKaryawan, null);
  return (
    <form action={aksi} className="grid gap-3 sm:grid-cols-3">
      <div><label className="label" htmlFor="nama_karyawan">Nama</label><input id="nama_karyawan" name="nama" required minLength={2} maxLength={60} className="masukan" placeholder="Rudi" disabled={penuh} /></div>
      <div><label className="label" htmlFor="email_karyawan">Email</label><input id="email_karyawan" name="email" type="email" required maxLength={120} autoComplete="off" className="masukan" placeholder="rudi@gmail.com" disabled={penuh} /></div>
      <div><label className="label" htmlFor="sandi_karyawan">Kata sandi awal</label><input id="sandi_karyawan" name="sandi" type="password" required minLength={6} autoComplete="new-password" className="masukan" disabled={penuh} /></div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <TombolKirim className="tombol tombol-utama" disabled={penuh} proses="Membuat akun...">Tambah akun karyawan</TombolKirim>
        <Pesan hasil={hasil} />
      </div>
    </form>
  );
}