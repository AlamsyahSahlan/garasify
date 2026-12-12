import { connection } from "next/server";
import { aksiBuatLaporan } from "@/app/aksi";
import { GrafikBatang } from "@/components/grafik";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import type { DataLaporan } from "@/agents/lia";
import { formatTanggalJam, formatTanggalKalender, singkatanZona, tambahHari, tanggalLokal } from "@/lib/waktu";
import { getDb } from "@/server/db";
import { daftarLaporan } from "@/server/kueri";
import { ambilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Laporan" };

export default async function HalamanLaporan() {
  await connection();
  const { showroom_id: sid } = await wajibMasuk();
  const zona = ambilShowroom(sid).zona_waktu;
  const laporan = daftarLaporan(sid, 14);
  const hariIni = tanggalLokal(new Date().getTime(), zona);
  const peta = new Map(laporan.map((l) => [l.tanggal, JSON.parse(l.data_json) as DataLaporan]));
  const grafik = Array.from({ length: 7 }, (_, i) => tambahHari(hariIni, i - 6)).map((t) => ({ tanggal: t, chat: peta.get(t)?.chat_masuk ?? 0, lead: peta.get(t)?.lead_baru ?? 0 }));
  const sedang = !!getDb().prepare("SELECT 1 FROM jobs WHERE showroom_id = ? AND jenis = 'lia' AND status IN ('antre','berjalan')").get(sid);
  return (
    <>
      <Penyegar detik={sedang ? 3 : 10} />
      <JudulHalaman judul="Laporan harian" keterangan={`Disusun Lia setiap pukul 20.00 ${singkatanZona(zona)}. Angka dihitung sistem; saran ditulis Lia.`}
        aksi={<form action={aksiBuatLaporan}><TombolKirim className="tombol tombol-utama" disabled={sedang}>{sedang ? "Lia sedang menyusun..." : "Buat laporan sekarang"}</TombolKirim></form>} />
      <section className="kartu mb-5 p-4" aria-labelledby="j-grafik">
        <h2 id="j-grafik" className="judul-bagian mb-3">7 hari terakhir</h2>
        <GrafikBatang data={grafik} />
      </section>
      {laporan.length === 0 ? <div className="kartu"><Kosong>Belum ada laporan.</Kosong></div> : (
        <div className="space-y-3">
          {laporan.map((l) => {
            const d = JSON.parse(l.data_json) as DataLaporan;
            return (
              <details key={l.id} className="kartu group" open={l === laporan[0]}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-3">
                  <span className="font-bold">{formatTanggalKalender(l.tanggal, { hari: true })}</span>
                  <span className="text-sm text-redup">{d.chat_masuk} chat · {d.lead_baru} pembeli baru · {d.kunjungan_besok} kunjungan besok</span>
                  <span className="ml-auto flex gap-1.5">
                    {l.terkirim_telegram ? <Lencana nada="utama">Terkirim ke Telegram pemilik</Lencana> : null}
                    {l.mode === "cadangan" ? <Lencana nada="aksen">Mode cadangan</Lencana> : l.mode === "copilot" ? <Lencana>Copilot</Lencana> : null}
                  </span>
                </summary>
                <div className="grid gap-4 border-t border-garis p-4 md:grid-cols-2">
                  <table className="tabel">
                    <tbody>
                      <tr><td>Chat masuk</td><td className="text-right font-semibold">{d.chat_masuk}</td></tr>
                      <tr><td>Calon pembeli baru</td><td className="text-right font-semibold">{d.lead_baru}</td></tr>
                      <tr><td>Calon pembeli serius</td><td className="text-right font-semibold">{d.lead_serius}</td></tr>
                      <tr><td>Kunjungan besok</td><td className="text-right font-semibold">{d.kunjungan_besok}</td></tr>
                      <tr><td>Terjual</td><td className="text-right font-semibold">{d.terjual}</td></tr>
                      <tr><td>Menunggu jawaban pemilik</td><td className="text-right font-semibold">{d.menunggu_pemilik}</td></tr>
                      <tr><td>Paling diminati</td><td className="text-right font-semibold">{d.paling_diminati ? `${d.paling_diminati.nama} (${d.paling_diminati.jumlah})` : "-"}</td></tr>
                      <tr><td>Tidak ditanyakan 7 hari</td><td className="text-right font-semibold">{d.tidak_ditanyakan.length ? d.tidak_ditanyakan.map((t) => t.nama).join(", ") : "-"}</td></tr>
                    </tbody>
                  </table>
                  <div>
                    <h3 className="judul-bagian mb-2">Saran Lia</h3>
                    <ol className="list-decimal space-y-1.5 pl-5 text-sm">{l.saran_teks.split("\n").filter(Boolean).map((s, i) => <li key={i}>{s}</li>)}</ol>
                    <p className="mt-3 text-xs text-samar">Dibuat {formatTanggalJam(l.dibuat_pada, zona)}</p>
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      )}
    </>
  );
}
