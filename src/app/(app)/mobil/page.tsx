import Link from "next/link";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import { LABEL_STATUS_MOBIL } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { infoPaket } from "@/server/kuota";
import { daftarMobilLengkap } from "@/server/kueri";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Mobil" };

const LABEL_VIDEO: Record<string, { teks: string; nada: "utama" | "aksen" | "netral" | "kuning" }> = {
  disetujui: { teks: "Iklan disetujui", nada: "utama" },
  draf: { teks: "Iklan menunggu persetujuan Anda", nada: "kuning" },
  ditolak: { teks: "Video ditolak", nada: "netral" },
};

export default async function HalamanMobil({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await connection();
  const { status, q } = await searchParams;
  const pengguna = await wajibMasuk();
  const mobil = daftarMobilLengkap(pengguna.showroom_id, { status, q });
  const paket = infoPaket(pengguna.showroom_id);
  const maks = paket.aturan.maksMobil;
  const penuh = maks !== null && paket.mobilAktif >= maks;
  return (
    <>
      <JudulHalaman judul="Mobil"
        keterangan={`${mobil.length} mobil · ${paket.mobilAktif}${maks === null ? "" : ` dari ${maks}`} mobil aktif (Paket ${paket.aturan.nama})`}
        aksi={penuh ? <span className="tombol pointer-events-none opacity-60"><Plus size={16} aria-hidden="true" />Batas paket tercapai</span>
          : <Link href="/mobil/baru" className="tombol tombol-utama"><Plus size={16} aria-hidden="true" />Tambah mobil</Link>} />
      {penuh && (
        <p className="mb-4 rounded-k border border-emas-garis bg-emas-muda px-3 py-2 text-sm text-[#7A4B0F]">
          Paket {paket.aturan.nama} maksimal {maks} mobil aktif. Tandai mobil yang sudah terjual, hapus mobil lama, atau{" "}
          {pengguna.peran === "pemilik" ? <Link href="/langganan" className="font-semibold underline">naikkan paket</Link> : "minta pemilik menaikkan paket"}.
        </p>
      )}
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <label className="sr-only" htmlFor="q">Cari mobil</label>
        <input id="q" name="q" defaultValue={q} placeholder="Cari merek, model, atau tahun" className="masukan max-w-xs" />
        <label className="sr-only" htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={status ?? ""} className="masukan w-auto">
          <option value="">Semua status</option>
          <option value="tersedia">Tersedia</option>
          <option value="dipesan">Dipesan</option>
          <option value="terjual">Terjual</option>
        </select>
        <button className="tombol">Terapkan</button>
      </form>
      <div className="kartu overflow-x-auto">
        {mobil.length === 0 ? <Kosong>Tidak ada mobil yang cocok.</Kosong> : (
          <table className="tabel min-w-[760px]">
            <thead>
              <tr><th>Mobil</th><th>Transmisi</th><th className="text-right">Jarak tempuh</th><th className="text-right">Harga</th><th>Status</th><th>Iklan</th><th className="text-right">Peminat</th></tr>
            </thead>
            <tbody>
              {mobil.map((c) => {
                const gambar = c.poster ?? c.foto;
                const v = c.video_status ? LABEL_VIDEO[c.video_status] : null;
                return (
                  <tr key={c.id} className="hover:bg-latar">
                    <td>
                      <Link href={`/mobil/${c.id}`} className="flex items-center gap-3">
                        <span className="block h-11 w-16 shrink-0 overflow-hidden rounded-k border border-garis bg-netral">
                          {gambar && <img src={urlMedia(gambar)} alt="" className="size-full object-cover" />}
                        </span>
                        <span>
                          <span className="block font-semibold">{c.merek} {c.model} {c.tahun}</span>
                          <span className="block text-xs text-redup">{[c.varian, c.warna].filter(Boolean).join(" · ")}</span>
                        </span>
                      </Link>
                    </td>
                    <td>{LABEL_TRANSMISI[c.transmisi] ?? c.transmisi}</td>
                    <td className="text-right">{formatAngka(c.jarak_tempuh_km)} km</td>
                    <td className="text-right font-semibold">{formatRupiah(c.harga)}</td>
                    <td><Lencana nada={c.status === "tersedia" ? "utama" : "netral"}>{LABEL_STATUS_MOBIL[c.status]}</Lencana></td>
                    <td>{v ? <Lencana nada={v.nada}>{v.teks}</Lencana> : <span className="text-xs text-samar">Belum ada video</span>}</td>
                    <td className="text-right">{c.jumlah_lead}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
