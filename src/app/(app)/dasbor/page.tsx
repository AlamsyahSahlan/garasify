import Link from "next/link";
import { connection } from "next/server";
import {
  Building2,
  CalendarDays,
  CarFront,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  MessageSquare,
  Plus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { aksiBuatLaporan } from "@/app/aksi";
import { GrafikTren } from "@/components/grafik-tren";
import { LangkahAwal } from "@/components/langkah-awal";
import { OrnamenMobil } from "@/components/logo";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { TombolSalin } from "@/components/tombol-salin";
import { Lencana } from "@/components/ui";
import { formatAngka, formatRupiah, rupiahSingkat } from "@/lib/format";
import { urlMedia } from "@/lib/media";
import { tautanBot } from "@/lib/telegram-aturan";
import { formatJam, formatTanggal, formatTanggalKalender, salamWaktu, tambahHari, tanggalLokal } from "@/lib/waktu";
import { angkaDasbor, daftarLead, ringkasanDasborEksekutif, statusTelegram } from "@/server/kueri";
import { ambilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Dasbor" };

function KepalaKartu({ judul, keterangan, aksi }: { judul: string; keterangan?: string; aksi?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-base font-bold text-teks">{judul}</h2>
        {keterangan && <p className="mt-0.5 text-sm text-samar">{keterangan}</p>}
      </div>
      {aksi}
    </div>
  );
}

function TautanKecil({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-0.5 text-sm font-medium text-utama hover:text-utama-tua">
      {children}
      <ChevronRight size={15} aria-hidden="true" />
    </Link>
  );
}

function Kosong({ Ikon, judul, isi, children }: { Ikon: LucideIcon; judul: string; isi: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-garis px-6 py-10 text-center">
      <span className="inline-flex size-10 items-center justify-center rounded-full bg-utama-muda text-utama">
        <Ikon size={19} aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-semibold text-teks">{judul}</p>
      <p className="mt-1 max-w-xs text-sm text-samar">{isi}</p>
      {children}
    </div>
  );
}

export default async function HalamanDasbor() {
  await connection();
  const pengguna = await wajibMasuk();
  const sid = pengguna.showroom_id;
  const showroom = ambilShowroom(sid);
  const tg = statusTelegram(sid);
  const angka = angkaDasbor(sid);
  const ringkas = ringkasanDasborEksekutif(sid);
  const perlu = daftarLead(sid, { status: "perlu_pemilik" });
  const chatBaru = daftarLead(sid, { status: "belum_dibaca" }).filter((l) => !l.perlu_pemilik);
  const zona = showroom.zona_waktu;
  const sekarang = new Date();
  const hariIni = tanggalLokal(sekarang, zona);
  const besok = tambahHari(hariIni, 1);

  const unitAktif = ringkas.jumlahTersedia + ringkas.jumlahDipesan;
  const nilaiStok = ringkas.nilaiStok >= 1_000_000_000
    ? `Rp ${(Math.round(ringkas.nilaiStok / 100_000_000) / 10).toString().replace(".", ",")} M`
    : ringkas.nilaiStok > 0
      ? rupiahSingkat(ringkas.nilaiStok).replace(" juta", " jt")
      : "Rp 0";
  const jadwalMinggu = ringkas.kunjunganMendatang.length;
  const populer = ringkas.mobilPopuler.filter((m) => m.jumlah_lead > 0);

  const ringkasan = [
    { label: "Nilai stok", nilai: nilaiStok, ket: `${unitAktif} mobil aktif`, href: "/mobil", Ikon: Wallet, title: formatRupiah(ringkas.nilaiStok) },
    { label: "Chat masuk", nilai: formatAngka(ringkas.totalChat7Hari), ket: `7 hari terakhir · ${angka.chatMasuk} hari ini`, href: "/pembeli", Ikon: MessageSquare },
    { label: "Calon pembeli baru", nilai: formatAngka(ringkas.totalLead7Hari), ket: `7 hari terakhir · ${angka.leadBaru} hari ini`, href: "/pembeli", Ikon: Users },
    {
      label: "Kunjungan hari ini",
      nilai: formatAngka(angka.kunjungan),
      ket: jadwalMinggu > 0 ? `${jadwalMinggu}${jadwalMinggu >= 6 ? "+" : ""} jadwal dalam 7 hari` : "Belum ada jadwal minggu ini",
      href: "/jadwal",
      Ikon: CalendarDays,
    },
  ];

  const tindakan = [
    ...perlu.map((l) => ({
      id: `l-${l.id}`,
      href: `/pembeli?lead=${l.id}`,
      judul: l.nama,
      sub: l.pesan_terakhir ?? "Menunggu balasan Anda",
      aksi: "Balas",
      Ikon: MessageSquare,
      warna: "bg-aksen-muda text-aksen",
    })),
    ...chatBaru.map((l) => ({
      id: `c-${l.id}`,
      href: `/pembeli?lead=${l.id}`,
      judul: `${l.nama} · chat baru`,
      sub: l.pesan_terakhir?.replace(/```[\s\S]*?```/g, "[tabel]") ?? "Pesan baru",
      aksi: "Buka",
      Ikon: MessageSquare,
      warna: "bg-emas-muda text-utama-tua",
    })),
    ...ringkas.iklanMenunggu.map((a) => ({
      id: `i-${a.car_id}`,
      href: `/mobil/${a.car_id}`,
      judul: `Iklan ${a.merek} ${a.model} ${a.tahun}`,
      sub: "Video dan teks iklan dari Rara menunggu persetujuan Anda",
      aksi: "Tinjau",
      Ikon: Clapperboard,
      warna: "bg-emas-muda text-utama-tua",
    })),
  ];

  const labelHari = (waktu: string) => {
    const tgl = tanggalLokal(waktu, zona);
    if (tgl === hariIni) return "Hari ini";
    if (tgl === besok) return "Besok";
    return formatTanggal(waktu, { pendek: true, zona }).replace(/ \d{4}$/, "");
  };

  const saranLia = ringkas.laporanTerakhir
    ? ringkas.laporanTerakhir.saran_teks
        .split("\n")
        .map((s) => s.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  return (
    <div className="space-y-6">
      <Penyegar detik={5} />

      <section className="kartu-gelap relative overflow-hidden px-6 py-7 sm:px-8" aria-label="Sambutan">
        <OrnamenMobil className="pointer-events-none absolute -bottom-10 -right-4 hidden w-[30rem] max-w-none sm:block" opasitas={0.32} />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:linear-gradient(90deg,transparent,black_60%)]" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emas-terang/80">{formatTanggal(sekarang, { hari: true, zona })}</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-[1.9rem]">
              {salamWaktu(sekarang, zona)}, <span className="teks-emas">{pengguna.nama}</span>
            </h1>
            <p className="mt-1.5 text-sm text-white/55">
              {showroom.nama} · {tindakan.length > 0 ? `${tindakan.length} hal menunggu tindakan Anda` : "Semua chat dan iklan sudah ditangani"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/kantor" className="tombol tombol-hantu">
              <Building2 size={16} aria-hidden="true" />
              Kantor Virtual
            </Link>
            <Link href="/mobil/baru" className="tombol tombol-emas">
              <Plus size={16} aria-hidden="true" />
              Tambah mobil
            </Link>
          </div>
        </div>
      </section>

      <LangkahAwal sid={sid} pemilik={pengguna.peran === "pemilik"} />

      <section aria-label="Ringkasan showroom" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {ringkasan.map(({ label, nilai, ket, href, Ikon, title }, i) => (
          <Link key={label} href={href} title={title}
            className="kartu group relative flex min-w-0 flex-col overflow-hidden p-4 transition-all sm:p-5 duration-300 hover:-translate-y-0.5 hover:border-emas-garis hover:shadow-[0_22px_40px_-26px_rgba(138,106,47,0.5)]">
            <span aria-hidden="true" className={`garis-emas absolute inset-x-0 top-0 transition-opacity ${i === 0 ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`} />
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-redup">{label}</p>
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(145deg,#2A2C31,#121316)] text-emas-terang shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <Ikon size={17} aria-hidden="true" />
              </span>
            </div>
            <p className={`mt-3 truncate text-[1.4rem] font-extrabold leading-none tracking-tight sm:text-[1.75rem] ${i === 0 ? "text-utama-tua" : "text-teks"}`}>{nilai}</p>
            <p className="mt-2.5 truncate text-xs text-samar">{ket}</p>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="kartu min-w-0 p-6 xl:col-span-2" aria-labelledby="j-tren">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="j-tren" className="text-base font-bold text-teks">Grafik Tren 7 Hari</h2>
              <p className="mt-0.5 text-sm text-samar">Chat masuk dan calon pembeli baru per hari</p>
            </div>
            <p className="text-sm text-redup">
              <strong className="font-bold text-teks">{formatAngka(ringkas.totalChat7Hari)}</strong> chat ·{" "}
              <strong className="font-bold text-teks">{formatAngka(ringkas.totalLead7Hari)}</strong> pembeli
            </p>
          </div>
          <GrafikTren data={ringkas.tren7Hari} />
        </section>

        <section className="kartu flex min-w-0 flex-col p-6" aria-labelledby="j-tindakan">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 id="j-tindakan" className="text-base font-bold text-teks">Perlu Tindakan</h2>
              <p className="mt-0.5 text-sm text-samar">Chat baru dan iklan yang menunggu Anda</p>
            </div>
            {tindakan.length > 0 && <Lencana nada="aksen">{tindakan.length}</Lencana>}
          </div>
          {tindakan.length === 0 ? (
            <Kosong Ikon={CheckCircle2} judul="Semua beres" isi="Tidak ada chat atau iklan yang menunggu Anda." />
          ) : (
            <>
              <ul className="space-y-2">
                {tindakan.slice(0, 5).map((t) => (
                  <li key={t.id}>
                    <Link href={t.href} className="group flex items-center gap-3 rounded-xl border border-garis p-3 transition-colors hover:border-garis-kuat hover:bg-latar">
                      <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${t.warna}`}>
                        <t.Ikon size={16} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-teks">{t.judul}</span>
                        <span className="block truncate text-xs text-samar">{t.sub}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center text-xs font-semibold text-utama">
                        {t.aksi}
                        <ChevronRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {tindakan.length > 5 && (
                <div className="mt-4">
                  <TautanKecil href="/pembeli">Lihat {tindakan.length - 5} lainnya</TautanKecil>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <section className="kartu flex min-w-0 flex-col p-6" aria-labelledby="j-kunjungan">
          <KepalaKartu judul="Kunjungan Hari Ini" keterangan="Dan jadwal berikutnya" aksi={<TautanKecil href="/jadwal">Jadwal</TautanKecil>} />
          {ringkas.kunjunganMendatang.length === 0 ? (
            <Kosong Ikon={CalendarDays} judul="Belum ada kunjungan" isi="Sinta akan mencatat jadwal saat calon pembeli ingin datang." />
          ) : (
            <ul className="-mx-2 space-y-1">
              {ringkas.kunjunganMendatang.slice(0, 4).map((k) => (
                <li key={k.id}>
                  <Link href="/jadwal" className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-latar">
                    <span className="flex w-16 shrink-0 flex-col items-center rounded-lg border border-garis bg-latar py-1.5">
                      <span className="text-sm font-bold text-teks">{formatJam(k.waktu_kunjungan, zona)}</span>
                      <span className={`text-[11px] font-medium ${tanggalLokal(k.waktu_kunjungan, zona) === hariIni ? "text-utama" : "text-samar"}`}>
                        {labelHari(k.waktu_kunjungan)}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-teks">{k.nama}</span>
                      <span className="block truncate text-xs text-samar">{k.merek ? `${k.merek} ${k.model} ${k.tahun}` : "Belum memilih mobil"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kartu flex min-w-0 flex-col p-6" aria-labelledby="j-populer">
          <KepalaKartu judul="Unit Paling Diminati" keterangan="Berdasarkan jumlah calon pembeli" aksi={<TautanKecil href="/mobil">Mobil</TautanKecil>} />
          {unitAktif === 0 ? (
            <Kosong Ikon={CarFront} judul="Belum ada mobil" isi="Tambahkan mobil agar Rara membuat video iklannya.">
              <Link href="/mobil/baru" className="tombol tombol-utama mt-4">
                <Plus size={15} aria-hidden="true" />
                Tambah mobil
              </Link>
            </Kosong>
          ) : populer.length === 0 ? (
            <Kosong Ikon={Users} judul="Belum ada peminat" isi="Pasang video iklan di media sosial dan arahkan pembeli ke bot Telegram Anda. Mobil yang paling banyak ditanya muncul di sini.">
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {tg.tersambung && tg.username ? (
                  <TombolSalin teks={tautanBot(tg.username)} label="Salin tautan bot Telegram" />
                ) : pengguna.peran === "pemilik" ? (
                  <Link href="/pengaturan#j-telegram" className="tombol tombol-utama">Sambungkan Telegram</Link>
                ) : null}
              </div>
            </Kosong>
          ) : (
            <ul className="-mx-2 space-y-1">
              {populer.map((m) => {
                const gambar = m.foto ?? m.poster;
                return (
                  <li key={m.id}>
                    <Link href={`/mobil/${m.id}`} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-latar">
                      <span className="flex h-11 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-garis bg-netral text-samar">
                        {gambar ? (
                          <img src={urlMedia(gambar)} alt="" className="size-full object-cover" loading="lazy" />
                        ) : (
                          <CarFront size={18} aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-teks">{m.merek} {m.model} {m.tahun}</span>
                        <span className="block truncate text-xs text-samar">{formatRupiah(m.harga)}</span>
                      </span>
                      <span className="shrink-0 text-xs font-medium text-redup">{m.jumlah_lead} peminat</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="kartu flex min-w-0 flex-col p-6 md:col-span-2 xl:col-span-1" aria-labelledby="j-saran">
          <KepalaKartu
            judul="Saran Lia"
            keterangan={ringkas.laporanTerakhir ? `Dari laporan ${formatTanggalKalender(ringkas.laporanTerakhir.tanggal)}` : "Belum ada laporan"}
            aksi={<TautanKecil href="/laporan">Laporan</TautanKecil>}
          />
          {saranLia.length > 0 ? (
            <ul className="flex-1 space-y-3">
              {saranLia.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-redup">
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-utama-muda text-[11px] font-bold text-utama">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex-1 text-sm text-samar">Minta Lia merangkum kondisi showroom hari ini dan memberi saran langkah berikutnya.</p>
          )}
          <form action={aksiBuatLaporan} className="mt-5">
            <TombolKirim className="tombol w-full">Minta saran terbaru</TombolKirim>
          </form>
        </section>
      </div>
    </div>
  );
}
