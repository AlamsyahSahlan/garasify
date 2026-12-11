"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { LABEL_KLIP } from "@/lib/types";

type Baris = { kunci: number; file: File | null; label: string };

const LABEL_TAMPIL: Record<string, string> = { depan: "Depan", samping: "Samping/berkeliling", interior: "Interior", dasbor: "Dasbor", mesin: "Mesin/lampu", lainnya: "Lainnya" };

const CONTOH = {
  merek: "Mazda", model: "MX-5", varian: "2.0 Roadster", tahun: "2017", transmisi: "otomatis", bahan_bakar: "Bensin", warna: "Merah (Soul Red)",
  jarak_tempuh_km: "31000", harga: "615000000", pajak_berlaku_sampai: "2027-10", kondisi: "Atap kain normal, mesin halus, ban baru", kelengkapan: "BPKB, STNK, buku servis, kunci cadangan",
};

export function FormMobilBaru() {
  const router = useRouter();
  const [baris, setBaris] = useState<Baris[]>([{ kunci: 1, file: null, label: "depan" }]);
  const [tebak, setTebak] = useState(false);
  const [contoh, setContoh] = useState(false);
  const [progres, setProgres] = useState<number | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [isian, setIsian] = useState<Record<string, string>>({ transmisi: "otomatis", bahan_bakar: "Bensin" });

  const ubah = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setIsian((s) => ({ ...s, [k]: e.target.value }));

  function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGalat(null);
    const form = new FormData(e.currentTarget);
    form.delete("klip");
    form.delete("label");
    const terisi = baris.filter((b) => b.file);
    for (const b of terisi) {
      if (b.file!.size > 100 * 1024 * 1024) { setGalat(`${b.file!.name} melebihi 100 MB.`); return; }
      form.append("klip", b.file!);
      form.append("label", b.label);
    }
    if (!terisi.length && !contoh) { setGalat("Unggah minimal 1 video atau foto, atau centang klip contoh."); return; }
    if (tebak) form.set("tebak_otomatis", "1");
    if (contoh && !terisi.length) form.set("pakai_contoh", "1");
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/mobil");
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) setProgres(Math.round((ev.loaded / ev.total) * 100)); };
    xhr.onload = () => {
      let hasil: { ok?: boolean; id?: number; pesan?: string } = {};
      try { hasil = JSON.parse(xhr.responseText); } catch { /* abaikan */ }
      if (xhr.status === 200 && hasil.ok && hasil.id) router.push(`/mobil/${hasil.id}`);
      else { setProgres(null); setGalat(hasil.pesan ?? "Gagal menyimpan mobil."); }
    };
    xhr.onerror = () => { setProgres(null); setGalat("Koneksi terputus saat mengunggah."); };
    setProgres(0);
    xhr.send(form);
  }

  const kolom = (nama: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={nama}>{label}</label>
      <input id={nama} name={nama} className="masukan" value={isian[nama] ?? ""} onChange={ubah(nama)} {...props} />
    </div>
  );

  return (
    <form onSubmit={kirim} className="grid gap-5 lg:grid-cols-[1fr_420px]">
      <section className="kartu p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="judul-bagian">Data mobil</h2>
          <button type="button" className="text-xs font-semibold text-utama hover:underline" onClick={() => setIsian({ ...CONTOH })}>Isi data contoh</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {kolom("merek", "Merek", { required: true, maxLength: 40, placeholder: "Toyota" })}
          {kolom("model", "Model", { required: true, maxLength: 40, placeholder: "Avanza" })}
          {kolom("varian", "Varian", { maxLength: 60, placeholder: "1.5 G CVT" })}
          {kolom("tahun", "Tahun", { required: true, type: "number", min: 1980, max: 2030, inputMode: "numeric" })}
          <div>
            <label className="label" htmlFor="transmisi">Transmisi</label>
            <select id="transmisi" name="transmisi" className="masukan" value={isian.transmisi} onChange={ubah("transmisi")}>
              <option value="otomatis">Otomatis (Matic)</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="bahan_bakar">Bahan bakar</label>
            <select id="bahan_bakar" name="bahan_bakar" className="masukan" value={isian.bahan_bakar} onChange={ubah("bahan_bakar")}>
              {["Bensin", "Diesel", "Hibrida", "Listrik"].map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          {kolom("warna", "Warna", { required: true, maxLength: 40, placeholder: "Silver" })}
          {kolom("jarak_tempuh_km", "Jarak tempuh (km)", { required: true, type: "number", min: 0, inputMode: "numeric" })}
          {kolom("harga", "Harga (Rp)", { required: true, type: "number", min: 1000000, step: 1000, inputMode: "numeric", placeholder: "195000000" })}
          {kolom("pajak_berlaku_sampai", "Pajak berlaku sampai", { type: "month" })}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="kondisi">Kondisi</label>
            <textarea id="kondisi" name="kondisi" rows={2} maxLength={400} className="masukan" value={isian.kondisi ?? ""} onChange={ubah("kondisi")} />
          </div>
          <div className="sm:col-span-2">
            {kolom("kelengkapan", "Kelengkapan", { maxLength: 300, placeholder: "BPKB, STNK, buku servis, kunci cadangan" })}
          </div>
        </div>
      </section>
      <section className="kartu flex flex-col p-4">
        <h2 className="judul-bagian mb-1">Klip video dan foto</h2>
        <p className="mb-3 text-xs text-redup">1–5 video MP4/MOV (maks. 60 detik, 100 MB) dan/atau foto. Beri label agar Rara menyusun urutan depan, samping, interior, dasbor, mesin.</p>
        <ul className="space-y-2">
          {baris.map((b, i) => (
            <li key={b.kunci} className="rounded-k border border-garis p-2">
              <label className="sr-only" htmlFor={`file-${b.kunci}`}>Berkas {i + 1}</label>
              <input id={`file-${b.kunci}`} type="file" accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp" className="block w-full text-xs file:mr-2 file:rounded-k file:border file:border-garis file:bg-netral file:px-2 file:py-1 file:font-semibold"
                onChange={(e) => setBaris((s) => s.map((x) => (x.kunci === b.kunci ? { ...x, file: e.target.files?.[0] ?? null } : x)))} />
              <div className="mt-2 flex gap-2">
                <label className="sr-only" htmlFor={`label-${b.kunci}`}>Label berkas {i + 1}</label>
                <select id={`label-${b.kunci}`} className="masukan py-1 text-sm" disabled={tebak} value={b.label}
                  onChange={(e) => setBaris((s) => s.map((x) => (x.kunci === b.kunci ? { ...x, label: e.target.value } : x)))}>
                  {LABEL_KLIP.map((l) => <option key={l} value={l}>{LABEL_TAMPIL[l]}</option>)}
                </select>
                {baris.length > 1 && (
                  <button type="button" className="tombol px-2" aria-label={`Hapus berkas ${i + 1}`} onClick={() => setBaris((s) => s.filter((x) => x.kunci !== b.kunci))}><Trash2 size={15} /></button>
                )}
              </div>
            </li>
          ))}
        </ul>
        {baris.length < 6 && (
          <button type="button" className="tombol mt-2 self-start" onClick={() => setBaris((s) => [...s, { kunci: Date.now(), file: null, label: LABEL_KLIP[Math.min(s.length, 5)] }])}>
            <Plus size={15} aria-hidden="true" />Tambah berkas
          </button>
        )}
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={tebak} onChange={(e) => setTebak(e.target.checked)} />Tebak otomatis (label mengikuti urutan unggah)</label>
        <label className="mt-1 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={contoh} onChange={(e) => setContoh(e.target.checked)} />
          <span>Tanpa unggahan: pakai 4 klip contoh Mazda MX-5 merah dari folder demo</span></label>
        <div className="mt-auto pt-4">
          {galat && <p role="alert" className="mb-2 rounded-k border border-[#EBC7AE] bg-aksen-muda px-3 py-2 text-sm text-aksen">{galat}</p>}
          {progres !== null && (
            <div className="mb-2" aria-live="polite">
              <div className="h-2 overflow-hidden rounded-k bg-netral"><div className="h-full bg-utama" style={{ width: `${progres}%` }} /></div>
              <p className="mt-1 text-xs text-redup">{progres < 100 ? `Mengunggah ${progres}%` : "Menyimpan dan menyerahkan ke Rara..."}</p>
            </div>
          )}
          <button className="tombol tombol-utama w-full" disabled={progres !== null}>Simpan dan buat video iklan</button>
        </div>
      </section>
    </form>
  );
}
