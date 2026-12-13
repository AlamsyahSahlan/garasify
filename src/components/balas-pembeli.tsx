"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, FileText, Film, LoaderCircle, Paperclip, Send, X } from "lucide-react";
import { aksiBalasManual } from "@/app/aksi";
import { BATAS_LAMPIRAN_MB, ekstensi, jenisUnggahan, MAKS_LAMPIRAN, TERIMA_LAMPIRAN, type JenisUnggahan } from "@/lib/lampiran";

type Pilihan = { kunci: string; file: File; jenis: JenisUnggahan; url: string | null };
type Proses = { ke: number; dari: number; persen: number };

function ukuran(byte: number) {
  return byte >= 1024 * 1024 ? `${(byte / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(byte / 1024))} KB`;
}

function lepas(p: Pilihan) {
  if (p.url) URL.revokeObjectURL(p.url);
}

/** Mengunggah satu berkas ke chat pembeli sambil melaporkan persen unggahan. */
function unggah(leadId: number, file: File, isi: string, onProgres: (persen: number) => void): Promise<{ ok: boolean; pesan?: string }> {
  return new Promise((selesai) => {
    const form = new FormData();
    form.append("berkas", file);
    form.append("isi", isi);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/pembeli/${leadId}/lampiran`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgres(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      let hasil: { ok?: boolean; pesan?: string } = {};
      try { hasil = JSON.parse(xhr.responseText); } catch { /* abaikan */ }
      selesai(xhr.status === 200 && hasil.ok ? { ok: true } : { ok: false, pesan: hasil.pesan ?? "Berkas gagal dikirim. Coba lagi." });
    };
    xhr.onerror = () => selesai({ ok: false, pesan: "Koneksi terputus. Coba kirim lagi." });
    xhr.send(form);
  });
}

/**
 * Kolom balasan chat pembeli: teks, serta foto, video, dan dokumen seperti di WhatsApp/Instagram.
 * Berkas bisa dipilih lewat ikon klip, ditempel (Ctrl+V), atau diseret ke kolom ini. Teks menjadi keterangan berkas pertama.
 */
export function BalasPembeli({ leadId, telegram }: { leadId: number; telegram: boolean }) {
  const router = useRouter();
  const pilihRef = useRef<HTMLInputElement>(null);
  const [teks, setTeks] = useState("");
  const [pilihan, setPilihan] = useState<Pilihan[]>([]);
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState<Proses | null>(null);
  const [kirimTeks, setKirimTeks] = useState(false);
  const [seret, setSeret] = useState(false);
  const sibuk = !!proses || kirimTeks;

  const tersimpan = useRef<Pilihan[]>([]);
  useEffect(() => { tersimpan.current = pilihan; }, [pilihan]);
  useEffect(() => () => tersimpan.current.forEach(lepas), []);

  function tambah(daftar: FileList | File[]) {
    if (sibuk) return;
    const salah: string[] = [];
    const baru: Pilihan[] = [];
    for (const file of Array.from(daftar)) {
      const jenis = jenisUnggahan(file.name);
      if (!jenis) { salah.push(`${file.name}: format belum didukung (pakai JPG, PNG, WEBP, MP4, MOV, WEBM, PDF, Word, Excel, PowerPoint, TXT, atau CSV)`); continue; }
      const batas = BATAS_LAMPIRAN_MB[jenis];
      if (file.size > batas * 1024 * 1024) { salah.push(`${file.name} melebihi ${batas} MB`); continue; }
      baru.push({ kunci: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`, file, jenis, url: jenis === "dokumen" ? null : URL.createObjectURL(file) });
    }
    const sisa = Math.max(0, MAKS_LAMPIRAN - pilihan.length);
    if (baru.length > sisa) {
      baru.slice(sisa).forEach(lepas);
      salah.push(`Maksimal ${MAKS_LAMPIRAN} berkas sekali kirim`);
    }
    setPilihan([...pilihan, ...baru.slice(0, sisa)]);
    setGalat(salah.length ? `${salah.join(". ")}.` : null);
  }

  function hapus(kunci: string) {
    const p = pilihan.find((x) => x.kunci === kunci);
    if (p) lepas(p);
    setPilihan(pilihan.filter((x) => x.kunci !== kunci));
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    const isi = teks.trim();
    if (sibuk || (!isi && !pilihan.length)) return;
    setGalat(null);
    if (!pilihan.length) {
      setKirimTeks(true);
      const form = new FormData();
      form.set("lead_id", String(leadId));
      form.set("isi", isi);
      try {
        await aksiBalasManual(form);
        setTeks("");
        router.refresh();
      } catch {
        setGalat("Balasan gagal dikirim. Coba lagi.");
      } finally {
        setKirimTeks(false);
      }
      return;
    }
    const daftar = [...pilihan];
    for (let i = 0; i < daftar.length; i++) {
      setProses({ ke: i + 1, dari: daftar.length, persen: 0 });
      const hasil = await unggah(leadId, daftar[i].file, i === 0 ? isi : "", (persen) => setProses({ ke: i + 1, dari: daftar.length, persen }));
      if (!hasil.ok) {
        // Berkas yang sudah terkirim dibuang dari daftar; sisanya bisa dikirim ulang.
        setPilihan(daftar.slice(i));
        setGalat(hasil.pesan ?? "Berkas gagal dikirim.");
        setProses(null);
        router.refresh();
        return;
      }
      lepas(daftar[i]);
      if (i === 0) setTeks("");
    }
    setPilihan([]);
    setProses(null);
    router.refresh();
  }

  return (
    <form onSubmit={kirim} aria-label="Balas calon pembeli"
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setSeret(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSeret(false); }}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setSeret(false); tambah(e.dataTransfer.files); } }}
      className={`border-t border-garis p-3 transition-colors ${seret ? "bg-emas-muda/50" : ""}`}>
      {pilihan.length > 0 && (
        <ul className="mb-2 flex gap-2 overflow-x-auto pb-1 pt-1.5" aria-label="Lampiran yang akan dikirim">
          {pilihan.map((p, i) => {
            const ext = ekstensi(p.file.name);
            const Ikon = /^(xls|xlsx|csv)$/.test(ext) ? FileSpreadsheet : FileText;
            const sedang = proses?.ke === i + 1;
            return (
              <li key={p.kunci} className="relative shrink-0">
                {p.jenis === "foto" && <img src={p.url!} alt={`Pratinjau ${p.file.name}`} className="size-20 rounded-k border border-garis object-cover" />}
                {p.jenis === "video" && (
                  <div className="relative size-20 overflow-hidden rounded-k border border-garis bg-netral">
                    <video src={p.url!} muted playsInline preload="metadata" className="size-full object-cover" aria-label={`Pratinjau ${p.file.name}`} />
                    <span className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded bg-black/60 px-1 text-[10px] font-semibold text-white"><Film size={10} aria-hidden="true" />Video</span>
                  </div>
                )}
                {p.jenis === "dokumen" && (
                  <div className="flex h-20 w-48 items-center gap-2 rounded-k border border-garis bg-panel px-2.5">
                    <Ikon size={24} className="shrink-0 text-utama" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold" title={p.file.name}>{p.file.name}</span>
                      <span className="block text-[11px] uppercase text-samar">{ext} · {ukuran(p.file.size)}</span>
                    </span>
                  </div>
                )}
                {sedang && (
                  <span className="absolute inset-x-1.5 bottom-1.5 h-1.5 overflow-hidden rounded-full bg-white/80" aria-hidden="true">
                    <span className="block h-full bg-utama transition-all" style={{ width: `${proses.persen}%` }} />
                  </span>
                )}
                <button type="button" onClick={() => hapus(p.kunci)} disabled={sibuk} aria-label={`Batalkan ${p.file.name}`}
                  className="absolute -right-1.5 -top-1.5 inline-flex size-6 items-center justify-center rounded-full bg-[#16171A] text-white shadow disabled:opacity-40">
                  <X size={13} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <input ref={pilihRef} type="file" multiple accept={TERIMA_LAMPIRAN} className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(e) => { if (e.target.files) tambah(e.target.files); e.target.value = ""; }} />
        <button type="button" onClick={() => pilihRef.current?.click()} disabled={sibuk || pilihan.length >= MAKS_LAMPIRAN}
          className="tombol self-end px-2.5 py-2" aria-label="Lampirkan foto, video, atau dokumen" title="Lampirkan foto, video, atau dokumen">
          <Paperclip size={18} aria-hidden="true" />
        </button>
        <label className="sr-only" htmlFor="isi-balasan">Balasan pemilik</label>
        <textarea id="isi-balasan" rows={2} maxLength={2000} value={teks} onChange={(e) => setTeks(e.target.value)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); tambah(e.clipboardData.files); } }}
          className="masukan min-w-0 flex-1"
          placeholder={pilihan.length ? "Tambahkan keterangan (boleh kosong)." : telegram ? "Tulis balasan. Terkirim ke Telegram pembeli sebagai pemilik." : "Tulis balasan sebagai pemilik."} />
        <button className="tombol tombol-utama self-end" disabled={sibuk || (!teks.trim() && !pilihan.length)}>
          {sibuk ? <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}Kirim
        </button>
      </div>
      {proses && <p className="mt-1.5 text-xs text-redup" aria-live="polite">Mengirim berkas {proses.ke} dari {proses.dari} · {proses.persen}%</p>}
      {galat && <p role="alert" className="mt-2 rounded-k border border-aksen-garis bg-aksen-muda px-3 py-2 text-sm text-aksen">{galat}</p>}
      {!pilihan.length && !galat && !proses && (
        <p className="mt-1.5 text-[11px] text-samar">Ikon klip: kirim foto, video (maks. 50 MB), atau dokumen PDF/Word/Excel. Bisa juga tempel gambar (Ctrl+V) atau seret berkas ke sini.</p>
      )}
    </form>
  );
}
