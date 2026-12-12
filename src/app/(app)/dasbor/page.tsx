import Link from "next/link";
import { connection } from "next/server";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  CarFront,
  Clapperboard,
  MessageSquare,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { aksiBuatLaporan, aksiJadwal } from "@/app/aksi";
import { GrafikMini, GrafikTren } from "@/components/grafik-tren";
import { KalkulatorDasbor } from "@/components/kalkulator-dasbor";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { Inisial, Kosong, Lencana, StatusLeadLencana, Titik } from "@/components/ui";
import { LABEL_STATUS_MOBIL, infoAgen } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI, rupiahSingkat } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { formatJam, formatTanggal, relatif, tanggalWita } from "@/lib/waktu";
import {
  aktivitasTerbaru,
  angkaDasbor,
  daftarLead,
  ringkasanDasborEksekutif,
  statusMeja,
} from "@/server/kueri";
import { ambilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Dasbor" };

const WARNA_CORONG = [
  "bg-[#6D8B7E]",
  "bg-[#D6822A]",
  "bg-[#1F6F54]",
  "bg-[#14533E]",
  "bg-[#0D3829]",
] as const;

export default async function HalamanDasbor() {
  await connection();
  const pengguna = await wajibMasuk();
  const showroom = ambilShowroom();
  const angka = angkaDasbor();
  const ringkas = ringkasanDasborEksekutif();
  const meja = statusMeja();
  const perlu = daftarLead().filter((l) => l.perlu_pemilik);
  const aktivitas = aktivitasTerbaru(6);
  const hariIni = tanggalWita();

  const totalTindakan = angka.perluPemilik + ringkas.iklanMenunggu.length;
  const maksCorong = Math.max(1, ...ringkas.corong.map((c) => c.jumlah));
  const rasioTutup = ringkas.totalLeadAktif > 0
    ? Math.round(((ringkas.corong.find((c) => c.status === "membeli")?.jumlah ?? 0) / ringkas.totalLeadAktif) * 100)
    : 0;
  const saranLia = ringkas.laporanTerakhir
    ? ringkas.laporanTerakhir.saran_teks.split("\n").filter(Boolean).slice(0, 3)
    : [];

  return (
    <div className="space-y-6">
      <Penyegar detik={5} />

      {/* 1. Baris Sapaan Eksekutif + Aksi Cepat + Status Langsung 5 Agen */}
      <section className="kartu relative overflow-hidden p-5 sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 size-56 rounded-full bg-utama/6 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-utama">
              Pusat Kendali Showroom · {formatTanggal(new Date(), { hari: true })}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-teks sm:text-3xl">
              Halo, {pengguna.nama} — {showroom.nama}
            </h1>
            <p className="mt-1 text-sm text-redup">
              Pantau nilai stok mobil, pergerakan chat pembeli, persetujuan video iklan, dan kinerja lima agen kecerdasan buatan dalam satu layar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/kantor" className="tombol">
              <Building2 size={15} aria-hidden="true" className="text-utama" />
              Buka Kantor 3D
            </Link>
            <Link href="/mobil/baru" className="tombol tombol-utama">
              <Plus size={15} aria-hidden="true" />
              Tambah mobil
            </Link>
          </div>
        </div>

        {/* Status 5 Agen Langsung (klik langsung ke ruang agen di Kantor 3D) */}
        <div className="relative mt-5 grid gap-2 border-t border-garis pt-4 sm:grid-cols-2 lg:grid-cols-5">
          {meja.map((m) => {
            const info = infoAgen(m.kode)!;
            return (
              <Link
                key={m.kode}
                href={`/kantor?agen=${m.kode}`}
                className="group flex items-center gap-2.5 rounded-xl border border-garis bg-latar/60 px-3 py-2 transition-all hover:border-utama-garis hover:bg-panel hover:shadow-xs"
              >
                <Inisial huruf={info.inisial} ukuran="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-teks group-hover:text-utama">{info.nama}</span>
                    <Titik warna={m.aktif ? "hijau" : m.menunggu > 0 ? "kuning" : "abu"} />
                  </div>
                  <p className="truncate text-[11px] text-samar">
                    {m.aktif ? m.status : `${m.tugasHariIni} tugas hari ini`}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 2. Empat Kartu Indikator Utama Kaya Konteks */}
      <section aria-label="Ringkasan indikator utama" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/mobil" className="kartu group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-utama-garis hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-redup">Total nilai stok showroom</span>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-utama-muda text-utama"><Wallet size={17} aria-hidden="true" /></span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-teks" title={formatRupiah(ringkas.nilaiStok)}>
              {ringkas.nilaiStok > 0 ? rupiahSingkat(ringkas.nilaiStok) : "Rp 0"}
            </p>
            <p className="mt-1 text-xs text-samar">
              {ringkas.jumlahTersedia} tersedia · {ringkas.jumlahDipesan} dipesan · {ringkas.jumlahTerjual} terjual
            </p>
          </div>
        </Link>

        <Link href="/pembeli" className="kartu group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-utama-garis hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-redup">Chat masuk (7 hari)</span>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emas-muda text-[#995C16]"><MessageSquare size={17} aria-hidden="true" /></span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="text-2xl font-extrabold tracking-tight text-teks">{ringkas.totalChat7Hari}</p>
              <p className="mt-1 text-xs text-utama font-semibold">
                +{angka.chatMasuk} hari ini · {ringkas.totalLead7Hari} pembeli
              </p>
            </div>
            <GrafikMini nilai={ringkas.tren7Hari.map((t) => t.chat)} />
          </div>
        </Link>

        <Link href="/jadwal" className="kartu group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-utama-garis hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-redup">Kunjungan showroom</span>
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-[#E8F6F4] text-[#0E6E64]"><CalendarDays size={17} aria-hidden="true" /></span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-teks">{ringkas.kunjunganMendatang.length}</p>
            <p className="mt-1 text-xs text-samar">
              {angka.kunjungan} jadwal hari ini · 7 hari ke depan
            </p>
          </div>
        </Link>

        <Link
          href={angka.perluPemilik > 0 ? "/pembeli" : ringkas.iklanMenunggu.length > 0 ? `/mobil/${ringkas.iklanMenunggu[0]!.car_id}` : "/kantor"}
          className={`kartu group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:shadow-md ${
            totalTindakan > 0 ? "border-aksen-garis bg-aksen-muda/35 hover:border-aksen" : "hover:border-utama-garis"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-redup">Perlu tindakan pemilik</span>
            <span className={`inline-flex size-9 items-center justify-center rounded-xl ${totalTindakan > 0 ? "bg-aksen-muda text-aksen" : "bg-netral text-samar"}`}>
              <AlertCircle size={17} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            <p className={`text-2xl font-extrabold tracking-tight ${totalTindakan > 0 ? "text-aksen" : "text-teks"}`}>
              {totalTindakan}
            </p>
            <p className="mt-1 text-xs text-samar">
              {angka.perluPemilik} chat tunggu jawaban · {ringkas.iklanMenunggu.length} iklan tunggu setuju
            </p>
          </div>
        </Link>
      </section>

      {/* 3. Baris Analitik Bento: Grafik Tren 7 Hari + Corong Penjualan Showroom */}
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <section className="kartu min-w-0 p-5" aria-labelledby="j-tren">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-utama">
                <TrendingUp size={14} aria-hidden="true" />
                Pergerakan 7 Hari Terakhir
              </p>
              <h2 id="j-tren" className="mt-0.5 text-base font-extrabold text-teks">Chat masuk dan calon pembeli baru</h2>
            </div>
            <Link href="/laporan" className="text-xs font-semibold text-utama hover:underline">Lihat laporan lengkap →</Link>
          </div>
          <GrafikTren data={ringkas.tren7Hari} />
        </section>

        <section className="kartu flex min-w-0 flex-col justify-between p-5" aria-labelledby="j-corong">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-utama">Corong Penjualan</p>
                <h2 id="j-corong" className="mt-0.5 text-base font-extrabold text-teks">Tahap calon pembeli aktif</h2>
              </div>
              <Lencana nada="utama">{rasioTutup}% beli</Lencana>
            </div>

            {ringkas.totalLeadAktif === 0 ? (
              <div className="mt-8 rounded-xl border border-dashed border-garis bg-latar/50 p-6 text-center text-sm text-samar">
                Belum ada calon pembeli tercatat. Bagikan katalog atau bot Telegram agar Dimas mulai mencatat pembeli.
              </div>
            ) : (
              <ol className="mt-5 space-y-3.5">
                {ringkas.corong.map((tahap, idx) => {
                  const persenBar = Math.max(tahap.jumlah > 0 ? 10 : 0, Math.round((tahap.jumlah / maksCorong) * 100));
                  const persenTotal = Math.round((tahap.jumlah / ringkas.totalLeadAktif) * 100);
                  return (
                    <li key={tahap.status}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-teks">{tahap.label}</span>
                        <span className="font-bold text-redup">
                          {tahap.jumlah} <span className="font-normal text-samar">({persenTotal}%)</span>
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-netral">
                        <div className={`h-full rounded-full transition-all ${WARNA_CORONG[idx]}`} style={{ width: `${persenBar}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-garis pt-3.5 text-xs text-redup">
            <span>Total calon pembeli aktif: <strong className="text-teks">{ringkas.totalLeadAktif}</strong></span>
            <Link href="/pembeli" className="font-semibold text-utama hover:underline">Kelola pembeli →</Link>
          </div>
        </section>
      </div>

      {/* 4. Baris Operasional Bento: Etalase Mobil Diminati + Kalkulator Cicilan Cepat Pemilik */}
      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <section className="kartu min-w-0 p-5" aria-labelledby="j-etalase">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-utama">
                <CarFront size={14} aria-hidden="true" />
                Etalase Showroom
              </p>
              <h2 id="j-etalase" className="mt-0.5 text-base font-extrabold text-teks">Mobil paling diminati</h2>
            </div>
            <Link href="/mobil" className="text-xs font-semibold text-utama hover:underline">Semua mobil →</Link>
          </div>

          {ringkas.mobilPopuler.length === 0 ? (
            <div className="rounded-xl border border-dashed border-garis bg-latar/60 p-8 text-center">
              <p className="text-sm font-semibold text-teks">Belum ada mobil di showroom.</p>
              <p className="mt-1 text-xs text-redup">Tambahkan unit mobil beserta foto atau klip HP agar Rara membuat video iklannya.</p>
              <Link href="/mobil/baru" className="tombol tombol-utama mt-4">
                <Plus size={15} aria-hidden="true" />
                Tambah mobil sekarang
              </Link>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {ringkas.mobilPopuler.map((m) => {
                const gambar = m.foto ?? m.poster;
                return (
                  <li key={m.id}>
                    <Link
                      href={`/mobil/${m.id}`}
                      className="group flex flex-col overflow-hidden rounded-xl border border-garis bg-latar/40 transition-all hover:-translate-y-0.5 hover:border-utama-garis hover:bg-panel hover:shadow-sm"
                    >
                      <div className="relative aspect-[16/9] overflow-hidden bg-netral">
                        {gambar ? (
                          <img src={urlMedia(gambar)} alt={`${m.merek} ${m.model} ${m.tahun}`} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
                        ) : (
                          <div className="flex size-full items-center justify-center text-xs text-samar">Belum ada foto</div>
                        )}
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-gelap/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                          {m.jumlah_lead} peminat
                        </span>
                        {m.video_status === "disetujui" && (
                          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-utama px-2 py-0.5 text-[10px] font-semibold text-white">
                            <Clapperboard size={10} aria-hidden="true" />
                            Video siap
                          </span>
                        )}
                      </div>
                      <div className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-bold text-teks group-hover:text-utama">{m.merek} {m.model} {m.tahun}</p>
                          {m.status !== "tersedia" && <Lencana>{LABEL_STATUS_MOBIL[m.status]}</Lencana>}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-samar">
                          {LABEL_TRANSMISI[m.transmisi]} · {formatAngka(m.jarak_tempuh_km)} km · {m.warna}
                        </p>
                        <p className="mt-2 text-sm font-extrabold text-utama">{formatRupiah(m.harga)}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <KalkulatorDasbor mobil={ringkas.mobilKalkulator} bunga={showroom.bunga_flat_per_tahun} />
      </div>

      {/* 5. Baris Tindakan & Kecerdasan Buatan: Persetujuan, Kunjungan Terdekat, dan Sorotan Saran Lia */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="kartu flex min-w-0 flex-col" aria-labelledby="j-perlu">
          <div className="flex items-center justify-between border-b border-garis px-4 py-3">
            <h2 id="j-perlu" className="judul-bagian">Pusat persetujuan &amp; balasan</h2>
            {totalTindakan > 0 && <Lencana nada="aksen">{totalTindakan} menunggu</Lencana>}
          </div>
          {perlu.length === 0 && ringkas.iklanMenunggu.length === 0 ? (
            <Kosong>Semua percakapan dan iklan sudah beres.</Kosong>
          ) : (
            <ul className="divide-y divide-garis">
              {ringkas.iklanMenunggu.map((a) => (
                <li key={`iklan-${a.car_id}`} className="flex items-center gap-3 px-4 py-3">
                  <Titik warna="kuning" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-teks">Iklan {a.merek} {a.model} {a.tahun}</p>
                    <p className="text-xs text-redup">{a.jumlah} berkas dari Rara menunggu persetujuan</p>
                  </div>
                  <Link href={`/mobil/${a.car_id}`} className="tombol py-1 text-xs">Tinjau</Link>
                </li>
              ))}
              {perlu.map((l) => (
                <li key={`lead-${l.id}`} className="flex items-center gap-3 px-4 py-3">
                  <Titik warna="aksen" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-teks">{l.nama}</p>
                    <p className="truncate text-xs text-redup">{l.pesan_terakhir ?? "Menunggu jawaban pemilik"}</p>
                  </div>
                  <Link href={`/pembeli?lead=${l.id}`} className="tombol tombol-aksen py-1 text-xs">Balas</Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu flex min-w-0 flex-col" aria-labelledby="j-kunjungan">
          <div className="flex items-center justify-between border-b border-garis px-4 py-3">
            <h2 id="j-kunjungan" className="judul-bagian">Kunjungan terdekat</h2>
            <Link href="/jadwal" className="text-xs font-semibold text-utama hover:underline">Semua jadwal</Link>
          </div>
          {ringkas.kunjunganMendatang.length === 0 ? (
            <Kosong>Belum ada jadwal kunjungan dalam 7 hari ke depan.</Kosong>
          ) : (
            <ul className="divide-y divide-garis">
              {ringkas.kunjunganMendatang.map((k) => {
                const tgl = tanggalWita(k.waktu_kunjungan);
                return (
                  <li key={k.id} className="space-y-2 px-4 py-3 text-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-utama-muda px-2 py-1 text-xs font-extrabold text-utama">
                        {formatJam(k.waktu_kunjungan)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/pembeli?lead=${k.lead_id}`} className="block truncate font-semibold text-teks hover:text-utama">{k.nama}</Link>
                        <p className="truncate text-xs text-redup">
                          {tgl === hariIni ? "Hari ini" : formatTanggal(`${tgl}T12:00:00+08:00`, { pendek: true })} · {k.merek ? `${k.merek} ${k.model} ${k.tahun}` : "Belum pilih mobil"}
                        </p>
                      </div>
                      <StatusLeadLencana status={k.lead_status as never} />
                    </div>
                    {k.status === "terjadwal" && (
                      <div className="flex gap-1.5">
                        <form action={aksiJadwal}>
                          <input type="hidden" name="id" value={k.id} />
                          <input type="hidden" name="aksi" value="datang" />
                          <TombolKirim className="tombol py-1 text-xs">Tandai datang</TombolKirim>
                        </form>
                        <form action={aksiJadwal}>
                          <input type="hidden" name="id" value={k.id} />
                          <input type="hidden" name="aksi" value="membeli" />
                          <TombolKirim className="tombol tombol-utama py-1 text-xs">Membeli</TombolKirim>
                        </form>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="kartu flex min-w-0 flex-col" aria-labelledby="j-lia">
          <div className="flex items-center justify-between border-b border-garis px-4 py-3">
            <h2 id="j-lia" className="judul-bagian inline-flex items-center gap-1.5">
              <Sparkles size={13} className="text-utama" aria-hidden="true" />
              Saran Lia &amp; aktivitas
            </h2>
            <form action={aksiBuatLaporan}>
              <TombolKirim className="text-xs font-semibold text-utama hover:underline">Minta analisis</TombolKirim>
            </form>
          </div>

          {saranLia.length > 0 && (
            <div className="border-b border-garis bg-utama-muda/45 px-4 py-3">
              <p className="text-[11px] font-bold text-utama">
                Ringkasan saran Lia · {formatTanggal(`${ringkas.laporanTerakhir!.tanggal}T12:00:00+08:00`, { pendek: true })}
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-redup">
                {saranLia.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            </div>
          )}

          {aktivitas.length === 0 ? (
            <Kosong>Belum ada aktivitas agen.</Kosong>
          ) : (
            <ul className="divide-y divide-garis">
              {aktivitas.map((a) => (
                <li key={a.id} className="flex gap-2.5 px-4 py-2.5">
                  <Inisial huruf={infoAgen(a.agen)?.inisial ?? "?"} ukuran="sm" />
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="line-clamp-2 text-teks">
                      <span className="font-bold">{infoAgen(a.agen)?.nama}</span>{" "}
                      <span className="text-redup">{a.ringkasan}</span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-samar">
                      <Titik warna={a.status === "berjalan" ? "hijau" : a.status === "gagal" ? "aksen" : "abu"} />
                      {relatif(a.waktu)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto border-t border-garis px-4 py-2.5 text-right">
            <Link href="/kantor" className="inline-flex items-center gap-1 text-xs font-semibold text-utama hover:underline">
              Lihat semua di Kantor Virtual 3D
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
