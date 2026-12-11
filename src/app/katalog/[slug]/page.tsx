import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { KakiKatalog, KepalaKatalog } from "@/components/katalog";
import { Lencana } from "@/components/ui";
import { WidgetChat } from "@/components/widget-chat";
import { LABEL_STATUS_MOBIL } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { getDb, getSetting } from "@/server/db";
import { daftarMobilLengkap } from "@/server/kueri";
import { svgQr } from "@/server/qr";
import type { Showroom } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: `Katalog ${slug.replace(/-/g, " ")}` };
}

export default async function HalamanKatalog({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const s = getDb().prepare("SELECT * FROM showroom WHERE slug = ?").get(slug) as Showroom | undefined;
  if (!s) notFound();
  const mobil = daftarMobilLengkap().filter((m) => m.status !== "terjual");
  const bot = getSetting("telegram_bot_token") ? getSetting("telegram_bot_username") : null;
  const qr = bot ? await svgQr(`https://t.me/${bot}`) : null;
  return (
    <div className="min-h-dvh">
      <KepalaKatalog s={s} bot={bot} qr={qr} />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_360px]">
        <section aria-label="Daftar mobil">
          <h1 className="mb-3 text-lg font-extrabold">Mobil tersedia ({mobil.length})</h1>
          <ul className="grid gap-3 sm:grid-cols-2">
            {mobil.map((m) => {
              const gambar = m.foto ?? m.poster;
              return (
                <li key={m.id}>
                  <Link href={`/katalog/${s.slug}/mobil/${m.id}`} className="kartu block overflow-hidden hover:border-utama">
                    <div className="aspect-[16/10] bg-netral">
                      {gambar && /* eslint-disable-next-line @next/next/no-img-element */ <img src={urlMedia(gambar)} alt={`${m.merek} ${m.model} ${m.tahun}`} className="size-full object-cover" loading="lazy" />}
                    </div>
                    <div className="p-3">
                      <div className="flex items-start gap-2">
                        <p className="flex-1 font-bold">{m.merek} {m.model} {m.tahun}</p>
                        {m.status !== "tersedia" && <Lencana>{LABEL_STATUS_MOBIL[m.status]}</Lencana>}
                      </div>
                      <p className="text-xs text-redup">{m.varian} · {LABEL_TRANSMISI[m.transmisi]} · {formatAngka(m.jarak_tempuh_km)} km · {m.warna}</p>
                      <p className="mt-1.5 text-lg font-extrabold">{formatRupiah(m.harga)}</p>
                      {m.video_status === "disetujui" && <p className="mt-1 text-xs font-semibold text-utama">Ada video</p>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <div className="lg:sticky lg:top-4 lg:h-fit">
          <WidgetChat namaShowroom={s.nama} saran={["Mobil apa saja yang tersedia?", "Di mana lokasi showroom?"]} />
        </div>
      </main>
      <KakiKatalog />
    </div>
  );
}
