import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Search } from "lucide-react";
import { KakiKatalog, KepalaKatalog } from "@/components/katalog";
import { OrnamenMobil } from "@/components/logo";
import { Lencana } from "@/components/ui";
import { WidgetChat } from "@/components/widget-chat";
import { LABEL_STATUS_MOBIL } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { botShowroom, daftarMobilLengkap, URUTAN_MOBIL } from "@/server/kueri";
import { svgQr } from "@/server/qr";
import { showroomDariSlug } from "@/server/repo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = showroomDariSlug(slug);
  return { title: s ? `Katalog ${s.nama}` : "Katalog" };
}

const BATAS_HARGA = [100_000_000, 150_000_000, 200_000_000, 300_000_000, 400_000_000, 500_000_000];

type Cari = { q?: string; transmisi?: string; maks?: string; urut?: string };

export default async function HalamanKatalog({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Cari> }) {
  await connection();
  const { slug } = await params;
  const { q = "", transmisi = "", maks = "", urut = "terbaru" } = await searchParams;
  const s = showroomDariSlug(slug);
  if (!s) notFound();
  const semua = daftarMobilLengkap(s.id, { tanpaTerjual: true });
  const mobil = daftarMobilLengkap(s.id, { tanpaTerjual: true, q, transmisi, hargaMaks: Number(maks) || undefined, urut });
  const adaFilter = !!(q || transmisi || maks || (urut && urut !== "terbaru"));
  const bot = botShowroom(s.id);
  const qr = bot ? await svgQr(`https://t.me/${bot}`) : null;
  return (
    <div className="min-h-dvh">
      <KepalaKatalog s={s} bot={bot} qr={qr} />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_360px]">
        <section aria-label="Daftar mobil">
          <h1 className="mb-4 text-xl font-extrabold tracking-tight text-teks">Mobil tersedia ({mobil.length}{adaFilter ? ` dari ${semua.length}` : ""})</h1>
          <form className="kartu mb-5 space-y-2 p-3" role="search" aria-label="Cari mobil">
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-52 flex-1">
                <label className="sr-only" htmlFor="q">Cari merek, model, atau tahun</label>
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-samar" aria-hidden="true" />
                <input id="q" name="q" defaultValue={q} className="masukan pl-9" placeholder="Cari merek, model, atau tahun" />
              </div>
              <button className="tombol tombol-utama">Terapkan</button>
              {adaFilter && <Link href={`/katalog/${s.slug}`} className="tombol">Reset</Link>}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="sr-only" htmlFor="transmisi">Transmisi</label>
              <select id="transmisi" name="transmisi" defaultValue={transmisi} className="masukan">
                <option value="">Semua transmisi</option>
                <option value="otomatis">Otomatis (Matic)</option>
                <option value="manual">Manual</option>
              </select>
              <label className="sr-only" htmlFor="maks">Harga maksimal</label>
              <select id="maks" name="maks" defaultValue={maks} className="masukan">
                <option value="">Semua harga</option>
                {BATAS_HARGA.map((h) => <option key={h} value={h}>Maks. {formatRupiah(h)}</option>)}
              </select>
              <label className="sr-only" htmlFor="urut">Urutkan</label>
              <select id="urut" name="urut" defaultValue={urut} className="masukan">
                {Object.entries(URUTAN_MOBIL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </form>
          {mobil.length === 0 ? (
            <div className="kartu px-4 py-10 text-center text-sm text-samar">
              {adaFilter ? "Tidak ada mobil yang cocok. Coba ubah kata kunci atau batas harga." : "Belum ada mobil di katalog ini."}
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {mobil.map((m) => {
                const gambar = m.foto ?? m.poster;
                return (
                  <li key={m.id}>
                    <Link href={`/katalog/${s.slug}/mobil/${m.id}`} className="kartu group block overflow-hidden transition-all hover:-translate-y-0.5 hover:border-utama-garis hover:shadow-md">
                      <div className="relative aspect-[16/10] overflow-hidden bg-netral">
                        {gambar ? <img src={urlMedia(gambar)} alt={`${m.merek} ${m.model} ${m.tahun}`} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" /> : (
                          <div className="latar-gelap flex size-full flex-col items-center justify-center gap-2">
                            <OrnamenMobil className="w-3/5" opasitas={0.85} />
                            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">Foto segera hadir</span>
                          </div>
                        )}
                        {m.video_status === "disetujui" && (
                          <span className="absolute right-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-utama-tua shadow-sm backdrop-blur">
                            Ada video
                          </span>
                        )}
                      </div>
                      <div className="p-4">
                        <div className="flex items-start gap-2">
                          <p className="flex-1 font-bold text-teks group-hover:text-utama">{m.merek} {m.model} {m.tahun}</p>
                          {m.status !== "tersedia" && <Lencana>{LABEL_STATUS_MOBIL[m.status]}</Lencana>}
                        </div>
                        <p className="mt-1 text-xs text-redup">{m.varian} · {LABEL_TRANSMISI[m.transmisi]} · {formatAngka(m.jarak_tempuh_km)} km · {m.warna}</p>
                        <p className="mt-2.5 text-lg font-extrabold tracking-tight text-utama">{formatRupiah(m.harga)}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <div className="lg:sticky lg:top-4 lg:h-fit">
          <WidgetChat slug={s.slug} namaShowroom={s.nama} saran={["Mobil apa saja yang tersedia?", "Di mana lokasi showroom?"]} />
        </div>
      </main>
      <KakiKatalog />
    </div>
  );
}
