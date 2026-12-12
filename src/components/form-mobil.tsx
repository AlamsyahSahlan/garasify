"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { aksiBuatUlangVideo, aksiHapusMedia, aksiHapusMobil, aksiUbahMobil, type HasilAksi } from "@/app/aksi";
import { MasukanAngka } from "@/components/masukan-angka";
import { TombolKirim } from "@/components/tombol-kirim";
import { LABEL_KLIP, LABEL_KLIP_TAMPIL, type Car } from "@/lib/types";

function Pesan({ hasil }: { hasil: HasilAksi }) {
  if (!hasil) return null;
  return <p role="status" className={`rounded-k border px-3 py-2 text-sm ${hasil.ok ? "border-utama-garis bg-utama-muda text-utama-tua" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>{hasil.pesan}</p>;
}

/**
 * Tombol "Buat ulang video" yang menampilkan pesan kuota bila paket sudah habis.
 * Bila `sisaKuota` diisi, pemilik diminta konfirmasi dulu karena setiap video memakai 1 kuota paket.
 */
export function FormBuatUlangVideo({ carId, mobil, nonaktif = false, label = "Buat ulang video", sisaKuota }: {
  carId?: number; mobil?: { id: number; nama: string }[]; nonaktif?: boolean; label?: string; sisaKuota?: string;
}) {
  const [hasil, aksi] = useActionState(aksiBuatUlangVideo, null);
  return (
    <form action={aksi} className="flex flex-wrap items-start gap-2"
      onSubmit={(e) => { if (sisaKuota && !window.confirm(`Buat ulang video iklan? Ini memakai 1 kuota video (${sisaKuota}). Video lama diganti yang baru.`)) e.preventDefault(); }}>
      {carId ? <input type="hidden" name="car_id" value={carId} /> : (
        <>
          <label className="sr-only" htmlFor="car_id_video">Mobil</label>
          <select id="car_id_video" name="car_id" className="masukan min-w-0 flex-1">
            {mobil?.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
          </select>
        </>
      )}
      <TombolKirim className={carId ? "tombol" : "tombol tombol-utama"} disabled={nonaktif} proses="Mengantre...">{label}</TombolKirim>
      {hasil && <div className="basis-full"><Pesan hasil={hasil} /></div>}
    </form>
  );
}

const BAHAN_BAKAR = ["Bensin", "Diesel", "Hibrida", "Listrik"];

export function FormUbahMobil({ car }: { car: Car }) {
  const [hasil, aksi] = useActionState(aksiUbahMobil, null);
  const kolom = (nama: keyof Car, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`ubah-${nama}`}>{label}</label>
      <input id={`ubah-${nama}`} name={nama} defaultValue={String(car[nama] ?? "")} className="masukan" {...props} />
    </div>
  );
  return (
    <form action={aksi} className="grid gap-3 p-4 sm:grid-cols-2">
      <input type="hidden" name="car_id" value={car.id} />
      {kolom("merek", "Merek", { required: true, maxLength: 40 })}
      {kolom("model", "Model", { required: true, maxLength: 40 })}
      {kolom("varian", "Tipe", { maxLength: 60 })}
      {kolom("tahun", "Tahun", { required: true, type: "number", min: 1980, max: 2030 })}
      <div>
        <label className="label" htmlFor="ubah-transmisi">Transmisi</label>
        <select id="ubah-transmisi" name="transmisi" defaultValue={car.transmisi} className="masukan">
          <option value="otomatis">Otomatis (Matic)</option>
          <option value="manual">Manual</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="ubah-bahan_bakar">Bahan bakar</label>
        <select id="ubah-bahan_bakar" name="bahan_bakar" defaultValue={car.bahan_bakar} className="masukan">
          {BAHAN_BAKAR.map((b) => <option key={b}>{b}</option>)}
        </select>
      </div>
      {kolom("warna", "Warna", { required: true, maxLength: 40 })}
      <div>
        <label className="label" htmlFor="ubah-jarak_tempuh_km">Jarak tempuh (km)</label>
        <MasukanAngka id="ubah-jarak_tempuh_km" name="jarak_tempuh_km" required awal={car.jarak_tempuh_km} />
      </div>
      <div>
        <label className="label" htmlFor="ubah-harga">Harga jual</label>
        <MasukanAngka id="ubah-harga" name="harga" required awal={car.harga} awalan="Rp" />
      </div>
      <div>
        <label className="label" htmlFor="ubah-pajak">Pajak berlaku sampai</label>
        <input id="ubah-pajak" name="pajak_berlaku_sampai" type="month" defaultValue={car.pajak_berlaku_sampai?.slice(0, 7) ?? ""} className="masukan" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="ubah-kondisi">Kondisi</label>
        <textarea id="ubah-kondisi" name="kondisi" rows={2} maxLength={400} defaultValue={car.kondisi ?? ""} className="masukan" />
      </div>
      <div className="sm:col-span-2">{kolom("kelengkapan", "Kelengkapan", { maxLength: 300 })}</div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <TombolKirim className="tombol tombol-utama" proses="Menyimpan...">Simpan perubahan</TombolKirim>
        <Pesan hasil={hasil} />
      </div>
    </form>
  );
}

export function FormHapusMobil({ carId, nama }: { carId: number; nama: string }) {
  const [hasil, aksi] = useActionState(aksiHapusMobil, null);
  const [buka, setBuka] = useState(false);
  if (!buka) {
    return <button type="button" className="tombol text-aksen" onClick={() => setBuka(true)}><Trash2 size={15} aria-hidden="true" />Hapus mobil</button>;
  }
  return (
    <form action={aksi} className="space-y-2 rounded-k border border-aksen-garis bg-aksen-muda p-3 text-sm">
      <input type="hidden" name="car_id" value={carId} />
      <p className="font-semibold text-aksen">Hapus {nama}?</p>
      <p className="text-redup">Data mobil, foto, video, dan iklan buatan Rara ikut terhapus. Chat pembeli tetap ada. Tindakan ini tidak bisa dibatalkan.</p>
      <label className="label" htmlFor={`konfirmasi-${carId}`}>Ketik HAPUS untuk mengonfirmasi</label>
      <input id={`konfirmasi-${carId}`} name="konfirmasi" required autoComplete="off" className="masukan font-mono" placeholder="HAPUS" />
      <div className="flex flex-wrap gap-2">
        <TombolKirim className="tombol tombol-aksen" proses="Menghapus...">Hapus permanen</TombolKirim>
        <button type="button" className="tombol" onClick={() => setBuka(false)}>Batal</button>
      </div>
      <Pesan hasil={hasil} />
    </form>
  );
}

export function TombolHapusMedia({ mediaId }: { mediaId: number }) {
  return (
    <form action={aksiHapusMedia} onSubmit={(e) => { if (!window.confirm("Hapus foto/video ini?")) e.preventDefault(); }}>
      <input type="hidden" name="media_id" value={mediaId} />
      <TombolKirim className="tombol px-2 py-1 text-xs text-aksen" proses="..." aria-label="Hapus foto/video ini"><Trash2 size={13} aria-hidden="true" /></TombolKirim>
    </form>
  );
}

export function FormTambahMedia({ carId }: { carId: number }) {
  const router = useRouter();
  const [berkas, setBerkas] = useState<File[]>([]);
  const [label, setLabel] = useState<string[]>([]);
  const [proses, setProses] = useState<number | null>(null);
  const [hasil, setHasil] = useState<HasilAksi>(null);

  function pilih(e: React.ChangeEvent<HTMLInputElement>) {
    const daftar = [...(e.target.files ?? [])].slice(0, 6);
    setBerkas(daftar);
    setLabel(daftar.map(() => "lainnya"));
    setHasil(null);
  }

  function unggah(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!berkas.length) { setHasil({ ok: false, pesan: "Pilih foto atau video terlebih dahulu." }); return; }
    const data = new FormData();
    berkas.forEach((f, i) => { data.append("klip", f); data.append("label", label[i] ?? "lainnya"); });
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/mobil/${carId}/media`);
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) setProses(Math.round((ev.loaded / ev.total) * 100)); };
    xhr.onload = () => {
      let isi: { ok?: boolean; pesan?: string; jumlah?: number } = {};
      try { isi = JSON.parse(xhr.responseText); } catch { /* abaikan */ }
      setProses(null);
      if (xhr.status === 200 && isi.ok) {
        setHasil({ ok: true, pesan: `${isi.jumlah} foto/video ditambahkan. Tekan "Buat ulang video" bila ingin Rara memakai foto/video terbaru.` });
        setBerkas([]);
        setLabel([]);
        (e.target as HTMLFormElement).reset();
        router.refresh();
      } else setHasil({ ok: false, pesan: isi.pesan ?? "Unggahan gagal." });
    };
    xhr.onerror = () => { setProses(null); setHasil({ ok: false, pesan: "Koneksi terputus saat mengunggah." }); };
    setProses(0);
    xhr.send(data);
  }

  return (
    <form onSubmit={unggah} className="space-y-2 border-t border-garis p-3">
      <input id={`media-${carId}`} type="file" multiple accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp" onChange={pilih} className="sr-only" />
      <label htmlFor={`media-${carId}`} className="tombol w-full cursor-pointer justify-center border-dashed">
        <ImagePlus size={15} aria-hidden="true" />
        {berkas.length ? `${berkas.length} foto/video dipilih · ganti pilihan` : "Pilih foto/video dari HP"}
      </label>
      {berkas.length > 0 && (
        <ul className="space-y-1.5">
          {berkas.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-2 text-xs">
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <label className="sr-only" htmlFor={`label-baru-${i}`}>Bagian untuk {f.name}</label>
              <select id={`label-baru-${i}`} value={label[i]} onChange={(e) => setLabel((s) => s.map((x, j) => (j === i ? e.target.value : x)))} className="masukan w-auto py-1 text-xs">
                {LABEL_KLIP.map((l) => <option key={l} value={l}>{LABEL_KLIP_TAMPIL[l]}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}
      {proses !== null && <p className="text-xs text-redup" aria-live="polite">Mengunggah {proses}%...</p>}
      {berkas.length > 0 && <button className="tombol tombol-utama w-full" disabled={proses !== null}>Simpan {berkas.length} foto/video</button>}
      <Pesan hasil={hasil} />
    </form>
  );
}
