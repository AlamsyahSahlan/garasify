import { connection } from "next/server";
import { aksiKeluarAdmin } from "@/app/aksi";
import { FormKeputusanBayar, FormMasukAdmin, FormResetSandiAdmin } from "@/components/form-admin";
import { Logo } from "@/components/logo";
import { Kosong, Lencana, Titik } from "@/components/ui";
import { formatRupiah } from "@/lib/format";
import { NAMA_APLIKASI } from "@/lib/merek";
import { PAKET, paketBerlaku } from "@/lib/paket";
import { urlMedia } from "@/lib/media";
import { formatTanggal, formatTanggalJam } from "@/lib/waktu";
import { adminMasuk, kunciAdmin } from "@/server/admin";
import { getSetting } from "@/server/db";
import { daftarPembayaranAdmin, LABEL_STATUS_BAYAR } from "@/server/langganan";
import { periksaDatabase, periksaFfmpeg, type HasilPeriksa } from "@/server/periksa";
import { workerHidup } from "@/server/kueri";
import { daftarShowroom } from "@/server/repo";

export const metadata = { title: "Admin pengelola" };

export default async function HalamanAdmin() {
  await connection();
  const adaKunci = !!kunciAdmin();
  const masuk = adaKunci && (await adminMasuk());

  if (!masuk) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
        <Logo ukuran={32} />
        <h1 className="mt-6 text-2xl font-extrabold tracking-tight">Admin pengelola {NAMA_APLIKASI}</h1>
        <p className="mt-1 mb-6 text-sm text-redup">Halaman ini untuk pengelola aplikasi: mengonfirmasi bukti bayar paket Starter dan Pro dari semua showroom.</p>
        <div className="kartu p-5">
          {adaKunci ? <FormMasukAdmin /> : (
            <p className="text-sm text-redup">Kunci admin belum diatur. Tambahkan baris <code className="rounded bg-netral px-1 font-mono">KEMUDI_ADMIN_KUNCI=kunci-rahasia-anda</code> (minimal 8 karakter) di file <code className="font-mono">.env.local</code>, lalu jalankan ulang aplikasi.</p>
          )}
        </div>
        <p className="mt-4 text-xs text-samar">Tanpa membuka web: <code className="font-mono">npm run admin -- daftar</code>, <code className="font-mono">npm run admin -- setujui 1</code>, atau <code className="font-mono">npm run admin -- tolak 1 &quot;alasan&quot;</code>.</p>
      </main>
    );
  }

  const pembayaran = daftarPembayaranAdmin();
  const menunggu = pembayaran.filter((p) => p.status === "menunggu_konfirmasi");
  const showroom = daftarShowroom();
  // Pemeriksaan teknis (dipindah dari Pengaturan pemilik agar pemilik tidak melihat istilah teknis).
  const simpanan = getSetting("status_sistem");
  const statusWorker = simpanan ? (JSON.parse(simpanan) as { waktu: string; hasil: HasilPeriksa[] }) : null;
  const hidup = workerHidup();
  const periksa: HasilPeriksa[] = [
    periksaDatabase(),
    await periksaFfmpeg(),
    statusWorker?.hasil.find((h) => h.nama === "Copilot") ?? { nama: "Copilot", ok: false, pesan: "Belum diperiksa. Pemeriksaan dilakukan saat pekerja latar dimulai.", perbaikan: "Jalankan npm run demo." },
    { nama: "Pekerja latar", ok: hidup, pesan: hidup ? "Berjalan (antrean, Telegram, penjadwal)." : "Tidak berjalan.", perbaikan: "Jalankan npm run demo agar web dan pekerja latar berjalan bersamaan." },
  ];
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center gap-3">
        <Logo ukuran={28} />
        <h1 className="flex-1 text-xl font-extrabold tracking-tight">Admin pengelola</h1>
        <form action={aksiKeluarAdmin}><button className="tombol">Keluar admin</button></form>
      </header>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section className="kartu" aria-labelledby="j-status">
          <h2 id="j-status" className="judul-bagian border-b border-garis px-4 py-3">Status sistem {statusWorker && <span className="normal-case tracking-normal">· diperiksa {formatTanggalJam(statusWorker.waktu)}</span>}</h2>
          <ul className="divide-y divide-garis">
            {periksa.map((h) => (
              <li key={h.nama} className="px-4 py-2.5 text-sm">
                <p className="flex items-center gap-2"><Titik warna={h.ok ? "hijau" : "aksen"} /><span className="w-28 font-semibold">{h.nama}</span><span className="flex-1 text-redup">{h.pesan}</span></p>
                {!h.ok && h.perbaikan && <p className="ml-4 mt-1 text-xs text-redup">Cara memperbaiki: {h.perbaikan}</p>}
              </li>
            ))}
          </ul>
        </section>
        <section className="kartu" aria-labelledby="j-reset">
          <h2 id="j-reset" className="judul-bagian border-b border-garis px-4 py-3">Bantu akun lupa kata sandi</h2>
          <p className="px-4 pt-3 text-sm text-redup">Untuk pemilik yang belum menautkan Telegram. Kata sandi sementara muncul sekali; sampaikan kepada pemilik akun.</p>
          <FormResetSandiAdmin />
        </section>
      </div>

      <section className="kartu mb-6" aria-labelledby="j-menunggu">
        <h2 id="j-menunggu" className="judul-bagian border-b border-garis px-4 py-3">Menunggu konfirmasi ({menunggu.length})</h2>
        {menunggu.length === 0 ? <Kosong>Tidak ada bukti bayar yang menunggu.</Kosong> : (
          <ul className="divide-y divide-garis">
            {menunggu.map((p) => (
              <li key={p.id} className="grid gap-4 p-4 md:grid-cols-[160px_1fr]">
                <a href={urlMedia(p.bukti_path)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-k border border-garis bg-netral">
                  <img src={urlMedia(p.bukti_path)} alt={`Bukti bayar #${p.id}`} className="aspect-[3/4] w-full object-cover" />
                </a>
                <div className="space-y-3">
                  <div>
                    <p className="font-bold">#{p.id} · {p.nama_showroom} <span className="font-normal text-redup">({p.slug})</span></p>
                    <p className="text-sm text-redup">Paket {PAKET[p.paket].nama} · {formatRupiah(p.jumlah)} · dikirim {formatTanggalJam(p.dibuat_pada)}</p>
                    <p className="text-sm text-redup">Pengirim: {p.email_pengirim ?? "-"}{p.catatan ? ` · Catatan: ${p.catatan}` : ""}</p>
                  </div>
                  <FormKeputusanBayar id={p.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="kartu" aria-labelledby="j-showroom">
          <h2 id="j-showroom" className="judul-bagian border-b border-garis px-4 py-3">Showroom terdaftar ({showroom.length})</h2>
          {showroom.length === 0 ? <Kosong>Belum ada showroom.</Kosong> : (
            <ul className="divide-y divide-garis">
              {showroom.map((s) => {
                const kode = paketBerlaku(s);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                    <span className="flex-1 font-semibold">{s.nama} <span className="font-normal text-samar">· {s.kota}</span></span>
                    <Lencana nada={kode === "gratis" ? "netral" : "utama"}>{PAKET[kode].nama}</Lencana>
                    {kode !== "gratis" && s.paket_berakhir && <span className="text-xs text-redup">sampai {formatTanggal(s.paket_berakhir, { pendek: true })}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="kartu" aria-labelledby="j-riwayat">
          <h2 id="j-riwayat" className="judul-bagian border-b border-garis px-4 py-3">Riwayat keputusan</h2>
          {pembayaran.filter((p) => p.status !== "menunggu_konfirmasi").length === 0 ? <Kosong>Belum ada.</Kosong> : (
            <ul className="divide-y divide-garis">
              {pembayaran.filter((p) => p.status !== "menunggu_konfirmasi").map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                  <span className="flex-1">#{p.id} {p.nama_showroom} · {PAKET[p.paket].nama}{p.alasan ? ` · ${p.alasan}` : ""}</span>
                  <Lencana nada={p.status === "disetujui" ? "utama" : "aksen"}>{LABEL_STATUS_BAYAR[p.status]}</Lencana>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
