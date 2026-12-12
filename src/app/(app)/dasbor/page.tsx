import Link from "next/link";
import { connection } from "next/server";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  CarFront,
  ChevronRight,
  Clapperboard,
  MessageSquare,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";
import { aksiBuatLaporan } from "@/app/aksi";
import { GrafikTren } from "@/components/grafik-tren";
import { KalkulatorDasbor } from "@/components/kalkulator-dasbor";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { Inisial, Kosong, Lencana } from "@/components/ui";
import { LABEL_STATUS_MOBIL, infoAgen } from "@/lib/agen";
import { formatAngka, formatRupiah, LABEL_TRANSMISI, rupiahSingkat } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { formatJam, formatTanggal, relatif, tambahHari, tanggalWita } from "@/lib/waktu";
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

const TOTAL_SEGMEN = 22;

/** Bar segmen presisi bergaya instrumen otomotif untuk setiap kartu indikator utama. */
function BarSegmen({ rasio, nada }: { rasio: number; nada: "emas" | "emerald" | "gelap" | "aksen" }) {
  const terisi = Math.max(0, Math.min(TOTAL_SEGMEN, Math.round(rasio * TOTAL_SEGMEN)));
  const warna = {
    emas: "bg-[#D99B38]",
    emerald: "bg-[#156B4E]",
    gelap: "bg-[#181C1A]",
    aksen: "bg-[#C24045]",
  }[nada];
  return (
    <div className="mt-2.5 flex items-center gap-[3px]" aria-hidden="true">
      {Array.from({ length: TOTAL_SEGMEN }, (_, i) => (
        <span key={i} className={`h-3.5 flex-1 rounded-[2px] ${i < terisi ? warna : "bg-[#E9E6DE]"}`} />
      ))}
    </div>
  );
}

const WARNA_CORONG = [
  "bg-[#9A9F9C]",
  "bg-[#D99B38]",
  "bg-[#1F6F54]",
  "bg-[#14533E]",
  "bg-[#111312]",
] as const;

export default async function HalamanDasbor() {
  await connection();
  const pengguna = await wajibMasuk();
  const showroom = ambilShowroom();
  const angka = angkaDasbor();
  const ringkas = ringkasanDasborEksekutif();
  const meja = statusMeja();
  const perlu = daftarLead().filter((l) => l.perlu_pemilik);
  const aktivitas = aktivitasTerbaru(5);
  const hariIni = tanggalWita();

  const totalUnit = ringkas.jumlahTersedia + ringkas.jumlahDipesan + ringkas.jumlahTerjual;
  const unitAktif = ringkas.jumlahTersedia + ringkas.jumlahDipesan;
  const totalTindakan = angka.perluPemilik + ringkas.iklanMenunggu.length;
  const maksCorong = Math.max(1, ...ringkas.corong.map((c) => c.jumlah));
  const rasioTutup = ringkas.totalLeadAktif > 0
    ? Math.round(((ringkas.corong.find((c) => c.status === "membeli")?.jumlah ?? 0) / ringkas.totalLeadAktif) * 100)
    : 0;
  const saranLia = ringkas.laporanTerakhir
    ? ringkas.laporanTerakhir.saran_teks.split("\n").filter(Boolean).slice(0, 3)
    : [];

  // Pita kalender 7 hari mengelilingi hari ini.
  const pitaHari = Array.from({ length: 7 }, (_, i) => {
    const tgl = tambahHari(hariIni, i - 2);
    const d = new Date(`${tgl}T12:00:00+08:00`);
    return {
      tgl,
      hari: new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "Asia/Makassar" }).format(d).slice(0, 3),
      angka: tgl.slice(8, 10),
      sekarang: tgl === hariIni,
    };
  });
  const bulanTahun = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Makassar" }).format(
    new Date(`${hariIni}T12:00:00+08:00`),
  );

  // Gabungan jadwal kunjungan + aktivitas agen terbaru untuk kartu linimasa.
  const linimasaGabung = [
    ...ringkas.kunjunganMendatang.slice(0, 2).map((k) => ({
      id: `k-${k.id}`,
      judul: `Kunjungan · ${k.nama}`,
      sub: `${formatJam(k.waktu_kunjungan)} · ${k.merek ? `${k.merek} ${k.model} ${k.tahun}` : "Showroom"}`,
      href: "/jadwal",
      titik: "bg-[#D99B38]",
    })),
    ...aktivitas.slice(0, 4).map((a) => ({
      id: `a-${a.id}`,
      judul: `${infoAgen(a.agen)?.nama ?? a.agen} · ${a.ringkasan}`,
      sub: relatif(a.waktu),
      href: `/kantor?agen=${a.agen}`,
      titik: a.status === "berjalan" ? "bg-[#156B4E]" : a.status === "gagal" ? "bg-aksen" : "bg-[#181C1A]",
    })),
  ].slice(0, 5);

  const puncakTren = ringkas.tren7Hari.reduce((a, b) => (b.chat > a.chat ? b : a), ringkas.tren7Hari[0]!);
  const rataChat = (ringkas.totalChat7Hari / 7).toFixed(1).replace(".", ",");
  const nilaiStokRingkas = ringkas.nilaiStok >= 1_000_000_000
    ? `Rp ${(Math.round(ringkas.nilaiStok / 100_000_000) / 10).toString().replace(".", ",")} M`
    : ringkas.nilaiStok > 0
      ? rupiahSingkat(ringkas.nilaiStok).replace(" juta", " jt")
      : "Rp 0";

  const kartuIndikator = [
    {
      label: "Nilai Stok Showroom",
      nilai: nilaiStokRingkas,
      delta: `${unitAktif} unit aktif`,
      kiri: "Stok siap jual",
      kanan: `${ringkas.jumlahTersedia}/${Math.max(1, totalUnit)}`,
      rasio: totalUnit > 0 ? ringkas.jumlahTersedia / totalUnit : 0,
      nada: "emas" as const,
      href: "/mobil",
      Ikon: Wallet,
      title: formatRupiah(ringkas.nilaiStok),
    },
    {
      label: "Chat Masuk 7 Hari",
      nilai: String(ringkas.totalChat7Hari),
      delta: `+${angka.chatMasuk} hari ini`,
      kiri: "Calon pembeli baru",
      kanan: `${ringkas.totalLead7Hari} orang`,
      rasio: Math.min(1, ringkas.totalChat7Hari / 12),
      nada: "emerald" as const,
      href: "/pembeli",
      Ikon: MessageSquare,
    },
    {
      label: "Kunjungan Showroom",
      nilai: String(ringkas.kunjunganMendatang.length),
      delta: `${angka.kunjungan} hari ini`,
      kiri: "Jadwal 7 hari",
      kanan: `${ringkas.kunjunganMendatang.length} sesi`,
      rasio: Math.min(1, ringkas.kunjunganMendatang.length / 5),
      nada: "gelap" as const,
      href: "/jadwal",
      Ikon: CalendarDays,
    },
    {
      label: "Perlu Tindakan",
      nilai: String(totalTindakan),
      delta: totalTindakan > 0 ? "Menunggu Anda" : "Semua beres",
      kiri: `${angka.perluPemilik} chat · ${ringkas.iklanMenunggu.length} iklan`,
      kanan: totalTindakan > 0 ? "Segera tinjau" : "0 antre",
      rasio: totalTindakan > 0 ? Math.min(1, totalTindakan / 4) : 0,
      nada: totalTindakan > 0 ? ("aksen" as const) : ("emerald" as const),
      href: angka.perluPemilik > 0 ? "/pembeli" : ringkas.iklanMenunggu.length > 0 ? `/mobil/${ringkas.iklanMenunggu[0]!.car_id}` : "/kantor",
      Ikon: AlertCircle,
    },
  ];

  return (
    <div className="space-y-5">
      <Penyegar detik={5} />

      {/* 1. Baris Sapaan Ringkas & Elegan */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-teks sm:text-[1.7rem]">
            Selamat datang kembali, {pengguna.nama}
          </h1>
          <p className="mt-0.5 text-sm text-redup">
            {showroom.nama} · {formatTanggal(new Date(), { hari: true })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/kantor" className="tombol">
            <Building2 size={15} aria-hidden="true" className="text-[#9E6514]" />
            Kantor 3D
          </Link>
          <Link href="/mobil/baru" className="tombol tombol-utama">
            <Plus size={15} aria-hidden="true" />
            Tambah mobil
          </Link>
        </div>
      </div>

      {/* 2. Empat Kartu Indikator Presisi dengan Bar Segmen */}
      <section aria-label="Indikator utama showroom" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kartuIndikator.map(({ label, nilai, delta, kiri, kanan, rasio, nada, href, Ikon, title }) => (
          <Link
            key={label}
            href={href}
            title={title}
            className="kartu group flex min-w-0 flex-col justify-between p-4 transition-all hover:-translate-y-0.5 hover:border-garis-kuat hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-redup">{label}</p>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <p className="whitespace-nowrap text-2xl font-extrabold tracking-tight text-teks">{nilai}</p>
                  <span className={`truncate text-[11px] font-semibold ${nada === "aksen" ? "text-aksen" : "text-samar"}`}>{delta}</span>
                </div>
              </div>
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-garis bg-latar text-teks transition-colors group-hover:bg-gelap group-hover:text-[#E5A93C]">
                <Ikon size={16} aria-hidden="true" />
              </span>
            </div>
            <div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-samar">
                <span>{kiri}</span>
                <span className="font-semibold text-redup">{kanan}</span>
              </div>
              <BarSegmen rasio={rasio} nada={nada} />
            </div>
          </Link>
        ))}
      </section>

      {/* 3. Baris Utama 3 Kolom: Kartu Grafik Gelap Mewah + Linimasa Hari Ini + Kalender & Status 5 Agen */}
      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.95fr_1fr]">
        {/* Kartu Grafik Obsidian Gelap — Titik Fokus Mewah di Tengah Dasbor Terang */}
        <section className="kartu-gelap relative flex min-w-0 flex-col justify-between overflow-hidden p-5" aria-labelledby="j-tren">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-[#E5A93C]/10 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-12 size-48 rounded-full bg-[#34D399]/10 blur-3xl" />
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="j-tren" className="text-base font-bold text-white">Tren Chat &amp; Pembeli</h2>
                <p className="mt-0.5 text-xs text-[#9BA29E]">
                  Total 7 hari: <strong className="text-white">{ringkas.totalChat7Hari} chat</strong> ·{" "}
                  <strong className="text-[#F0B954]">{ringkas.totalLead7Hari} pembeli</strong>
                </p>
              </div>
              <Link
                href="/laporan"
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/15"
              >
                7 Hari
                <ChevronRight size={13} aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-4">
              <GrafikTren data={ringkas.tren7Hari} gelap />
            </div>
          </div>

          <div className="relative mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3.5 text-xs">
            <div className="rounded-xl bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[#8C9490]">Rata-rata harian</p>
              <p className="mt-0.5 font-bold text-white">{rataChat} chat / hari</p>
            </div>
            <div className="rounded-xl bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[#8C9490]">Hari paling ramai</p>
              <p className="mt-0.5 truncate font-bold text-[#F0B954]">
                {puncakTren && puncakTren.chat > 0
                  ? `${formatTanggal(`${puncakTren.tanggal}T12:00:00+08:00`, { pendek: true }).replace(/ \d{4}$/, "")} (${puncakTren.chat} chat)`
                  : "Belum ada chat"}
              </p>
            </div>
          </div>
        </section>

        {/* Kartu Tengah: Linimasa Jadwal & Aktivitas Hari Ini */}
        <section className="kartu flex min-w-0 flex-col p-5" aria-labelledby="j-linimasa">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 id="j-linimasa" className="text-base font-extrabold text-teks">Linimasa Hari Ini</h2>
            <Link href="/jadwal" className="text-xs font-semibold text-redup hover:text-teks">Semua →</Link>
          </div>
          {linimasaGabung.length === 0 ? (
            <Kosong>Belum ada jadwal atau aktivitas agen.</Kosong>
          ) : (
            <ol className="relative flex-1 space-y-3.5 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-garis">
              {linimasaGabung.map((item) => (
                <li key={item.id} className="relative pl-6">
                  <span aria-hidden="true" className={`absolute left-[3px] top-1.5 size-2.5 rounded-full ring-4 ring-panel ${item.titik}`} />
                  <Link
                    href={item.href}
                    className="group flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 transition-colors hover:bg-latar"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-teks group-hover:text-utama">{item.judul}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-samar">{item.sub}</span>
                    </span>
                    <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-samar transition-transform group-hover:translate-x-0.5 group-hover:text-teks" />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Kartu Kanan: Kalender Mini 7 Hari + Antrean Agen & Persetujuan + Tombol Emas */}
        <section className="kartu flex min-w-0 flex-col justify-between p-5" aria-labelledby="j-agen-panel">
          <div>
            <div className="flex items-center justify-between">
              <h2 id="j-agen-panel" className="text-sm font-extrabold capitalize text-teks">{bulanTahun}</h2>
              <Link href="/kantor" className="text-[11px] font-semibold text-[#9E6514] hover:underline">5 agen aktif</Link>
            </div>

            {/* Pita tanggal 7 hari */}
            <div className="mt-3 grid grid-cols-7 gap-1 text-center">
              {pitaHari.map((h) => (
                <div
                  key={h.tgl}
                  className={`flex flex-col items-center rounded-xl py-2 text-[11px] ${
                    h.sekarang ? "bg-gelap font-bold text-white shadow-sm" : "text-redup"
                  }`}
                >
                  <span className={h.sekarang ? "text-[10px] text-[#E5A93C]" : "text-[10px] text-samar"}>{h.hari}</span>
                  <span className="mt-0.5 text-xs font-bold">{h.angka}</span>
                </div>
              ))}
            </div>

            {/* Daftar status agen & antrean cepat */}
            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs font-bold text-teks">Tim Agen &amp; Persetujuan</p>
              {totalTindakan > 0 && <Lencana nada="aksen">{totalTindakan} perlu aksi</Lencana>}
            </div>

            <ul className="mt-2.5 space-y-2">
              {ringkas.iklanMenunggu.slice(0, 1).map((a) => (
                <li key={`ik-${a.car_id}`}>
                  <Link href={`/mobil/${a.car_id}`} className="flex items-center gap-2.5 rounded-xl border border-emas-garis bg-emas-muda/50 p-2.5 transition-colors hover:bg-emas-muda">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-gelap text-[#E5A93C]"><Clapperboard size={14} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-teks">Iklan {a.merek} {a.model}</p>
                      <p className="text-[11px] text-redup">{a.jumlah} berkas dari Rara</p>
                    </div>
                    <span className="rounded-full bg-panel px-2 py-0.5 text-[10px] font-bold text-[#9E6514]">Tinjau</span>
                  </Link>
                </li>
              ))}
              {perlu.slice(0, 1).map((l) => (
                <li key={`ld-${l.id}`}>
                  <Link href={`/pembeli?lead=${l.id}`} className="flex items-center gap-2.5 rounded-xl border border-aksen-garis bg-aksen-muda/45 p-2.5 transition-colors hover:bg-aksen-muda/75">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-aksen text-white"><MessageSquare size={14} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-teks">{l.nama}</p>
                      <p className="truncate text-[11px] text-redup">{l.pesan_terakhir ?? "Menunggu balasan pemilik"}</p>
                    </div>
                    <span className="rounded-full bg-panel px-2 py-0.5 text-[10px] font-bold text-aksen">Balas</span>
                  </Link>
                </li>
              ))}
              {meja.slice(0, totalTindakan > 0 ? 2 : 3).map((m) => {
                const info = infoAgen(m.kode)!;
                return (
                  <li key={m.kode}>
                    <Link href={`/kantor?agen=${m.kode}`} className="flex items-center gap-2.5 rounded-xl border border-garis bg-latar/50 p-2.5 transition-colors hover:border-garis-kuat hover:bg-panel">
                      <Inisial huruf={info.inisial} ukuran="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-teks">{info.nama} · {info.peran}</p>
                        <p className="truncate text-[11px] text-samar">{m.aktif ? m.status : `${m.tugasHariIni} tugas hari ini`}</p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${m.aktif ? "bg-utama-muda text-utama" : "bg-netral text-redup"}`}>
                        {m.aktif ? "Aktif" : "Siaga"}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <Link href="/kantor" className="tombol tombol-emas mt-4 w-full py-2.5 text-xs">
            Masuk Kantor Virtual 3D
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </section>
      </div>

      {/* 4. Baris Bawah 3 Kolom: Etalase Mobil Terlaris + Corong & Saran Lia + Kalkulator Cicilan Cepat */}
      <div className="grid gap-5 xl:grid-cols-[1.3fr_0.85fr_1fr]">
        <section className="kartu min-w-0 p-5" aria-labelledby="j-etalase">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9E6514]">
                <CarFront size={13} aria-hidden="true" />
                Etalase Showroom
              </p>
              <h2 id="j-etalase" className="mt-0.5 text-base font-extrabold text-teks">Unit paling diminati</h2>
            </div>
            <Link href="/mobil" className="text-xs font-semibold text-redup hover:text-teks">Semua mobil →</Link>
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
                      className="group flex flex-col overflow-hidden rounded-xl border border-garis bg-latar/40 transition-all hover:-translate-y-0.5 hover:border-garis-kuat hover:bg-panel hover:shadow-sm"
                    >
                      <div className="relative aspect-[16/9] overflow-hidden bg-netral">
                        {gambar ? (
                          <img src={urlMedia(gambar)} alt={`${m.merek} ${m.model} ${m.tahun}`} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
                        ) : (
                          <div className="flex size-full items-center justify-center text-xs text-samar">Belum ada foto</div>
                        )}
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-gelap/85 px-2 py-0.5 text-[10px] font-semibold text-[#F0B954] backdrop-blur">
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
                          <p className="truncate text-sm font-bold text-teks">{m.merek} {m.model} {m.tahun}</p>
                          {m.status !== "tersedia" && <Lencana>{LABEL_STATUS_MOBIL[m.status]}</Lencana>}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-samar">
                          {LABEL_TRANSMISI[m.transmisi]} · {formatAngka(m.jarak_tempuh_km)} km · {m.warna}
                        </p>
                        <p className="mt-1.5 text-sm font-extrabold text-teks">{formatRupiah(m.harga)}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Corong Penjualan + Sorotan Saran Lia */}
        <section className="kartu flex min-w-0 flex-col justify-between p-5" aria-labelledby="j-corong">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 id="j-corong" className="text-base font-extrabold text-teks">Corong Penjualan</h2>
              <span className="rounded-full bg-emas-muda px-2.5 py-0.5 text-[11px] font-bold text-[#9E6514]">{rasioTutup}% beli</span>
            </div>
            {ringkas.totalLeadAktif === 0 ? (
              <p className="mt-4 text-xs text-samar">Belum ada calon pembeli tercatat.</p>
            ) : (
              <ol className="mt-4 space-y-2.5">
                {ringkas.corong.map((tahap, idx) => {
                  const persenBar = Math.max(tahap.jumlah > 0 ? 12 : 0, Math.round((tahap.jumlah / maksCorong) * 100));
                  return (
                    <li key={tahap.status}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-redup">{tahap.label}</span>
                        <span className="font-bold text-teks">{tahap.jumlah}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-netral">
                        <div className={`h-full rounded-full ${WARNA_CORONG[idx]}`} style={{ width: `${persenBar}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="mt-5 rounded-xl border border-garis bg-latar/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-teks">
                <Sparkles size={13} className="text-[#D99B38]" aria-hidden="true" />
                Saran Lia
              </p>
              <form action={aksiBuatLaporan}>
                <TombolKirim className="text-[11px] font-bold text-[#9E6514] hover:underline">Minta analisis</TombolKirim>
              </form>
            </div>
            {saranLia.length > 0 ? (
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-redup">
                {saranLia.slice(0, 2).map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            ) : (
              <p className="mt-1.5 text-xs text-samar">Tekan &ldquo;Minta analisis&rdquo; agar Lia merangkum performa hari ini.</p>
            )}
          </div>
        </section>

        <KalkulatorDasbor mobil={ringkas.mobilKalkulator} bunga={showroom.bunga_flat_per_tahun} />
      </div>
    </div>
  );
}
