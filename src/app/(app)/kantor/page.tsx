import Link from "next/link";
import { connection } from "next/server";
import { X } from "lucide-react";
import { aksiBuatLaporan, aksiJalankanSinta, aksiPerintah } from "@/app/aksi";
import { FormBuatUlangVideo } from "@/components/form-mobil";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { Inisial, JudulHalaman, Kosong, Lencana, Titik } from "@/components/ui";
import { KantorVirtual } from "@/components/kantor-3d/kantor-virtual";
import type { DataAgen3D, DataMobil3D, DataTugas3D } from "@/components/kantor-3d/jenis";
import { AGEN, infoAgen } from "@/lib/agen";
import { formatRupiah, namaMobilPendek, persen } from "@/lib/format";
import type { Agen, AgentActivity } from "@/lib/types";
import { relatif } from "@/lib/waktu";
import { aktivitasTerbaru, asetMenunggu, daftarLead, statusMeja, type StatusMeja } from "@/server/kueri";
import { ambilShowroom, daftarMobil } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Kantor Virtual" };

const CONTOH_PERINTAH: Record<Agen, string> = {
  rara: "Contoh: buat ulang video Avanza",
  dimas: "Contoh: sampaikan bahwa showroom tutup pada hari libur nasional",
  sinta: "Contoh: jalankan tindak lanjut sekarang",
  fajar: "Contoh: simulasi Xpander dp 30%",
  lia: "Contoh: buat laporan hari ini",
};

/** Warna cat mobil di aula 3D sesuai nama warna di data mobil (mis. "Putih" atau "Abu-abu metalik"). */
const WARNA_3D: [RegExp, string][] = [
  [/putih|white/i, "#EDEDEA"], [/hitam|black/i, "#1D1F22"], [/silver|perak|abu|grey|gray/i, "#A9AEB3"], [/merah|maroon|red/i, "#B3262D"],
  [/biru|blue|navy/i, "#2D4E8A"], [/hijau|green/i, "#2F5D46"], [/kuning|yellow/i, "#D9B13B"], [/coklat|cokelat|brown|bronze/i, "#6B4A32"],
  [/oranye|orange|jingga/i, "#D9732B"], [/emas|gold|champagne|sampanye/i, "#C9A35A"],
];

function warna3d(nama: string): string | undefined {
  return WARNA_3D.find(([pola]) => pola.test(nama))?.[1];
}

function Meja({ m, nomor, dipilih, zona }: { m: StatusMeja; nomor: number; dipilih: boolean; zona: string }) {
  const info = infoAgen(m.kode)!;
  return (
    <Link href={`/kantor?agen=${m.kode}`} scroll={false} aria-label={`Buka meja ${info.nama}`}
      className={`kartu block p-4 transition-colors hover:border-utama ${dipilih ? "border-utama ring-1 ring-utama" : ""}`}>
      <div className="flex items-start gap-3">
        <Inisial huruf={info.inisial} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">{info.nama}</p>
            <span className="text-[11px] font-semibold text-samar">Meja {nomor}</span>
          </div>
          <p className="text-xs text-redup">{info.peran}</p>
        </div>
      </div>
      <p className={`mt-3 flex items-center gap-1.5 text-sm font-semibold ${m.aktif ? "text-utama" : "text-samar"}`}>
        <Titik warna={m.aktif ? "hijau" : "abu"} />
        <span className="truncate">{m.aktif ? m.status : "Menunggu"}</span>
      </p>
      <p className="mt-1 line-clamp-2 min-h-8 text-xs text-redup">
        {m.terakhir ? `${m.terakhir.ringkasan} · ${relatif(m.terakhir.waktu, new Date().getTime(), zona)}` : "Belum ada pekerjaan."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-garis pt-2.5 text-xs">
        <span className="font-semibold">{m.tugasHariIni} tugas hari ini</span>
        <span className="ml-auto flex gap-1.5">
          {m.menunggu > 0 && <Lencana nada="aksen">Menunggu persetujuan</Lencana>}
          {m.mode === "copilot" && <Lencana nada="utama">Dibantu AI</Lencana>}
        </span>
      </div>
    </Link>
  );
}

function BarisAktivitas({ a, zona }: { a: AgentActivity; zona: string }) {
  const info = infoAgen(a.agen);
  const warna = a.status === "gagal" ? "aksen" : a.status === "berjalan" ? "hijau" : a.status === "menunggu_persetujuan" ? "kuning" : "abu";
  return (
    <li className="flex gap-3 px-4 py-2.5">
      <Inisial huruf={info?.inisial ?? "?"} ukuran="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm"><span className="font-semibold">{info?.nama}</span> <span className="whitespace-pre-line text-redup">{a.ringkasan}</span></p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-samar">
          <Titik warna={warna} />
          {a.status === "menunggu_persetujuan" ? "Menunggu persetujuan" : a.status === "berjalan" ? "Berjalan" : a.status === "gagal" ? "Gagal" : "Selesai"}
          {" · "}{relatif(a.waktu, new Date().getTime(), zona)}{a.mode === "copilot" ? " · dibantu AI" : ""}
        </p>
      </div>
    </li>
  );
}

function PanelAgen({ kode, sid }: { kode: Agen; sid: number }) {
  const info = infoAgen(kode)!;
  const riwayat = aktivitasTerbaru(sid, 15, kode);
  const mobil = daftarMobil(sid);
  const showroom = ambilShowroom(sid);
  return (
    <aside id="panel-agen" className="kartu flex scroll-mt-20 flex-col" aria-label={`Panel ${info.nama}`}>
      <div className="flex items-start gap-3 border-b border-garis p-4">
        <Inisial huruf={info.inisial} ukuran="lg" />
        <div className="flex-1">
          <h2 className="text-lg font-extrabold">{info.nama}</h2>
          <p className="text-sm text-redup">{info.peran} · {info.tugas}</p>
        </div>
        <Link href="/kantor" scroll={false} className="tombol px-2" aria-label="Tutup panel"><X size={16} /></Link>
      </div>
      <div className="space-y-3 border-b border-garis p-4">
        {kode === "rara" && (
          <div className="space-y-2">
            {mobil.length > 0 && <FormBuatUlangVideo mobil={mobil.map((c) => ({ id: c.id, nama: namaMobilPendek(c) }))} />}
            <Link href="/mobil/baru" className="tombol">Tambah mobil + foto/video</Link>
          </div>
        )}
        {kode === "sinta" && (
          <form action={aksiJalankanSinta} className="flex flex-wrap items-center gap-2">
            <TombolKirim className="tombol tombol-utama">Jalankan sekarang</TombolKirim>
            <span className="text-xs text-redup">Sinta langsung mengirim pengingat ke pembeli yang belum membalas, tanpa menunggu jadwal.</span>
          </form>
        )}
        {kode === "lia" && (
          <form action={aksiBuatLaporan} className="flex flex-wrap items-center gap-2">
            <TombolKirim className="tombol tombol-utama">Buat laporan sekarang</TombolKirim>
            <Link href="/laporan" className="tombol">Lihat laporan</Link>
          </form>
        )}
        {kode === "dimas" && <Link href="/pembeli" className="tombol tombol-utama">Buka kotak masuk pembeli</Link>}
        {kode === "fajar" && <p className="text-sm text-redup">Bunga kredit {persen(showroom.bunga_flat_per_tahun)} per tahun, tenor 1–5 tahun. Ubah di <Link href="/pengaturan" className="font-semibold text-utama">Pengaturan</Link>.</p>}
        <form action={aksiPerintah} className="space-y-2">
          <input type="hidden" name="agen" value={kode} />
          <label className="label" htmlFor="teks-perintah">Beri perintah</label>
          <textarea id="teks-perintah" name="teks" rows={2} required minLength={2} maxLength={500} className="masukan" placeholder={CONTOH_PERINTAH[kode]} />
          <TombolKirim className="tombol">Kirim perintah</TombolKirim>
        </form>
      </div>
      <div className="flex-1">
        <h3 className="judul-bagian px-4 pt-3">Riwayat pekerjaan</h3>
        {riwayat.length ? <ul className="divide-y divide-garis">{riwayat.map((a) => <BarisAktivitas key={a.id} a={a} zona={showroom.zona_waktu} />)}</ul> : <Kosong>Belum ada pekerjaan.</Kosong>}
      </div>
    </aside>
  );
}

export default async function HalamanKantor({ searchParams }: { searchParams: Promise<{ agen?: string }> }) {
  await connection();
  const pengguna = await wajibMasuk();
  const { agen } = await searchParams;
  const dipilih = AGEN.find((a) => a.kode === agen)?.kode;
  const sid = pengguna.showroom_id;
  const meja = statusMeja(sid);
  const menunggu = asetMenunggu(sid);
  const perluPemilik = daftarLead(sid, { status: "perlu_pemilik" });
  const linimasa = aktivitasTerbaru(sid, 25);
  const showroom = ambilShowroom(sid);
  const zona = showroom.zona_waktu;
  const agen3d: DataAgen3D[] = meja.map((m) => {
    const info = infoAgen(m.kode)!;
    const tanda = m.menunggu > 0 || (m.kode === "dimas" && perluPemilik.length > 0);
    return {
      kode: m.kode,
      nama: info.nama,
      peran: info.peran,
      aktif: m.aktif,
      status: m.status,
      tanda,
      ringkasan: m.terakhir?.ringkasan,
    };
  });
  const mobil3d: DataMobil3D[] = daftarMobil(sid).filter((c) => c.status === "tersedia").slice(0, 3)
    .map((c) => ({ id: c.id, nama: namaMobilPendek(c), harga: formatRupiah(c.harga), warna: warna3d(c.warna) }));
  const tugas3d: DataTugas3D[] = linimasa.slice(0, 4).map((a) => ({
    id: a.id,
    agen: infoAgen(a.agen)?.nama ?? a.agen,
    ringkasan: a.ringkasan,
    berjalan: a.status === "berjalan",
  }));
  return (
    <>
      <Penyegar detik={4} />
      <JudulHalaman judul="Kantor Virtual" keterangan={`Lihat lima agen ${showroom.nama} bekerja. Klik meja atau agen untuk melihat pekerjaannya dan memberi perintah. Ingin berkeliling? Klik lantai atau pakai tombol panah.`} />
      <div className={`grid gap-5 ${dipilih ? "xl:grid-cols-[1fr_400px]" : ""}`}>
        <div className="min-w-0 space-y-5">
          <KantorVirtual agen={agen3d} mobil={mobil3d} tugas={tugas3d} namaPemain={pengguna.nama} namaShowroom={showroom.nama} dipilih={dipilih ?? null} daftar={(
            <section aria-label="Denah kantor" className="rounded-k border border-dashed border-garis bg-netral/60 p-3 sm:p-4">
              <p className="judul-bagian mb-3">Denah kantor · {showroom.nama}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {meja.map((m, i) => <Meja key={m.kode} m={m} nomor={i + 1} dipilih={m.kode === dipilih} zona={zona} />)}
                <div className="hidden rounded-k border border-dashed border-garis p-4 text-xs text-samar lg:block">
                  <p className="font-semibold text-redup">Ruang pemilik</p>
                  <p className="mt-1">{pengguna.nama} menerima laporan Lia dan pertanyaan yang perlu dijawab langsung.</p>
                </div>
              </div>
            </section>
          )} />
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="kartu" aria-labelledby="judul-persetujuan">
              <h2 id="judul-persetujuan" className="judul-bagian border-b border-garis px-4 py-3">Menunggu persetujuan</h2>
              {menunggu.length === 0 && perluPemilik.length === 0 ? <Kosong>Tidak ada yang menunggu.</Kosong> : (
                <ul className="divide-y divide-garis">
                  {menunggu.map((a) => (
                    <li key={a.car_id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <Titik warna="kuning" />
                      <span className="flex-1">Iklan {a.merek} {a.model} {a.tahun} dari Rara menunggu persetujuan Anda</span>
                      <Link href={`/mobil/${a.car_id}`} className="tombol">Tinjau</Link>
                    </li>
                  ))}
                  {perluPemilik.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <Titik warna="aksen" />
                      <span className="flex-1">{l.nama} menunggu jawaban pemilik</span>
                      <Link href={`/pembeli?lead=${l.id}`} className="tombol">Balas</Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="kartu" aria-labelledby="judul-linimasa">
              <h2 id="judul-linimasa" className="judul-bagian border-b border-garis px-4 py-3">Linimasa aktivitas</h2>
              {linimasa.length ? <ul className="max-h-[520px] divide-y divide-garis overflow-y-auto">{linimasa.map((a) => <BarisAktivitas key={a.id} a={a} zona={zona} />)}</ul> : <Kosong>Belum ada aktivitas.</Kosong>}
            </section>
          </div>
        </div>
        {dipilih && <PanelAgen kode={dipilih} sid={sid} />}
      </div>
    </>
  );
}
