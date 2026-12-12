"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatRupiah } from "@/lib/format";

type Pilihan = { kode: "starter" | "pro"; nama: string; harga: number };

export function FormBuktiBayar({ pilihan, awal, menunggu }: { pilihan: Pilihan[]; awal: "starter" | "pro"; menunggu: boolean }) {
  const router = useRouter();
  const [paket, setPaket] = useState(awal);
  const [kirim, setKirim] = useState(false);
  const [hasil, setHasil] = useState<{ ok: boolean; pesan: string } | null>(null);

  async function ajukan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setKirim(true);
    setHasil(null);
    try {
      const res = await fetch("/api/langganan", { method: "POST", body: new FormData(form) });
      const data = (await res.json()) as { ok: boolean; pesan: string };
      setHasil(data);
      if (data.ok) {
        form.reset();
        router.refresh();
      }
    } catch {
      setHasil({ ok: false, pesan: "Koneksi terputus. Coba kirim lagi." });
    } finally {
      setKirim(false);
    }
  }

  const dipilih = pilihan.find((p) => p.kode === paket)!;
  return (
    <form onSubmit={ajukan} className="space-y-4">
      <fieldset>
        <legend className="label">Paket yang dibayar</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {pilihan.map((p) => (
            <label key={p.kode} className={`flex cursor-pointer items-center gap-3 rounded-k border px-3 py-2.5 text-sm transition-colors ${paket === p.kode ? "border-utama bg-utama-muda" : "border-garis hover:border-garis-kuat"}`}>
              <input type="radio" name="paket" value={p.kode} checked={paket === p.kode} onChange={() => setPaket(p.kode)} className="accent-[#0E8A63]" />
              <span className="flex-1 font-semibold">{p.nama}</span>
              <span className="font-bold text-utama-tua">{formatRupiah(p.harga)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="bukti">Foto bukti transfer (JPG, PNG, atau WEBP, maksimal 5 MB)</label>
        <input id="bukti" name="bukti" type="file" required accept="image/jpeg,image/png,image/webp"
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-garis file:bg-netral file:px-3 file:py-1.5 file:font-semibold" />
      </div>
      <div>
        <label className="label" htmlFor="catatan">Catatan (opsional)</label>
        <input id="catatan" name="catatan" maxLength={300} className="masukan" placeholder="Contoh: transfer dari rekening BRI a.n. Anwar" />
      </div>
      {hasil && (
        <p role="status" className={`rounded-k border px-3 py-2 text-sm ${hasil.ok ? "border-utama-garis bg-utama-muda text-utama-tua" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>{hasil.pesan}</p>
      )}
      <button className="tombol tombol-utama w-full" disabled={kirim || menunggu}>
        {menunggu ? "Menunggu konfirmasi pembayaran sebelumnya" : kirim ? "Mengirim..." : `Kirim bukti bayar ${dipilih.nama} · ${formatRupiah(dipilih.harga)}`}
      </button>
    </form>
  );
}
