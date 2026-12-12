import Link from "next/link";
import { connection } from "next/server";
import { AlertCircle, CalendarDays, MessageSquare, Users } from "lucide-react";
import { Penyegar } from "@/components/penyegar";
import { Inisial, JudulHalaman, Kosong, Lencana, StatusLeadLencana, Titik } from "@/components/ui";
import { infoAgen } from "@/lib/agen";
import { formatJam, formatTanggal, relatif } from "@/lib/waktu";
import { aktivitasTerbaru, angkaDasbor, daftarLead, janjiAntara, rentangHariIni } from "@/server/kueri";

export const metadata = { title: "Dasbor" };

export default async function HalamanDasbor() {
  await connection();
  const angka = angkaDasbor();
  const { mulai, selesai } = rentangHariIni();
  const kunjungan = janjiAntara(mulai, selesai);
  const perlu = daftarLead().filter((l) => l.perlu_pemilik);
  const aktivitas = aktivitasTerbaru(8);
  const kotak = [
    { label: "Chat masuk hari ini", nilai: angka.chatMasuk, href: "/pembeli", Ikon: MessageSquare, warna: "bg-utama-muda text-utama" },
    { label: "Calon pembeli baru", nilai: angka.leadBaru, href: "/pembeli", Ikon: Users, warna: "bg-emas-muda text-[#995C16]" },
    { label: "Kunjungan hari ini", nilai: angka.kunjungan, href: "/jadwal", Ikon: CalendarDays, warna: "bg-[#E8F6F4] text-[#0E6E64]" },
    { label: "Perlu jawaban pemilik", nilai: angka.perluPemilik, href: "/pembeli", aksen: angka.perluPemilik > 0, Ikon: AlertCircle, warna: angka.perluPemilik > 0 ? "bg-aksen-muda text-aksen" : "bg-netral text-samar" },
  ];
  return (
    <>
      <Penyegar detik={5} />
      <JudulHalaman judul="Dasbor" keterangan={formatTanggal(new Date(), { hari: true })} />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {kotak.map(({ label, nilai, href, aksen, Ikon, warna }) => (
          <Link key={label} href={href} className="kartu group p-4 transition-all hover:-translate-y-0.5 hover:border-utama-garis hover:shadow-md">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-redup">{label}</p>
              <span className={`inline-flex size-8 items-center justify-center rounded-lg ${warna}`}><Ikon size={16} aria-hidden="true" /></span>
            </div>
            <p className={`mt-2 text-3xl font-extrabold tracking-tight ${aksen ? "text-aksen" : "text-teks"}`}>{nilai}</p>
          </Link>
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section className="kartu" aria-labelledby="j-perlu">
          <h2 id="j-perlu" className="judul-bagian border-b border-garis px-4 py-3">Chat perlu pemilik</h2>
          {perlu.length ? (
            <ul className="divide-y divide-garis">
              {perlu.map((l) => (
                <li key={l.id}>
                  <Link href={`/pembeli?lead=${l.id}`} className="block px-4 py-2.5 hover:bg-latar">
                    <p className="flex items-center gap-2 text-sm font-semibold">{l.nama} <Lencana nada="aksen">Perlu pemilik</Lencana></p>
                    <p className="truncate text-xs text-redup">{l.pesan_terakhir}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Kosong>Semua pertanyaan sudah terjawab.</Kosong>}
        </section>
        <section className="kartu" aria-labelledby="j-kunjungan">
          <h2 id="j-kunjungan" className="judul-bagian border-b border-garis px-4 py-3">Kunjungan hari ini</h2>
          {kunjungan.length ? (
            <ul className="divide-y divide-garis">
              {kunjungan.map((k) => (
                <li key={k.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="w-12 font-bold">{formatJam(k.waktu_kunjungan)}</span>
                  <span className="flex-1"><span className="font-semibold">{k.nama}</span><br /><span className="text-xs text-redup">{k.merek ? `${k.merek} ${k.model} ${k.tahun}` : "Belum memilih mobil"}</span></span>
                  <StatusLeadLencana status={k.lead_status as never} />
                </li>
              ))}
            </ul>
          ) : <Kosong>Tidak ada kunjungan hari ini.</Kosong>}
        </section>
        <section className="kartu" aria-labelledby="j-aktivitas">
          <h2 id="j-aktivitas" className="judul-bagian flex items-center justify-between border-b border-garis px-4 py-3">
            Aktivitas agen terbaru <Link href="/kantor" className="normal-case tracking-normal text-utama">Kantor Virtual</Link>
          </h2>
          <ul className="divide-y divide-garis">
            {aktivitas.map((a) => (
              <li key={a.id} className="flex gap-3 px-4 py-2.5">
                <Inisial huruf={infoAgen(a.agen)?.inisial ?? "?"} ukuran="sm" />
                <div className="min-w-0 text-sm">
                  <p className="line-clamp-2"><span className="font-semibold">{infoAgen(a.agen)?.nama}</span> <span className="text-redup">{a.ringkasan}</span></p>
                  <p className="flex items-center gap-1.5 text-[11px] text-samar"><Titik warna={a.status === "berjalan" ? "hijau" : a.status === "gagal" ? "aksen" : "abu"} />{relatif(a.waktu)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
