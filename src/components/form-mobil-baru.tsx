"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Film, ImageIcon, ImagePlus, Trash2 } from "lucide-react";
import { MasukanAngka } from "@/components/masukan-angka";
import { LABEL_KLIP, LABEL_KLIP_TAMPIL } from "@/lib/types";
import { tebakLabel } from "@/agents/rara-logika";

type Berkas = { kunci: string; file: File; label: string };

const MAKS_BERKAS = 6;
const BATAS_MB = 100;

const CONTOH = {
  merek: "Toyota", model: "Voxy", varian: "1.8 Hybrid", tahun: "2020", transmisi: "otomatis", bahan_bakar: "Hibrida", warna: "Hitam",
  jarak_tempuh_km: "47000", harga: "385000000", pajak_berlaku_sampai: "2027-10", kondisi: "Cat hitam orisinal, sistem hybrid normal, kabin bersih", kelengkapan: "BPKB, STNK, buku servis, kunci cadangan",
};

function ukuran(byte: number) {
  return byte >= 1024 * 1024 ? `${(byte / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(byte / 1024))} KB`;
}

function Wajib() {
  return <span className="text-aksen" aria-hidden="true"> *</span>;
}

export function FormMobilBaru() {
  const router = useRouter();
  const pilihRef = useRef<HTMLInputElement>(null);
  const [berkas, setBerkas] = useState<Berkas[]>([]);
  const [contoh, setContoh] = useState(false);
  const [progres, setProgres] = useState<number | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [isian, setIsian] = useState<Record<string, string>>({ transmisi: "otomatis", bahan_bakar: "Bensin" });

  const ubah = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setIsian((s) => ({ ...s, [k]: e.target.value }));

  function tambahBerkas(e: React.ChangeEvent<HTMLInputElement>) {
    const baru = [...(e.target.files ?? [])];
    e.target.value = "";
    setGalat(null);
    setBerkas((s) => {
      const gabung = [...s, ...baru.map((file, i) => ({ kunci: `${file.name}-${file.size}-${Date.now()}-${i}`, file, label: tebakLabel(s.length + i) }))];
      if (gabung.length > MAKS_BERKAS) setGalat(`Maksimal ${MAKS_BERKAS} foto/video. Sisanya tidak dimasukkan.`);
      return gabung.slice(0, MAKS_BERKAS);
    });
  }

  function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGalat(null);
    const form = new FormData(e.currentTarget);
    form.delete("klip");
    form.delete("label");
    for (const b of berkas) {
      if (b.file.size > BATAS_MB * 1024 * 1024) { setGalat(`${b.file.name} lebih dari ${BATAS_MB} MB. Pilih video yang lebih pendek.`); return; }
      form.append("klip", b.file);
      form.append("label", b.label);
    }
    if (!berkas.length && !contoh) { setGalat("Pilih minimal 1 foto atau video mobil."); return; }
    if (contoh && !berkas.length) form.set("pakai_contoh", "1");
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
      <label className="label" htmlFor={nama}>{label}{props.required && <Wajib />}</label>
      <input id={nama} name={nama} className="masukan" value={isian[nama] ?? ""} onChange={ubah(nama)} {...props} />
    </div>
  );
  const angka = (nama: string, label: string, props: { placeholder: string; awalan?: string; bantuan?: string }) => (
    <div>
      <label className="label" htmlFor={nama}>{label}<Wajib /></label>
      <MasukanAngka id={nama} name={nama} required nilai={isian[nama] ?? ""} onUbah={(v) => setIsian((s) => ({ ...s, [nama]: v }))}
        placeholder={props.placeholder} awalan={props.awalan} />
      {props.bantuan && <p className="mt-1 text-xs text-samar">{props.bantuan}</p>}
    </div>
  );

  return (
    <form onSubmit={kirim} className="grid gap-5 lg:grid-cols-[1fr_420px]">
      <section className="kartu p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="judul-bagian">Data mobil</h2>
          <p className="text-xs text-samar">Tanda <span className="text-aksen">*</span> wajib diisi</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {kolom("merek", "Merek", { required: true, maxLength: 40, placeholder: "contoh: Toyota" })}
          {kolom("model", "Model", { required: true, maxLength: 40, placeholder: "contoh: Avanza" })}
          {kolom("varian", "Tipe (boleh kosong)", { maxLength: 60, placeholder: "contoh: 1.5 G" })}
          {kolom("tahun", "Tahun", { required: true, type: "number", min: 1980, max: 2030, inputMode: "numeric", placeholder: "contoh: 2021" })}
          <div>
            <label className="label" htmlFor="transmisi">Transmisi<Wajib /></label>
            <select id="transmisi" name="transmisi" className="masukan" value={isian.transmisi} onChange={ubah("transmisi")}>
              <option value="otomatis">Otomatis (Matic)</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="bahan_bakar">Bahan bakar<Wajib /></label>
            <select id="bahan_bakar" name="bahan_bakar" className="masukan" value={isian.bahan_bakar} onChange={ubah("bahan_bakar")}>
              {["Bensin", "Diesel", "Hibrida", "Listrik"].map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          {kolom("warna", "Warna", { required: true, maxLength: 40, placeholder: "contoh: Silver" })}
          {angka("jarak_tempuh_km", "Jarak tempuh (km)", { placeholder: "contoh: 45.000", bantuan: "Lihat angka di speedometer (odometer)." })}
          {angka("harga", "Harga jual", { placeholder: "contoh: 195.000.000", awalan: "Rp" })}
          {kolom("pajak_berlaku_sampai", "Pajak berlaku sampai (boleh kosong)", { type: "month" })}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="kondisi">Kondisi (boleh kosong)</label>
            <textarea id="kondisi" name="kondisi" rows={2} maxLength={400} className="masukan" value={isian.kondisi ?? ""} onChange={ubah("kondisi")}
              placeholder="contoh: Mesin halus, AC dingin, cat orisinal, tidak pernah banjir" />
          </div>
          <div className="sm:col-span-2">
            {kolom("kelengkapan", "Surat dan kelengkapan (boleh kosong)", { maxLength: 300, placeholder: "contoh: BPKB, STNK, buku servis, kunci cadangan" })}
          </div>
        </div>
      </section>
      <section className="kartu flex flex-col p-4">
        <h2 className="judul-bagian mb-1">Foto dan video mobil<Wajib /></h2>
        <p className="mb-3 text-xs text-redup">Pilih sampai {MAKS_BERKAS} foto atau video sekaligus dari HP. Video paling lama 1 menit (maks. {BATAS_MB} MB). Rara memakai semuanya untuk membuat video iklan.</p>
        <input ref={pilihRef} id="pilih-berkas" type="file" multiple accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp" className="sr-only" onChange={tambahBerkas} />
        <button type="button" onClick={() => pilihRef.current?.click()} disabled={berkas.length >= MAKS_BERKAS}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-garis-kuat bg-latar px-4 py-6 text-center transition-colors hover:border-emas hover:bg-emas-muda/40 disabled:opacity-50">
          <ImagePlus size={24} aria-hidden="true" className="text-utama" />
          <span className="text-sm font-semibold text-teks">{berkas.length ? "Tambah foto/video lagi" : "Pilih foto/video dari HP"}</span>
          <span className="text-xs text-samar">{berkas.length} dari {MAKS_BERKAS} dipilih</span>
        </button>
        {berkas.length > 0 && (
          <>
            <p className="mt-3 text-xs text-redup">Bagian mobil sudah ditebak sesuai urutan. Ganti bila kurang tepat.</p>
            <ul className="mt-1.5 space-y-2">
              {berkas.map((b, i) => {
                const video = b.file.type.startsWith("video/");
                return (
                  <li key={b.kunci} className="flex items-center gap-2 rounded-k border border-garis p-2">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-netral text-redup">
                      {video ? <Film size={15} aria-hidden="true" /> : <ImageIcon size={15} aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">{b.file.name}</span>
                      <span className="block text-[11px] text-samar">{video ? "Video" : "Foto"} · {ukuran(b.file.size)}</span>
                    </span>
                    <label className="sr-only" htmlFor={`label-${i}`}>Bagian mobil untuk {b.file.name}</label>
                    <select id={`label-${i}`} className="masukan w-auto py-1 text-xs" value={b.label}
                      onChange={(e) => setBerkas((s) => s.map((x) => (x.kunci === b.kunci ? { ...x, label: e.target.value } : x)))}>
                      {LABEL_KLIP.map((l) => <option key={l} value={l}>{LABEL_KLIP_TAMPIL[l]}</option>)}
                    </select>
                    <button type="button" className="tombol px-2 py-1" aria-label={`Hapus ${b.file.name}`} onClick={() => setBerkas((s) => s.filter((x) => x.kunci !== b.kunci))}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <details className="mt-4 rounded-k border border-garis bg-latar/60 px-3 py-2 text-sm">
          <summary className="cursor-pointer text-xs font-semibold text-redup">Untuk percobaan (tanpa mobil sungguhan)</summary>
          <div className="mt-2 space-y-2 pb-1">
            <button type="button" className="tombol py-1 text-xs" onClick={() => setIsian({ ...CONTOH })}>Isi data mobil contoh</button>
            <label className="flex items-start gap-2 text-xs text-redup">
              <input type="checkbox" className="mt-0.5" checked={contoh} onChange={(e) => setContoh(e.target.checked)} />
              <span>Pakai 5 video contoh Toyota Voxy hitam bila tidak memilih foto/video sendiri</span>
            </label>
          </div>
        </details>
        <div className="mt-auto pt-4">
          {galat && <p role="alert" className="mb-2 rounded-k border border-aksen-garis bg-aksen-muda px-3 py-2 text-sm text-aksen">{galat}</p>}
          {progres !== null && (
            <div className="mb-2" aria-live="polite">
              <div className="h-2 overflow-hidden rounded-k bg-netral"><div className="h-full bg-utama" style={{ width: `${progres}%` }} /></div>
              <p className="mt-1 text-xs text-redup">{progres < 100 ? `Mengunggah ${progres}%` : "Menyimpan dan menyerahkan ke Rara..."}</p>
            </div>
          )}
          <button className="tombol tombol-utama w-full" disabled={progres !== null}>Simpan dan buat video iklan</button>
          <p className="mt-2 text-center text-xs text-samar">Setelah disimpan, Rara membuat video iklan sekitar 1 menit.</p>
        </div>
      </section>
    </form>
  );
}