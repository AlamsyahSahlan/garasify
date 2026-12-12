"use client";

import { useActionState, useState } from "react";
import { aksiDaftar } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";
import { DAFTAR_ZONA, ZONA_BAWAAN } from "@/lib/waktu";

const KOSONG = { nama: "", email: "", sandi: "", sandi_ulang: "", nama_showroom: "", nomor_telepon: "", alamat: "", kota: "" };
type Isian = typeof KOSONG & { zona_waktu: string };

export function FormDaftar() {
  const [hasil, aksi] = useActionState(aksiDaftar, null);
  // Isian dikendalikan state agar tidak hilang bila pendaftaran ditolak.
  const [isian, setIsian] = useState<Isian>({ ...KOSONG, zona_waktu: ZONA_BAWAAN });
  const [contoh, setContoh] = useState(false);
  const kolom = (nama: keyof typeof KOSONG, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={nama}>{label}</label>
      <input id={nama} name={nama} required className="masukan" value={isian[nama]} onChange={(e) => setIsian((s) => ({ ...s, [nama]: e.target.value }))} {...props} />
    </div>
  );
  return (
    <form action={aksi} className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="judul-bagian mb-2">1. Akun pemilik</legend>
        {kolom("nama", "Nama lengkap", { minLength: 2, maxLength: 60, autoComplete: "name", placeholder: "Anwar" })}
        {kolom("email", "Email", { type: "email", maxLength: 120, autoComplete: "email", placeholder: "anwar@gmail.com" })}
        <div className="grid gap-3 sm:grid-cols-2">
          {kolom("sandi", "Kata sandi", { type: "password", minLength: 6, maxLength: 200, autoComplete: "new-password" })}
          {kolom("sandi_ulang", "Ulangi kata sandi", { type: "password", minLength: 6, maxLength: 200, autoComplete: "new-password" })}
        </div>
        <p className="text-xs text-samar">Kata sandi minimal 6 karakter.</p>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="judul-bagian mb-2">2. Data showroom</legend>
        {kolom("nama_showroom", "Nama showroom", { minLength: 2, maxLength: 80, placeholder: "Jaya Mobil" })}
        {kolom("nomor_telepon", "Nomor telepon", { type: "tel", minLength: 5, maxLength: 30, autoComplete: "tel", placeholder: "0812-3456-7890" })}
        {kolom("alamat", "Alamat", { minLength: 5, maxLength: 160, autoComplete: "street-address", placeholder: "Jalan Perintis Kemerdekaan No. 10" })}
        {kolom("kota", "Kota", { minLength: 2, maxLength: 60, autoComplete: "address-level2", placeholder: "Makassar" })}
        <div>
          <label className="label" htmlFor="zona_waktu">Zona waktu showroom</label>
          <select id="zona_waktu" name="zona_waktu" className="masukan" value={isian.zona_waktu} onChange={(e) => setIsian((s) => ({ ...s, zona_waktu: e.target.value }))}>
            {DAFTAR_ZONA.map((z) => <option key={z.kode} value={z.kode}>{z.singkat} · {z.nama}</option>)}
          </select>
        </div>
        <p className="text-xs text-samar">Jam buka (08.00–17.00), bunga kredit (5,5% per tahun), dan zona waktu bisa diubah nanti di menu Pengaturan.</p>
      </fieldset>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="contoh" value="1" className="mt-1" checked={contoh} onChange={(e) => setContoh(e.target.checked)} />
        <span>Tambahkan 3 mobil contoh untuk percobaan (sesuai batas Paket Gratis). Rara langsung membuatkan video iklannya, dan video contoh ini tidak memotong kuota.</span>
      </label>
      {hasil && !hasil.ok && <p role="alert" className="rounded-k border border-aksen-garis bg-aksen-muda px-3 py-2 text-sm text-aksen">{hasil.pesan}</p>}
      <TombolKirim className="tombol tombol-utama w-full" proses="Mendaftarkan...">Daftar dan masuk</TombolKirim>
    </form>
  );
}
