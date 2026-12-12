import Link from "next/link";
import { connection } from "next/server";
import { aksiJadwal } from "@/app/aksi";
import { FormJadwalManual, FormUbahJadwal } from "@/components/form-jadwal";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import { namaMobilPendek } from "@/lib/format";
import { awalHariLokal, bagianLokal, formatJam, formatTanggalKalender, jam2, singkatanZona, tambahHari, tanggalLokal } from "@/lib/waktu";
import { daftarLead, janjiAntara, type JanjiLengkap } from "@/server/kueri";
import { ambilShowroom, daftarMobil } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Jadwal" };

const LABEL = { terjadwal: "Terjadwal", datang: "Datang", batal: "Batal" } as const;

export default async function HalamanJadwal() {
  await connection();
  const { showroom_id: sid } = await wajibMasuk();
  const showroom = ambilShowroom(sid);
  const zona = showroom.zona_waktu;
  const hariIni = tanggalLokal(new Date().getTime(), zona);
  const janji = janjiAntara(sid, awalHariLokal(tambahHari(hariIni, -7), zona).toISOString(), awalHariLokal(tambahHari(hariIni, 91), zona).toISOString());
  const perHari = new Map<string, JanjiLengkap[]>();
  for (const j of janji) {
    const t = tanggalLokal(j.waktu_kunjungan, zona);
    if (!perHari.has(t)) perHari.set(t, []);
    perHari.get(t)!.push(j);
  }
  const urut = [...perHari.keys()].sort((a, b) => (a >= hariIni && b >= hariIni ? a.localeCompare(b) : a >= hariIni ? -1 : b >= hariIni ? 1 : b.localeCompare(a)));
  const pembeli = daftarLead(sid).map((l) => ({ id: l.id, nama: `${l.nama}${l.nomor_telepon ? ` · ${l.nomor_telepon}` : l.telegram_username ? ` · @${l.telegram_username}` : ""}` }));
  const mobil = daftarMobil(sid).filter((c) => c.status !== "terjual").map((c) => ({ id: c.id, nama: namaMobilPendek(c) }));
  const singkat = singkatanZona(zona);
  return (
    <>
      <Penyegar detik={8} />
      <JudulHalaman judul="Jadwal kunjungan" keterangan={`Jadwal dibuat Sinta saat pembeli memilih waktu, atau dicatat manual di sini. Semua jam dalam ${singkat}.`} />

      <section className="kartu mb-5" aria-labelledby="j-manual">
        <h2 id="j-manual" className="judul-bagian border-b border-garis px-4 py-3">Tambah jadwal manual</h2>
        <FormJadwalManual pembeli={pembeli} mobil={mobil} besok={tambahHari(hariIni, 1)} zona={singkat} />
      </section>

      {urut.length === 0 ? <div className="kartu"><Kosong>Belum ada jadwal kunjungan.</Kosong></div> : (
        <div className="space-y-4">
          {urut.map((t) => (
            <section key={t} className="kartu" aria-labelledby={`h-${t}`}>
              <h2 id={`h-${t}`} className="flex items-center gap-2 border-b border-garis px-4 py-3 text-sm font-bold">
                {formatTanggalKalender(t, { hari: true })}
                {t === hariIni && <Lencana nada="utama">Hari ini</Lencana>}
                {t === tambahHari(hariIni, 1) && <Lencana>Besok</Lencana>}
                {t < hariIni && <Lencana>Lewat</Lencana>}
              </h2>
              <ul className="divide-y divide-garis">
                {perHari.get(t)!.map((j) => {
                  const b = bagianLokal(j.waktu_kunjungan, zona);
                  return (
                    <li key={j.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                      <span className="w-14 text-base font-extrabold">{formatJam(j.waktu_kunjungan, zona)}</span>
                      <span className="min-w-40 flex-1">
                        <Link href={`/pembeli?lead=${j.lead_id}`} className="font-semibold hover:underline">{j.nama}</Link>
                        <span className="block text-xs text-redup">{j.merek ? `${j.merek} ${j.model} ${j.tahun}` : "Belum memilih mobil"}{j.nomor_telepon ? ` · ${j.nomor_telepon}` : ""}</span>
                      </span>
                      <Lencana nada={j.status === "datang" ? "hijau" : j.status === "batal" ? "netral" : "utama"}>{j.lead_status === "membeli" ? "Membeli" : LABEL[j.status]}</Lencana>
                      {j.pengingat_terkirim ? <Lencana>Pengingat H-1 terkirim</Lencana> : null}
                      {j.status === "terjadwal" && (
                        <span className="flex flex-wrap gap-1.5">
                          {(["datang", "membeli", "batal"] as const).map((a) => (
                            <form key={a} action={aksiJadwal}>
                              <input type="hidden" name="id" value={j.id} /><input type="hidden" name="aksi" value={a} />
                              <TombolKirim className={a === "membeli" ? "tombol tombol-utama" : "tombol"}>{a === "datang" ? "Datang" : a === "membeli" ? "Membeli" : "Batal"}</TombolKirim>
                            </form>
                          ))}
                          <FormUbahJadwal id={j.id} tanggal={t} jam={`${jam2(b.jam)}:${jam2(b.menit)}`} zona={singkat} />
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
