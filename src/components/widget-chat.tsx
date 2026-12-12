"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { IsiPesan } from "@/components/isi-pesan";

type Pesan = { id: number; arah: "masuk" | "keluar"; pengirim: string; isi: string; lampiran: string | null; tombol: { teks: string; data: string }[]; waktu: string };

export function WidgetChat({ slug, carId, namaShowroom, saran }: { slug: string; carId?: number | null; namaShowroom: string; saran?: string[] }) {
  const [nama, setNama] = useState<string | null>(null);
  const [siap, setSiap] = useState(false);
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [mengetik, setMengetik] = useState(false);
  const [teks, setTeks] = useState("");
  const [isiNama, setIsiNama] = useState("");
  const [isiTelepon, setIsiTelepon] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [kirim, setKirim] = useState(false);
  const terakhir = useRef(0);
  const daftar = useRef<HTMLOListElement>(null);

  const muat = useCallback(async () => {
    try {
      const res = await fetch(`/api/katalog/chat?${new URLSearchParams({ slug, setelah: String(terakhir.current) })}`, { cache: "no-store" });
      const data = (await res.json()) as { lead: { nama: string } | null; pesan: Pesan[]; mengetik: boolean };
      setNama(data.lead?.nama ?? null);
      setMengetik(data.mengetik);
      if (data.pesan.length) {
        terakhir.current = data.pesan[data.pesan.length - 1].id;
        setPesan((lama) => [...lama, ...data.pesan.filter((p) => !lama.some((l) => l.id === p.id))]);
      }
    } catch { /* coba lagi pada putaran berikutnya */ }
    setSiap(true);
  }, [slug]);

  useEffect(() => {
    const awal = setTimeout(muat, 0);
    const id = setInterval(muat, 3000);
    return () => { clearTimeout(awal); clearInterval(id); };
  }, [muat]);

  useEffect(() => {
    daftar.current?.scrollTo({ top: daftar.current.scrollHeight, behavior: "smooth" });
  }, [pesan.length, mengetik]);

  async function kirimData(body: Record<string, unknown>) {
    setGalat(null);
    setKirim(true);
    try {
      const res = await fetch("/api/katalog/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, slug }) });
      const data = (await res.json()) as { ok: boolean; pesan?: string; lead?: { nama: string } };
      if (!data.ok) setGalat(data.pesan ?? "Pesan gagal dikirim.");
      if (data.lead) setNama(data.lead.nama);
      await muat();
      if (data.ok && body.aksi !== "mulai") setMengetik(true);
      return data.ok;
    } catch {
      setGalat("Koneksi terputus. Coba lagi.");
      return false;
    } finally {
      setKirim(false);
    }
  }

  return (
    <section className={`kartu flex flex-col ${nama ? "h-[560px]" : ""}`} aria-label="Chat dengan Dimas">
      <div className="border-b border-garis px-4 py-3">
        <p className="font-bold">Tanya Dimas</p>
        <p className="text-xs text-redup">Layanan pembeli {namaShowroom}. Dibalas otomatis 24 jam.</p>
      </div>
      {!siap ? <p className="p-4 text-sm text-samar">Memuat...</p> : !nama ? (
        <form className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" onSubmit={async (e) => { e.preventDefault(); await kirimData({ aksi: "mulai", nama: isiNama, telepon: isiTelepon, car_id: carId ?? null }); }}>
          <div className="rounded-k border border-garis bg-latar px-3 py-2.5 text-sm text-redup">
            <p className="font-semibold text-teks">Halo, saya Dimas dari {namaShowroom}.</p>
            <p className="mt-1">Tanyakan apa saja: stok mobil, harga, cicilan, atau jadwal melihat mobil. Isi nama Anda dulu untuk mulai.</p>
          </div>
          <div>
            <label className="label" htmlFor="nama-pengunjung">Nama</label>
            <input id="nama-pengunjung" className="masukan" value={isiNama} onChange={(e) => setIsiNama(e.target.value)} required minLength={2} maxLength={60} autoComplete="name" placeholder="Contoh: Budi" />
          </div>
          <div>
            <label className="label" htmlFor="telepon-pengunjung">Nomor HP (boleh kosong)</label>
            <input id="telepon-pengunjung" type="tel" className="masukan" value={isiTelepon} onChange={(e) => setIsiTelepon(e.target.value)} maxLength={30} autoComplete="tel" inputMode="tel" placeholder="Contoh: 0812-3456-7890" />
            <p className="mt-1 text-xs text-samar">Agar pemilik showroom bisa menghubungi Anda bila perlu.</p>
          </div>
          {galat && <p role="alert" className="text-sm text-aksen">{galat}</p>}
          <button className="tombol tombol-utama" disabled={kirim}>Mulai chat</button>
        </form>
      ) : (
        <>
          <ol ref={daftar} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {pesan.length === 0 && (
              <li className="text-sm text-redup">
                Halo, {nama}. Silakan ajukan pertanyaan.
                {saran && <div className="mt-2 flex flex-wrap gap-1.5">{saran.map((s) => (
                  <button key={s} type="button" className="tombol py-1 text-xs" onClick={() => kirimData({ aksi: "pesan", teks: s, car_id: carId ?? null })}>{s}</button>
                ))}</div>}
              </li>
            )}
            {pesan.map((p) => (
              <li key={p.id} className={`flex ${p.arah === "masuk" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-k border px-3 py-2 text-sm ${p.arah === "masuk" ? "border-utama-garis bg-utama-muda" : "border-garis bg-panel"}`}>
                  <p className="mb-0.5 text-[11px] font-bold text-redup">{p.pengirim}</p>
                  <IsiPesan isi={p.isi} lampiran={p.lampiran?.startsWith("lokasi:") ? p.lampiran : p.lampiran ? `${p.lampiran}` : null} />
                  {p.tombol.length > 0 && (
                    <div className="mt-2 flex flex-col gap-1">
                      {p.tombol.map((t) => (
                        <button key={t.data} type="button" disabled={kirim} className="tombol justify-start py-1 text-xs" onClick={() => kirimData({ aksi: "tombol", data: t.data })}>{t.teks}</button>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
            {mengetik && <li className="text-xs text-samar">Petugas sedang mengetik...</li>}
          </ol>
          {galat && <p role="alert" className="border-t border-garis px-4 py-2 text-xs text-aksen">{galat}</p>}
          <form className="flex gap-2 border-t border-garis p-3" onSubmit={async (e) => {
            e.preventDefault();
            const isi = teks.trim();
            if (!isi) return;
            if (await kirimData({ aksi: "pesan", teks: isi, car_id: carId ?? null })) setTeks("");
          }}>
            <label className="sr-only" htmlFor="teks-chat">Pesan</label>
            <input id="teks-chat" className="masukan flex-1" value={teks} onChange={(e) => setTeks(e.target.value)} maxLength={1000} placeholder="Tulis pertanyaan..." autoComplete="off" />
            <button className="tombol tombol-utama px-3" disabled={kirim || !teks.trim()} aria-label="Kirim pesan"><Send size={16} /></button>
          </form>
        </>
      )}
    </section>
  );
}
