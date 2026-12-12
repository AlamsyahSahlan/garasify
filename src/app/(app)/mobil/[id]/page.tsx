import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Download } from "lucide-react";
import { aksiSetujuiAset, aksiStatusMobil } from "@/app/aksi";
import { FormBuatUlangVideo, FormHapusMobil, FormTambahMedia, FormUbahMobil, TombolHapusMedia } from "@/components/form-mobil";
import { KalkulatorCicilan } from "@/components/kalkulator-cicilan";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { TombolSalin } from "@/components/tombol-salin";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import { LABEL_STATUS_MOBIL } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI, namaMobil } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { tautanBot } from "@/lib/telegram-aturan";
import { LABEL_KLIP_TAMPIL, type AdAsset } from "@/lib/types";
import { formatBulanTahun, formatTanggalJam } from "@/lib/waktu";
import { cekKuotaVideo, infoPaket } from "@/server/kuota";
import { jobRaraAktif, jobRaraTerakhir, statusTelegram } from "@/server/kueri";
import { ambilShowroom, asetIklan, mediaMobil, mobilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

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

export default async function HalamanDetailMobil({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { showroom_id: sid } = await wajibMasuk();
  const car = mobilShowroom(sid, Number(id));
  if (!car) notFound();
  const media = mediaMobil(car.id);
  const aset = asetIklan(car.id);
  const showroom = ambilShowroom(sid);
  const zona = showroom.zona_waktu;
  const kuotaVideo = cekKuotaVideo(sid);
  const job = jobRaraAktif(car.id);
  const terakhir = jobRaraTerakhir(car.id);
  const terbaru = aset[0]?.dibuat_pada;
  const paket = aset.filter((a) => a.dibuat_pada === terbaru);
  const vTegak = paket.find((a) => a.jenis === "video_tegak");
  const vDatar = paket.find((a) => a.jenis === "video_mendatar");
  const teks = paket.filter((a) => a.jenis.startsWith("teks_")).sort((a, b) => Object.keys(JUDUL_TEKS).indexOf(a.jenis) - Object.keys(JUDUL_TEKS).indexOf(b.jenis));
  const adaDraf = paket.some((a) => a.status === "draf");
  const tg = statusTelegram(sid);
  const kuota = infoPaket(sid);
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
              <h2 id="j-iklan" className="judul-bagian">Iklan dari Rara {terbaru && <span className="normal-case tracking-normal">· {formatTanggalJam(terbaru, zona)}</span>}</h2>
              {adaDraf && vTegak && <TombolPersetujuan aset={vTegak} paket />}
            </div>
            {adaDraf && (
              <div className="border-b border-emas-garis bg-emas-muda px-4 py-3 text-sm text-utama-tua">
                <p className="font-semibold">Rara sudah membuat video dan teks iklan. Periksa dulu, lalu tekan &quot;Setujui iklan&quot;.</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px]">
                  <li>Setelah disetujui, Dimas langsung mengirimkannya ke pembeli yang bertanya tentang mobil ini di Telegram.</li>
                  <li>Iklan <b>tidak</b> dipasang otomatis ke OLX, Instagram, TikTok, atau Facebook. Unduh video dan salin teksnya untuk dipasang sendiri.</li>
                  <li>Kurang cocok? Tekan &quot;Tolak&quot;, lalu &quot;Buat ulang video&quot; ({sisaKuota}).</li>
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
                      <a href={urlMedia(v.path_atau_isi)} download className="tombol ml-auto py-1"><Download size={14} aria-hidden="true" />Unduh</a>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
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
            <form action={aksiStatusMobil} className="flex gap-2 border-t border-garis p-4">
              <input type="hidden" name="car_id" value={car.id} />
              <label className="sr-only" htmlFor="status-mobil">Status</label>
              <select id="status-mobil" name="status" defaultValue={car.status} className="masukan">
                {Object.entries(LABEL_STATUS_MOBIL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <TombolKirim className="tombol">Ubah status</TombolKirim>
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
