import Link from "next/link";
import { connection } from "next/server";
import { aksiJadwal } from "@/app/aksi";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import { awalHariWita, formatJam, formatTanggal, tambahHari, tanggalWita } from "@/lib/waktu";
import { janjiAntara, type JanjiLengkap } from "@/server/kueri";

export const metadata = { title: "Jadwal" };

const LABEL = { terjadwal: "Terjadwal", datang: "Datang", batal: "Batal" } as const;

export default async function HalamanJadwal() {
  await connection();
  const hariIni = tanggalWita();
  const janji = janjiAntara(awalHariWita(tambahHari(hariIni, -7)).toISOString(), awalHariWita(tambahHari(hariIni, 31)).toISOString());
  const perHari = new Map<string, JanjiLengkap[]>();
  for (const j of janji) {
    const t = tanggalWita(j.waktu_kunjungan);
    if (!perHari.has(t)) perHari.set(t, []);
    perHari.get(t)!.push(j);
  }
  const urut = [...perHari.keys()].sort((a, b) => (a >= hariIni && b >= hariIni ? a.localeCompare(b) : a >= hariIni ? -1 : b >= hariIni ? 1 : b.localeCompare(a)));
  return (
    <>
      <Penyegar detik={5} />
      <JudulHalaman judul="Jadwal kunjungan" keterangan="Jadwal dibuat Sinta saat pembeli memilih waktu. Tandai hasil kunjungan di sini." />
      {urut.length === 0 ? <div className="kartu"><Kosong>Belum ada jadwal kunjungan.</Kosong></div> : (
        <div className="space-y-4">
          {urut.map((t) => (
            <section key={t} className="kartu" aria-labelledby={`h-${t}`}>
              <h2 id={`h-${t}`} className="flex items-center gap-2 border-b border-garis px-4 py-3 text-sm font-bold">
                {formatTanggal(`${t}T12:00:00+08:00`, { hari: true })}
                {t === hariIni && <Lencana nada="utama">Hari ini</Lencana>}
                {t === tambahHari(hariIni, 1) && <Lencana>Besok</Lencana>}
                {t < hariIni && <Lencana>Lewat</Lencana>}
              </h2>
              <ul className="divide-y divide-garis">
                {perHari.get(t)!.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                    <span className="w-14 text-base font-extrabold">{formatJam(j.waktu_kunjungan)}</span>
                    <span className="min-w-40 flex-1">
                      <Link href={`/pembeli?lead=${j.lead_id}`} className="font-semibold hover:underline">{j.nama}</Link>
                      <span className="block text-xs text-redup">{j.merek ? `${j.merek} ${j.model} ${j.tahun}` : "Belum memilih mobil"}{j.nomor_telepon ? ` · ${j.nomor_telepon}` : ""}</span>
                    </span>
                    <Lencana nada={j.status === "datang" ? "hijau" : j.status === "batal" ? "netral" : "utama"}>{j.lead_status === "membeli" ? "Membeli" : LABEL[j.status]}</Lencana>
                    {j.pengingat_terkirim ? <Lencana>Pengingat H-1 terkirim</Lencana> : null}
                    {j.status === "terjadwal" && (
                      <span className="flex gap-1.5">
                        {(["datang", "membeli", "batal"] as const).map((a) => (
                          <form key={a} action={aksiJadwal}>
                            <input type="hidden" name="id" value={j.id} /><input type="hidden" name="aksi" value={a} />
                            <TombolKirim className={a === "membeli" ? "tombol tombol-utama" : "tombol"}>{a === "datang" ? "Datang" : a === "membeli" ? "Membeli" : "Batal"}</TombolKirim>
                          </form>
                        ))}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
