"use client";

import { useActionState, useState } from "react";
import { aksiTambahJadwal, aksiUbahJadwal, type HasilAksi } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";

function Pesan({ hasil }: { hasil: HasilAksi }) {
  if (!hasil) return null;
  return <p role="status" className={`rounded-k border px-3 py-2 text-sm ${hasil.ok ? "border-utama-garis bg-utama-muda text-utama-tua" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>{hasil.pesan}</p>;
}

type Pilihan = { id: number; nama: string };

export function FormJadwalManual({ pembeli, mobil, besok, zona }: { pembeli: Pilihan[]; mobil: Pilihan[]; besok: string; zona: string }) {
  const [hasil, aksi] = useActionState(aksiTambahJadwal, null);
  const [lead, setLead] = useState("baru");
  return (
    <form action={aksi} className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-6">
      <div className="md:col-span-2 xl:col-span-2">
        <label className="label" htmlFor="lead_id">Calon pembeli</label>
        <select id="lead_id" name="lead_id" className="masukan" value={lead} onChange={(e) => setLead(e.target.value)}>
          <option value="baru">+ Pembeli baru (isi nama dan telepon)</option>
          {pembeli.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
        </select>
      </div>
      {lead === "baru" && (
        <>
          <div className="xl:col-span-2">
            <label className="label" htmlFor="nama_pembeli">Nama pembeli</label>
            <input id="nama_pembeli" name="nama" required minLength={2} maxLength={60} className="masukan" placeholder="Bapak Rahmat" />
          </div>
          <div className="xl:col-span-2">
            <label className="label" htmlFor="telepon_pembeli">Nomor telepon</label>
            <input id="telepon_pembeli" name="telepon" type="tel" required maxLength={20} className="masukan" placeholder="0812-3456-7890" />
          </div>
        </>
      )}
      <div className="md:col-span-2 xl:col-span-2">
        <label className="label" htmlFor="car_id_jadwal">Mobil (opsional)</label>
        <select id="car_id_jadwal" name="car_id" className="masukan" defaultValue="">
          <option value="">Belum memilih mobil</option>
          {mobil.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="tanggal_jadwal">Tanggal</label>
        <input id="tanggal_jadwal" name="tanggal" type="date" required min={besok.slice(0, 10)} defaultValue={besok} className="masukan" />
      </div>
      <div>
        <label className="label" htmlFor="jam_jadwal">Jam ({zona})</label>
        <input id="jam_jadwal" name="jam" type="time" required defaultValue="10:00" step={900} className="masukan" />
      </div>
      <div className="flex flex-wrap items-end gap-3 md:col-span-2 xl:col-span-2">
        <TombolKirim className="tombol tombol-utama" proses="Menyimpan...">Simpan jadwal</TombolKirim>
      </div>
      <div className="md:col-span-2 xl:col-span-6"><Pesan hasil={hasil} /></div>
    </form>
  );
}

export function FormUbahJadwal({ id, tanggal, jam, zona }: { id: number; tanggal: string; jam: string; zona: string }) {
  const [hasil, aksi] = useActionState(aksiUbahJadwal, null);
  const [buka, setBuka] = useState(false);
  if (!buka) return <button type="button" className="tombol" onClick={() => setBuka(true)}>Ubah jadwal</button>;
  return (
    <form action={aksi} className="flex w-full flex-wrap items-end gap-2 rounded-k border border-garis bg-latar p-3">
      <input type="hidden" name="id" value={id} />
      <div>
        <label className="label" htmlFor={`tgl-${id}`}>Tanggal baru</label>
        <input id={`tgl-${id}`} name="tanggal" type="date" required defaultValue={tanggal} className="masukan" />
      </div>
      <div>
        <label className="label" htmlFor={`jam-${id}`}>Jam ({zona})</label>
        <input id={`jam-${id}`} name="jam" type="time" required defaultValue={jam} step={900} className="masukan" />
      </div>
      <TombolKirim className="tombol tombol-utama" proses="Menyimpan...">Simpan</TombolKirim>
      <button type="button" className="tombol" onClick={() => setBuka(false)}>Tutup</button>
      <p className="w-full text-xs text-samar">Pengingat H-1 dikirim ulang sesuai jadwal baru. Pembeli yang terhubung lewat Telegram atau katalog langsung diberi tahu.</p>
      {hasil && <div className="w-full"><Pesan hasil={hasil} /></div>}
    </form>
  );
}
