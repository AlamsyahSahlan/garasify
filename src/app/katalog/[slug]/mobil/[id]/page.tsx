import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { connection } from "next/server";
import { KakiKatalog, KepalaKatalog } from "@/components/katalog";
import { Lencana } from "@/components/ui";
import { WidgetChat } from "@/components/widget-chat";
import { LABEL_STATUS_MOBIL } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI, namaMobil } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { tautanWhatsApp } from "@/lib/kontak";
import { tautanBot } from "@/lib/telegram-aturan";
import { formatBulanTahun } from "@/lib/waktu";
import { getDb } from "@/server/db";
import { botShowroom } from "@/server/kueri";
import { svgQr } from "@/server/qr";
import { asetTerbaru, mediaMobil, mobilShowroom, showroomDariSlug } from "@/server/repo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const s = showroomDariSlug(slug);
  const car = s ? mobilShowroom(s.id, Number(id)) : undefined;
  return { title: car ? `${namaMobil(car)} · ${formatRupiah(car.harga)}` : "Mobil" };
}

export default async function HalamanMobilKatalog({ params }: { params: Promise<{ slug: string; id: string }> }) {
  await connection();
  const { slug, id } = await params;
  const s = showroomDariSlug(slug);
  const car = s ? mobilShowroom(s.id, Number(id)) : undefined;
  if (!s || !car || car.status === "terjual") notFound();
  const video = asetTerbaru(car.id, "video_mendatar", getDb(), true);
  const videoTegak = asetTerbaru(car.id, "video_tegak", getDb(), true);
  const foto = mediaMobil(car.id).filter((m) => m.jenis === "foto");
  const bot = botShowroom(s.id);
  const tautan = bot ? tautanBot(bot, car.id) : null;
  const qr = tautan ? await svgQr(tautan) : null;
  const deskripsi = asetTerbaru(car.id, "teks_olx", getDb(), true)?.path_atau_isi;
  const pesanWa = `Halo ${s.nama}, saya tertarik dengan ${namaMobil(car)} (${formatRupiah(car.harga)}) di katalog. Apakah masih tersedia?`;
  const wa = tautanWhatsApp(s.nomor_telepon, pesanWa);
  return (
    <div className="min-h-dvh">
      <KepalaKatalog s={s} bot={bot} pesanWa={pesanWa} />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_360px]">
        <article>
          <Link href={`/katalog/${s.slug}`} className="text-sm font-semibold text-utama">Kembali ke katalog</Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">{namaMobil(car)}</h1>
          <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-utama">{formatRupiah(car.harga)} {car.status !== "tersedia" && <Lencana>{LABEL_STATUS_MOBIL[car.status]}</Lencana>}</p>
          <div className="mt-4 overflow-hidden rounded-k border border-garis bg-netral">
            {video ? (
              <video controls preload="metadata" playsInline poster={urlMedia(video.path_atau_isi.replace(/\.mp4$/, ".jpg"))} className="aspect-video w-full">
                <source src={urlMedia(video.path_atau_isi)} type="video/mp4" />
              </video>
            ) : foto[0] ? (
              <img src={urlMedia(foto[0].path)} alt={namaMobil(car)} className="aspect-video w-full bg-netral object-cover" />
            ) : <div className="aspect-video bg-netral" />}
          </div>
          {videoTegak && <p className="mt-2 text-xs text-redup">Versi tegak untuk ponsel: <a className="font-semibold text-utama underline" href={urlMedia(videoTegak.path_atau_isi)} target="_blank" rel="noreferrer">buka video tegak</a></p>}
          <dl className="kartu mt-4 grid grid-cols-2 gap-x-4 gap-y-2 p-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-samar">Tahun</dt><dd className="font-semibold">{car.tahun}</dd></div>
            <div><dt className="text-xs text-samar">Transmisi</dt><dd className="font-semibold">{LABEL_TRANSMISI[car.transmisi]}</dd></div>
            <div><dt className="text-xs text-samar">Jarak tempuh</dt><dd className="font-semibold">{formatAngka(car.jarak_tempuh_km)} km</dd></div>
            <div><dt className="text-xs text-samar">Warna</dt><dd className="font-semibold">{car.warna}</dd></div>
            <div><dt className="text-xs text-samar">Bahan bakar</dt><dd className="font-semibold">{car.bahan_bakar}</dd></div>
            <div><dt className="text-xs text-samar">Pajak berlaku</dt><dd className="font-semibold">{car.pajak_berlaku_sampai ? formatBulanTahun(car.pajak_berlaku_sampai) : "-"}</dd></div>
            <div className="col-span-2 sm:col-span-3"><dt className="text-xs text-samar">Kondisi</dt><dd>{car.kondisi ?? "-"}</dd></div>
            <div className="col-span-2 sm:col-span-3"><dt className="text-xs text-samar">Kelengkapan</dt><dd>{car.kelengkapan ?? "-"}</dd></div>
          </dl>
          {deskripsi && <p className="mt-4 whitespace-pre-line text-sm text-redup">{deskripsi}</p>}
        </article>
        <div className="space-y-4 lg:sticky lg:top-4 lg:h-fit">
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="tombol tombol-utama w-full justify-center py-2.5">
              <MessageCircle size={16} aria-hidden="true" />Tanya mobil ini lewat WhatsApp
            </a>
          )}
          <WidgetChat slug={s.slug} carId={car.id} namaShowroom={s.nama} saran={["Apakah mobil ini masih tersedia?", "Berapa cicilannya jika kredit?", "Saya ingin melihat langsung"]} />
          {tautan && (
            <div className="kartu flex items-center gap-3 p-3">
              {qr && <div className="size-24 shrink-0 rounded-k border border-garis bg-white p-0.5" role="img" aria-label="Kode QR tanya lewat Telegram" dangerouslySetInnerHTML={{ __html: qr }} />}
              <div className="text-sm">
                <p className="font-semibold">Lebih nyaman di Telegram?</p>
                <a href={tautan} target="_blank" rel="noreferrer" className="tombol tombol-utama mt-2">Tanya lewat Telegram</a>
              </div>
            </div>
          )}
        </div>
      </main>
      <KakiKatalog />
    </div>
  );
}
