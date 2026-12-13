import { connection } from "next/server";
import { Check, CreditCard, Landmark, Lock, QrCode, X } from "lucide-react";
import { FormBuktiBayar } from "@/components/form-bukti-bayar";
import { Penyegar } from "@/components/penyegar";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import { formatRupiah } from "@/lib/format";
import { DAFTAR_PAKET, fiturPaket, PAKET, satuanHarga } from "@/lib/paket";
import { urlMedia } from "@/lib/media";
import { formatTanggal, formatTanggalJam } from "@/lib/waktu";
import { infoPaket } from "@/server/kuota";
import { infoRekening, LABEL_STATUS_BAYAR, pembayaranShowroom } from "@/server/langganan";
import { svgQr } from "@/server/qr";
import { ambilShowroom } from "@/server/repo";
import { wajibPemilik } from "@/server/sesi";

export const metadata = { title: "Langganan" };

function Pemakaian({ label, nilai, maks, keterangan }: { label: string; nilai: number; maks: number | null; keterangan: string }) {
  const rasio = maks === null ? 0 : Math.min(1, nilai / Math.max(1, maks));
  const penuh = maks !== null && maks > 0 && nilai >= maks;
  if (maks === 0) {
    return (
      <div className="rounded-k border border-dashed border-garis p-4">
        <p className="text-xs font-semibold text-redup">{label}</p>
        <p className="mt-1 text-base font-bold text-samar">Tidak termasuk paket ini</p>
        <p className="mt-1.5 text-xs text-samar">Tersedia di Paket Starter dan Pro.</p>
      </div>
    );
  }
  return (
    <div className="rounded-k border border-garis p-4">
      <p className="text-xs font-semibold text-redup">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">
        {nilai}<span className="text-base font-bold text-samar"> / {maks === null ? "tanpa batas" : maks}</span>
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-netral" aria-hidden="true">
        <div className={`h-full rounded-full ${penuh ? "bg-aksen" : "bg-utama"}`} style={{ width: `${maks === null ? 8 : Math.max(4, rasio * 100)}%` }} />
      </div>
      <p className={`mt-1.5 text-xs ${penuh ? "font-semibold text-aksen" : "text-samar"}`}>{penuh ? "Batas tercapai. Naikkan paket untuk menambah." : keterangan}</p>
    </div>
  );
}

export default async function HalamanLangganan() {
  await connection();
  const pengguna = await wajibPemilik();
  const sid = pengguna.showroom_id;
  const showroom = ambilShowroom(sid);
  const zona = showroom.zona_waktu;
  const info = infoPaket(sid);
  const rekening = infoRekening();
  const qr = rekening.qris ? await svgQr(rekening.qris) : null;
  const riwayat = pembayaranShowroom(sid);
  const menunggu = riwayat.some((p) => p.status === "menunggu_konfirmasi");
  const aturan = info.aturan;

  return (
    <>
      <Penyegar detik={15} />
      <JudulHalaman judul="Langganan & Pembayaran" keterangan="Semua paket mendapat 5 agen lengkap (Rara, Dimas, Fajar, Sinta, Lia). Bedanya hanya batas pemakaian." />

      <section className="kartu mb-5 p-5" aria-labelledby="j-paket">
        <div className="flex flex-wrap items-start gap-4">
          <span className="inline-flex size-11 items-center justify-center rounded-xl bg-utama-muda text-utama"><CreditCard size={20} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="judul-bagian">Paket aktif</p>
            <h2 id="j-paket" className="mt-0.5 flex flex-wrap items-center gap-2 text-xl font-extrabold tracking-tight">
              Paket {aturan.nama}
              {info.kode !== "gratis" && <Lencana nada="utama">Sisa {info.sisaHari} hari</Lencana>}
              {info.kedaluwarsa && <Lencana nada="aksen">Masa aktif {PAKET[info.paketTersimpan as "starter" | "pro"]?.nama ?? ""} habis</Lencana>}
            </h2>
            <p className="mt-1 text-sm text-redup">
              {info.kode === "gratis"
                ? info.kedaluwarsa
                  ? `Masa aktif paket berbayar berakhir ${info.berakhir ? formatTanggal(info.berakhir, { zona }) : ""}. Batas kembali ke Paket Gratis; data lama tetap aman dan tidak dihapus.`
                  : "Paket Gratis berlaku selamanya. Naikkan paket bila butuh lebih banyak mobil, video, akun karyawan, atau revisi video dengan Copilot."
                : `Aktif sampai ${formatTanggal(info.berakhir!, { hari: true, zona })}. Perpanjang sebelum habis agar batas tidak kembali ke Paket Gratis.`}
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Pemakaian label="Mobil aktif (belum terjual)" nilai={info.mobilAktif} maks={aturan.maksMobil} keterangan="Mobil terjual tidak dihitung" />
          <Pemakaian label={aturan.videoPer === "total" ? "Video iklan (seumur akun)" : "Video iklan bulan ini"} nilai={info.video} maks={aturan.maksVideo}
            keterangan={aturan.videoPer === "total" ? "Tidak bertambah tiap bulan. Video contoh saat daftar tidak dihitung" : "Kuota terisi lagi setiap tanggal 1"} />
          <Pemakaian label="Akun karyawan" nilai={info.karyawan} maks={aturan.maksKaryawan} keterangan="Ditambah di menu Pengaturan" />
          {aturan.maksRevisiPerMobil ? (
            <div className="rounded-k border border-garis p-4">
              <p className="text-xs font-semibold text-redup">Revisi video dengan Copilot</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight">{aturan.maksRevisiPerMobil}<span className="text-base font-bold text-samar"> kali per mobil</span></p>
              <p className="mt-1.5 text-xs text-samar">Sisa revisi tiap mobil terlihat di halaman detail mobil. Tidak mengurangi jatah video.</p>
            </div>
          ) : (
            <div className="rounded-k border border-dashed border-garis p-4">
              <p className="text-xs font-semibold text-redup">Revisi video dengan Copilot</p>
              <p className="mt-1 flex items-center gap-1.5 text-base font-bold text-samar"><Lock size={15} aria-hidden="true" />Tidak tersedia</p>
              <p className="mt-1.5 text-xs text-samar">Tersedia di Paket Starter dan Pro (3 kali per mobil).</p>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_440px]">
        <section aria-labelledby="j-pilih">
          <h2 id="j-pilih" className="judul-bagian mb-3">Pilih paket</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {DAFTAR_PAKET.map((p) => {
              const aktif = info.kode === p.kode;
              const rekomendasi = p.kode === "starter";
              return (
                <article key={p.kode} className={`kartu relative flex flex-col p-5 ${rekomendasi ? "border-utama ring-1 ring-utama" : ""}`}>
                  {rekomendasi && <span className="absolute -top-2.5 left-5 rounded-full bg-utama px-2.5 py-0.5 text-[11px] font-bold text-white">Paling direkomendasikan</span>}
                  <h3 className="text-lg font-extrabold">{p.nama}</h3>
                  <p className="mt-1 text-2xl font-extrabold tracking-tight"><span className="whitespace-nowrap">{p.harga ? formatRupiah(p.harga) : "Rp 0"}</span><span className="whitespace-nowrap text-sm font-semibold text-samar"> {satuanHarga(p)}</span></p>
                  <ul className="mt-4 flex-1 space-y-2 text-sm">
                    <li className="flex gap-2 font-semibold"><Check size={16} className="mt-0.5 shrink-0 text-utama" aria-hidden="true" />Kelima agen AI aktif</li>
                    {fiturPaket(p).map((f) => (
                      <li key={f.teks} className={`flex gap-2 ${f.ada ? "" : "text-samar"}`}>
                        {f.ada ? <Check size={16} className="mt-0.5 shrink-0 text-utama" aria-hidden="true" /> : <X size={16} className="mt-0.5 shrink-0 text-samar" aria-hidden="true" />}
                        <span>{f.ada ? f.teks : <><span className="sr-only">Tidak termasuk: </span>{f.teks}</>}</span>
                      </li>
                    ))}
                  </ul>
                  <p className={`mt-4 rounded-lg px-3 py-2 text-center text-xs font-semibold ${aktif ? "bg-utama-muda text-utama-tua" : "bg-netral text-redup"}`}>
                    {aktif ? "Paket Anda sekarang" : p.kode === "gratis" ? "Otomatis bila paket habis" : "Bayar di formulir sebelah"}
                  </p>
                </article>
              );
            })}
          </div>

          <section className="kartu mt-5" aria-labelledby="j-riwayat">
            <h2 id="j-riwayat" className="judul-bagian border-b border-garis px-4 py-3">Riwayat pembayaran</h2>
            {riwayat.length === 0 ? <Kosong>Belum ada pembayaran.</Kosong> : (
              <ul className="divide-y divide-garis">
                {riwayat.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">Paket {PAKET[r.paket].nama} · {formatRupiah(r.jumlah)}</p>
                      <p className="text-xs text-redup">Dikirim {formatTanggalJam(r.dibuat_pada, zona)}{r.alasan ? ` · Alasan ditolak: ${r.alasan}` : ""}</p>
                    </div>
                    <a href={urlMedia(r.bukti_path)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-utama hover:underline">Lihat bukti</a>
                    <Lencana nada={r.status === "disetujui" ? "utama" : r.status === "ditolak" ? "aksen" : "netral"}>{LABEL_STATUS_BAYAR[r.status]}</Lencana>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>

        <aside className="kartu h-fit p-5" aria-labelledby="j-bayar">
          <h2 id="j-bayar" className="text-lg font-extrabold">Naik atau perpanjang paket</h2>
          <p className="mt-1 text-sm text-redup">Transfer sesuai harga paket, lalu kirim foto bukti transfer. Paket aktif 30 hari setelah dikonfirmasi pengelola.</p>
          <div className="mt-4 space-y-3 rounded-k border border-garis bg-latar p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold"><Landmark size={16} className="text-utama" aria-hidden="true" />Transfer bank</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="text-samar">Bank</dt><dd className="font-semibold">{rekening.bank}</dd>
              <dt className="text-samar">Nomor rekening</dt><dd className="font-mono font-bold tracking-wide">{rekening.rekening}</dd>
              <dt className="text-samar">Atas nama</dt><dd className="font-semibold">{rekening.atasNama}</dd>
            </dl>
            {qr && (
              <div className="border-t border-garis pt-3">
                <p className="mb-2 flex items-center gap-2 font-semibold"><QrCode size={16} className="text-utama" aria-hidden="true" />Atau pindai QRIS</p>
                <div className="mx-auto size-40 rounded-k border border-garis bg-white p-1.5" role="img" aria-label="Kode QRIS pembayaran" dangerouslySetInnerHTML={{ __html: qr }} />
              </div>
            )}
            {rekening.contoh && <p className="text-xs text-samar">Nomor rekening ini hanya contoh untuk uji coba. Jangan transfer uang sungguhan.</p>}
          </div>
          <div className="mt-5">
            <FormBuktiBayar
              pilihan={DAFTAR_PAKET.filter((p) => p.kode !== "gratis").map((p) => ({ kode: p.kode as "starter" | "pro", nama: p.nama, harga: p.harga }))}
              awal={info.kode === "pro" ? "pro" : "starter"} menunggu={menunggu} />
          </div>
        </aside>
      </div>
    </>
  );
}
