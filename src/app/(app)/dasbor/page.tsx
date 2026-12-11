import Link from "next/link";
import { connection } from "next/server";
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
    { label: "Chat masuk hari ini", nilai: angka.chatMasuk, href: "/pembeli" },
    { label: "Calon pembeli baru", nilai: angka.leadBaru, href: "/pembeli" },
    { label: "Kunjungan hari ini", nilai: angka.kunjungan, href: "/jadwal" },
    { label: "Perlu jawaban pemilik", nilai: angka.perluPemilik, href: "/pembeli", aksen: angka.perluPemilik > 0 },
  ];
  return (
    <>
      <Penyegar detik={5} />
      <JudulHalaman judul="Dasbor" keterangan={formatTanggal(new Date(), { hari: true })} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kotak.map((k) => (
          <Link key={k.label} href={k.href} className="kartu p-4 hover:border-utama">
            <p className="text-xs font-semibold text-redup">{k.label}</p>
            <p className={`mt-1 text-3xl font-extrabold ${k.aksen ? "text-aksen" : ""}`}>{k.nilai}</p>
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
