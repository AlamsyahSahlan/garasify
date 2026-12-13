import { notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { Download, History, ImageDown } from "lucide-react";
import { aksiGunakanVersi, aksiSetujuiAset, aksiStatusMobil } from "@/app/aksi";
import { FormBuatUlangVideo, FormHapusMobil, FormTambahMedia, FormUbahMobil, TombolHapusMedia } from "@/components/form-mobil";
import { KalkulatorCicilan } from "@/components/kalkulator-cicilan";
import { Penyegar } from "@/components/penyegar";
import { PanelRevisiVideo } from "@/components/revisi-video";
import { TombolKirim } from "@/components/tombol-kirim";
import { TombolSalin } from "@/components/tombol-salin";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import { LABEL_STATUS_MOBIL } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI, namaMobil } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { tautanBot } from "@/lib/telegram-aturan";
import { PESAN_REVISI_KHUSUS_BERBAYAR, pesanRevisiHabis } from "@/lib/paket";
import { klipEfektif } from "@/lib/pengaturan-video";
import { LABEL_KLIP_TAMPIL, type AdAsset } from "@/lib/types";
import { formatBulanTahun, formatTanggalJam } from "@/lib/waktu";
import { cekKuotaVideo, infoPaket } from "@/server/kuota";
import { antreanMobil, jobRaraAktif, jobRaraTerakhir, statusTelegram } from "@/server/kueri";
import { ambilShowroom, mediaMobil, mobilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";
import { daftarVersi, pengaturanAktif, revisiTerpakai, riwayatRevisi, versiAktif, versiPembeli } from "@/server/video-versi";

const JUDUL_TEKS: Record<string, string> = { teks_olx: "OLX", teks_facebook: "Facebook Marketplace", teks_instagram: "Instagram & TikTok", teks_telegram: "Telegram" };
const NADA_STATUS = { disetujui: "utama", draf: "kuning", ditolak: "netral" } as const;
const LABEL_STATUS_ASET = { disetujui: "Disetujui", draf: "Menunggu persetujuan Anda", ditolak: "Ditolak" };
const LABEL_VIDEO = { video_tegak: "Video tegak · untuk Reels, TikTok, dan Story", video_mendatar: "Video mendatar · untuk YouTube dan Facebook" } as const;

function TombolPersetujuan({ aset, paket = false }: { aset: AdAsset; paket?: boolean }) {
  if (aset.status !== "draf") return null;
  return (
    <div className="flex gap-2">
      <form action={aksiSetujuiAset}>
        <input type="hidden" name="id" value={aset.id} /><input type="hidden" name="status" value="disetujui" />
        {paket && <input type="hidden" name="paket" value="1" />}
        <TombolKirim className="tombol tombol-utama">{paket ? "Setujui iklan" : "Setujui"}</TombolKirim>
      </form>
      <form action={aksiSetujuiAset}>
        <input type="hidden" name="id" value={aset.id} /><input type="hidden" name="status" value="ditolak" />
        {paket && <input type="hidden" name="paket" value="1" />}
        <TombolKirim className="tombol">Tolak</TombolKirim>
      </form>
    </div>
  );
}

export default async function HalamanDetailMobil({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ versi?: string }> }) {
  await connection();
  const { id } = await params;
  const { versi: versiDiminta } = await searchParams;
  const pengguna = await wajibMasuk();
  const sid = pengguna.showroom_id;
  const car = mobilShowroom(sid, Number(id));
  if (!car) notFound();
  const media = mediaMobil(car.id);
  const showroom = ambilShowroom(sid);
  const zona = showroom.zona_waktu;
  const kuotaVideo = cekKuotaVideo(sid);
  const antrean = antreanMobil(sid, car.id);
  const job = jobRaraAktif(car.id);
  const terakhir = jobRaraTerakhir(car.id);
  // Riwayat versi video: versi aktif (tampil bawaan), versi untuk pembeli, dan versi yang sedang dilihat (?versi=N).
  const semuaVersi = daftarVersi(car.id).filter((v) => v.tegak || v.mendatar);
  const aktif = versiAktif(car.id);
  const untukPembeli = versiPembeli(car.id);
  const dilihat = semuaVersi.find((v) => String(v.versi) === versiDiminta) ?? aktif;
  const melihatLama = !!dilihat && !!aktif && dilihat.versi !== aktif.versi;
  const terbaru = dilihat?.dibuat_pada;
  const vTegak = dilihat?.tegak;
  const vDatar = dilihat?.mendatar;
  const teks = (dilihat?.teks ?? []).sort((a, b) => Object.keys(JUDUL_TEKS).indexOf(a.jenis) - Object.keys(JUDUL_TEKS).indexOf(b.jenis));
  const adaDraf = !melihatLama && dilihat?.status === "draf";
  const revisi = riwayatRevisi(sid, car.id).map((r) => ({
    id: r.id, perintah: r.perintah, ringkasan: r.ringkasan, mode: r.mode, status: r.status, gratis: r.gratis === 1, versi: r.versi,
    waktu: formatTanggalJam(r.dibuat_pada, zona), gagal: r.job_status === "gagal" ? (r.job_error ?? "galat tidak dikenal").slice(0, 160) : null,
  }));
  const pengaturan = pengaturanAktif(sid, car.id);
  const klipPanel = klipEfektif(pengaturan.klip, media).map((k) => {
    const m = media.find((x) => x.id === k.media_id);
    return {
      media_id: k.media_id, jenis: k.jenis, durasi: k.durasi, sembunyi: k.sembunyi, teks: k.jenis_teks === "kustom" ? k.teks : null,
      durasiAsli: m?.durasi_detik ?? null,
      nama: `${LABEL_KLIP_TAMPIL[k.label] ?? k.label} · ${k.jenis === "foto" ? "foto" : `video${m?.durasi_detik ? ` ${Math.round(m.durasi_detik)} dtk` : ""}`}`,
    };
  });
  const tg = statusTelegram(sid);
  const kuota = infoPaket(sid);
  // Revisi video dengan Copilot: khusus Starter/Pro, batas per mobil dari PAKET.
  const batasRevisi = kuota.aturan.maksRevisiPerMobil;
  const sisaRevisi = Math.max(0, batasRevisi - revisiTerpakai(sid, car.id));
  const pemilik = pengguna.peran === "pemilik";
  const kunciRevisi = !batasRevisi
    ? { jenis: "paket" as const, pesan: PESAN_REVISI_KHUSUS_BERBAYAR, pemilik }
    : sisaRevisi === 0 ? { jenis: "habis" as const, pesan: pesanRevisiHabis(batasRevisi), pemilik } : null;
  const sisaKuota = kuota.aturan.videoPer === "total"
    ? `sisa ${Math.max(0, kuota.aturan.maksVideo - kuota.video)} dari ${kuota.aturan.maksVideo} video`
    : `sisa ${Math.max(0, kuota.aturan.maksVideo - kuota.video)} dari ${kuota.aturan.maksVideo} video bulan ini`;

  return (
    <>
      <Penyegar detik={job ? 3 : 8} />
      <JudulHalaman judul={namaMobil(car)} keterangan={`${car.warna} · ${LABEL_TRANSMISI[car.transmisi]} · ${formatRupiah(car.harga)}`}
        aksi={<>
          {tg.tersambung && tg.username && (
            <TombolSalin teks={tautanBot(tg.username, car.id)} label="Salin tautan Telegram mobil ini" />
          )}
          <FormBuatUlangVideo carId={car.id} nonaktif={!!job} sisaKuota={sisaKuota} />
        </>} />

      {job && (
        <section className="kartu mb-5 p-4" aria-live="polite">
          <p className="text-sm font-semibold">Rara sedang bekerja: {job.keterangan ?? "Menunggu giliran di antrean"}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-k bg-netral"><div className="h-full bg-utama transition-all" style={{ width: `${job.progres}%` }} /></div>
          <p className="mt-1 text-xs text-redup">{job.progres}% · biasanya selesai sekitar 1 menit</p>
        </section>
      )}
      {!job && !kuotaVideo.ok && (
        <p role="alert" className="mb-5 rounded-k border border-emas-garis bg-emas-muda px-3 py-2 text-sm text-[#7A4B0F]">{kuotaVideo.pesan}</p>
      )}
      {!job && terakhir?.status === "gagal" && (
        <p role="alert" className="mb-5 rounded-k border border-aksen-garis bg-aksen-muda px-3 py-2 text-sm text-aksen">Pembuatan video terakhir gagal: {terakhir.error}</p>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <section className="kartu" aria-labelledby="j-iklan">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-garis px-4 py-3">
              <h2 id="j-iklan" className="judul-bagian">Iklan dari Rara {dilihat && <span className="normal-case tracking-normal">· Versi {dilihat.versi}{terbaru ? ` · ${formatTanggalJam(terbaru, zona)}` : ""}</span>}</h2>
              {adaDraf && vTegak && <TombolPersetujuan aset={vTegak} paket />}
            </div>
            {semuaVersi.length > 1 && (
              <nav aria-label="Riwayat versi video" className="flex flex-wrap items-center gap-1.5 border-b border-garis px-4 py-2.5">
                <History size={14} className="text-samar" aria-hidden="true" />
                <span className="mr-1 text-xs font-semibold text-samar">Versi video:</span>
                {semuaVersi.map((v) => {
                  const ket = v.versi === aktif?.versi ? (v.status === "draf" ? "aktif · draf" : "aktif") : v.versi === untukPembeli?.versi ? "dikirim ke pembeli" : null;
                  const dipilih = v.versi === dilihat?.versi;
                  return (
                    <Link key={v.versi} href={v.versi === aktif?.versi ? `/mobil/${car.id}` : `/mobil/${car.id}?versi=${v.versi}`} scroll={false}
                      aria-current={dipilih ? "page" : undefined}
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${dipilih ? "border-utama bg-utama text-white" : "border-garis bg-panel text-redup hover:border-utama"}`}>
                      Versi {v.versi}{ket ? ` · ${ket}` : ""}
                    </Link>
                  );
                })}
              </nav>
            )}
            {melihatLama && dilihat && (
              <div className="flex flex-wrap items-center gap-2 border-b border-garis bg-netral/60 px-4 py-2.5 text-sm">
                <p className="flex-1">Anda sedang melihat <b>Versi {dilihat.versi}</b>. Bila versi ini lebih cocok, jadikan video aktif kembali.</p>
                <form action={aksiGunakanVersi}>
                  <input type="hidden" name="car_id" value={car.id} /><input type="hidden" name="versi" value={dilihat.versi} />
                  <TombolKirim className="tombol tombol-utama py-1" disabled={!!job}>Gunakan versi ini</TombolKirim>
                </form>
                <Link href={`/mobil/${car.id}`} scroll={false} className="tombol py-1">Kembali ke versi aktif</Link>
              </div>
            )}
            {adaDraf && (
              <div className="border-b border-emas-garis bg-emas-muda px-4 py-3 text-sm text-utama-tua">
                <p className="font-semibold">Rara sudah membuat video dan teks iklan. Periksa dulu, lalu tekan &quot;Setujui iklan&quot;.</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px]">
                  <li>Setelah disetujui, Dimas langsung mengirimkannya ke pembeli yang bertanya tentang mobil ini di Telegram.</li>
                  <li>Iklan <b>tidak</b> dipasang otomatis ke OLX, Instagram, TikTok, atau Facebook. Unduh video dan salin teksnya untuk dipasang sendiri.</li>
                  <li>Kurang cocok? Tulis perubahannya di <b>Revisi Video dengan Copilot</b> di bawah ({batasRevisi ? `${batasRevisi} kali per mobil` : "khusus Paket Starter dan Pro"}).</li>
                </ul>
              </div>
            )}
            {!vTegak && !vDatar ? <Kosong>{job ? "Rara sedang membuat video iklan." : kuotaVideo.ok ? "Belum ada video iklan. Tekan \"Buat ulang video\" di atas." : "Belum ada video karena kuota video paket sudah habis."}</Kosong> : (
              <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,240px)_1fr]">
                {[vTegak, vDatar].map((v) => v && (
                  <figure key={v.id} className="min-w-0">
                    <video controls preload="metadata" playsInline poster={urlMedia(v.path_atau_isi.replace(/\.mp4$/, ".jpg"))}
                      className={`w-full rounded-k border border-garis bg-netral ${v.jenis === "video_tegak" ? "aspect-[9/16]" : "aspect-video"}`}>
                      <source src={urlMedia(v.path_atau_isi)} type="video/mp4" />
                    </video>
                    <figcaption className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="w-full font-semibold">{LABEL_VIDEO[v.jenis as keyof typeof LABEL_VIDEO] ?? v.jenis}</span>
                      <Lencana nada={NADA_STATUS[v.status]}>{LABEL_STATUS_ASET[v.status]}</Lencana>
                      <a href={urlMedia(v.path_atau_isi.replace(/\.mp4$/, ".jpg"))} download className="tombol ml-auto py-1" title="Gambar sampul untuk Reels, TikTok, atau Facebook"><ImageDown size={14} aria-hidden="true" />Sampul</a>
                      <a href={urlMedia(v.path_atau_isi)} download className="tombol py-1"><Download size={14} aria-hidden="true" />Unduh</a>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
          {aktif && (
            <PanelRevisiVideo carId={car.id} riwayat={revisi} sisaRevisi={sisaRevisi} batasRevisi={batasRevisi} kunci={kunciRevisi}
              sedangProses={!!job} pengaturan={pengaturan} klip={klipPanel} />
          )}
          {teks.length > 0 && (
            <section className="kartu" aria-labelledby="j-teks">
              <div className="border-b border-garis px-4 py-3">
                <h2 id="j-teks" className="judul-bagian">Teks iklan siap salin</h2>
                <p className="mt-0.5 text-xs text-samar">Tekan Salin teks, lalu tempel saat memasang iklan di aplikasinya.</p>
              </div>
              <ul className="divide-y divide-garis">
                {teks.map((t) => (
                  <li key={t.id} className="p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold">{JUDUL_TEKS[t.jenis]}</h3>
                      <Lencana nada={NADA_STATUS[t.status]}>{LABEL_STATUS_ASET[t.status]}</Lencana>
                      <span className="ml-auto flex gap-2"><TombolSalin teks={t.path_atau_isi} /></span>
                    </div>
                    <p className="whitespace-pre-line text-sm text-redup">{t.path_atau_isi}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="space-y-5">
          <section className="kartu" aria-labelledby="j-data">
            <h2 id="j-data" className="judul-bagian border-b border-garis px-4 py-3">Data mobil</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 p-4 text-sm">
              <dt className="text-samar">Merek dan tipe</dt><dd>{car.merek} {car.model} {car.varian}</dd>
              <dt className="text-samar">Tahun</dt><dd>{car.tahun}</dd>
              <dt className="text-samar">Transmisi</dt><dd>{LABEL_TRANSMISI[car.transmisi]}</dd>
              <dt className="text-samar">Bahan bakar</dt><dd>{car.bahan_bakar}</dd>
              <dt className="text-samar">Warna</dt><dd>{car.warna}</dd>
              <dt className="text-samar">Jarak tempuh</dt><dd>{formatAngka(car.jarak_tempuh_km)} km</dd>
              <dt className="text-samar">Harga</dt><dd className="font-bold">{formatRupiah(car.harga)}</dd>
              <dt className="text-samar">Pajak</dt><dd>{car.pajak_berlaku_sampai ? formatBulanTahun(car.pajak_berlaku_sampai) : <span className="text-samar">Belum diisi</span>}</dd>
              <dt className="text-samar">Kondisi</dt><dd>{car.kondisi ?? <span className="text-samar">Belum diisi</span>}</dd>
              <dt className="text-samar">Kelengkapan</dt><dd>{car.kelengkapan ?? <span className="text-samar">Belum diisi</span>}</dd>
            </dl>
            <form action={aksiStatusMobil} className="space-y-2 border-t border-garis p-4">
              <input type="hidden" name="car_id" value={car.id} />
              <div className="flex gap-2">
                <label className="sr-only" htmlFor="status-mobil">Status</label>
                <select id="status-mobil" name="status" defaultValue={car.status} className="masukan">
                  {Object.entries(LABEL_STATUS_MOBIL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <TombolKirim className="tombol">Ubah status</TombolKirim>
              </div>
              {antrean.jadwal.length > 0 && (
                <div className="space-y-1 text-xs">
                  <label htmlFor="pemesan-mobil" className="font-semibold">Pembeli yang memesan/membeli (bila ada)</label>
                  <select id="pemesan-mobil" name="lead_id" defaultValue="" className="masukan">
                    <option value="">Bukan pembeli yang terjadwal</option>
                    {antrean.jadwal.map((j) => <option key={j.lead_id} value={j.lead_id}>{j.nama} · {formatTanggalJam(j.waktu, zona)}</option>)}
                  </select>
                  <p className="text-samar">
                    Ada {antrean.jadwal.length} jadwal kunjungan aktif untuk mobil ini. Bila status diubah ke Dipesan atau Terjual, jadwal pembeli lain dibatalkan otomatis dan Sinta mengabari mereka beserta mobil pengganti.
                  </p>
                </div>
              )}
              {car.status === "dipesan" && antrean.daftarTunggu > 0 && (
                <p className="text-xs text-samar">{antrean.daftarTunggu} calon pembeli menunggu kabar. Bila status diubah ke Tersedia, Sinta langsung mengabari mereka.</p>
              )}
            </form>
            <details className="group border-t border-garis">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-utama hover:underline">Ubah data mobil</summary>
              <FormUbahMobil car={car} />
            </details>
            <div className="border-t border-garis p-4"><FormHapusMobil carId={car.id} nama={namaMobil(car)} /></div>
          </section>
          <KalkulatorCicilan namaMobil={namaMobil(car)} harga={car.harga} bunga={showroom.bunga_flat_per_tahun} />
          <section className="kartu" aria-labelledby="j-media">
            <h2 id="j-media" className="judul-bagian border-b border-garis px-4 py-3">Foto dan video asli ({media.length})</h2>
            {media.length ? (
              <ul className="grid grid-cols-2 gap-2 p-3">
                {media.map((m) => (
                  <li key={m.id} className="text-xs">
                    {m.jenis === "video"
                      ? <video src={urlMedia(m.path)} preload="metadata" muted controls playsInline className="aspect-video w-full rounded-k border border-garis bg-netral object-cover" />
                      : <img src={urlMedia(m.path)} alt={`Foto ${m.label}`} className="aspect-video w-full rounded-k border border-garis object-cover" />}
                    <div className="mt-1 flex items-center gap-1">
                      <p className="flex-1 font-semibold">{LABEL_KLIP_TAMPIL[m.label] ?? m.label}{m.durasi_detik ? ` · ${Math.round(m.durasi_detik)} detik` : ""}</p>
                      <TombolHapusMedia mediaId={m.id} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <Kosong>Belum ada media.</Kosong>}
            <FormTambahMedia carId={car.id} />
          </section>
        </div>
      </div>
    </>
  );
}
