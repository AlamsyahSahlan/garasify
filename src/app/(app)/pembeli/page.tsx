import Link from "next/link";
import { connection } from "next/server";
import { aksiAmbilAlih, aksiBalasManual, aksiStatusLead } from "@/app/aksi";
import { IsiPesan } from "@/components/isi-pesan";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { JudulHalaman, Kosong, Lencana, StatusLeadLencana } from "@/components/ui";
import { LABEL_PENGIRIM, LABEL_STATUS_LEAD } from "@/lib/agen";
import { formatRupiah } from "@/lib/format";
import type { Tombol } from "@/lib/types";
import { STATUS_LEAD } from "@/lib/types";
import { formatTanggalJam, relatif } from "@/lib/waktu";
import { getDb } from "@/server/db";
import { daftarLead } from "@/server/kueri";
import { ambilLead, ambilMobil, pesanLead } from "@/server/repo";

export const metadata = { title: "Pembeli" };

const LABEL_KIRIM: Record<string, string> = { antre: "Dalam antrean", terkirim: "Terkirim", gagal: "Gagal terkirim", demo: "Demo (tanpa Telegram)" };

export default async function HalamanPembeli({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  await connection();
  const { lead: leadParam } = await searchParams;
  const leads = daftarLead();
  const lead = ambilLead(Number(leadParam ?? leads[0]?.id ?? 0));
  const pesan = lead ? pesanLead(lead.id) : [];
  const car = lead?.car_id_diminati ? ambilMobil(lead.car_id_diminati) : undefined;
  const db = getDb();
  const janji = lead ? (db.prepare("SELECT * FROM appointments WHERE lead_id = ? ORDER BY waktu_kunjungan DESC").all(lead.id) as { id: number; waktu_kunjungan: string; status: string }[]) : [];
  const simulasi = lead ? (db.prepare("SELECT * FROM credit_simulations WHERE lead_id = ? ORDER BY id DESC LIMIT 5").all(lead.id) as { id: number; uang_muka: number; tenor_bulan: number; cicilan_per_bulan: number }[]) : [];
  const diambilAlih = lead?.agen_aktif === "pemilik";

  return (
    <>
      <Penyegar detik={3} />
      <JudulHalaman judul="Pembeli" keterangan="Semua chat calon pembeli dari Telegram dan katalog." />
      <div className="grid gap-4 lg:grid-cols-[300px_1fr] xl:grid-cols-[300px_1fr_280px]">
        <section className="kartu max-h-[75vh] overflow-y-auto" aria-label="Daftar calon pembeli">
          {leads.length === 0 ? <Kosong>Belum ada calon pembeli.</Kosong> : (
            <ul className="divide-y divide-garis">
              {leads.map((l) => (
                <li key={l.id}>
                  <Link href={`/pembeli?lead=${l.id}#percakapan`} aria-current={l.id === lead?.id ? "true" : undefined}
                    className={`block px-3 py-2.5 ${l.id === lead?.id ? "bg-utama-muda" : "hover:bg-latar"}`}>
                    <div className="flex items-center gap-2">
                      <span className="flex-1 truncate text-sm font-semibold">{l.nama}</span>
                      <span className="text-[11px] text-samar">{l.waktu_terakhir ? relatif(l.waktu_terakhir) : ""}</span>
                    </div>
                    <p className="truncate text-xs text-redup">{l.pesan_terakhir?.replace(/```[\s\S]*?```/g, "[tabel]") ?? "-"}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <StatusLeadLencana status={l.status} />
                      <Lencana>{l.sumber === "telegram" ? "Telegram" : "Katalog"}</Lencana>
                      {l.perlu_pemilik ? <Lencana nada="aksen">Perlu pemilik</Lencana> : null}
                      {l.agen_aktif === "pemilik" && <Lencana nada="utama">Diambil alih</Lencana>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="percakapan" className="kartu flex min-h-[60vh] scroll-mt-16 flex-col" aria-label="Percakapan">
          {!lead ? <Kosong>Pilih calon pembeli.</Kosong> : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-garis px-4 py-3">
                <div className="flex-1">
                  <h2 className="font-bold">{lead.nama}</h2>
                  <p className="text-xs text-redup">{car ? `Tertarik pada ${car.merek} ${car.model} ${car.tahun}` : "Belum memilih mobil"}</p>
                </div>
                <form action={aksiAmbilAlih}>
                  <input type="hidden" name="lead_id" value={lead.id} />
                  <input type="hidden" name="mode" value={diambilAlih ? "serahkan" : "ambil"} />
                  <TombolKirim className={diambilAlih ? "tombol" : "tombol tombol-aksen"}>{diambilAlih ? "Serahkan ke agen" : "Ambil alih"}</TombolKirim>
                </form>
              </div>
              {diambilAlih && <p className="border-b border-garis bg-utama-muda px-4 py-1.5 text-xs text-utama">Anda mengambil alih percakapan ini. Dimas tidak membalas otomatis sampai diserahkan kembali.</p>}
              <ol className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
                {pesan.map((m) => {
                  const keluar = m.arah === "keluar";
                  const tombol = m.tombol_json ? (JSON.parse(m.tombol_json) as Tombol[]).filter((t) => !t.data.startsWith("__")) : [];
                  return (
                    <li key={m.id} className={`flex ${keluar ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] rounded-k border px-3 py-2 text-sm ${keluar ? (m.pengirim === "pemilik" ? "border-aksen-garis bg-aksen-muda" : "border-utama-garis bg-utama-muda") : "border-garis bg-panel"}`}>
                        <p className="mb-1 text-[11px] font-bold text-redup">{keluar ? LABEL_PENGIRIM[m.pengirim] : lead.nama}</p>
                        <IsiPesan isi={m.isi} lampiran={m.lampiran_path} />
                        {tombol.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">{tombol.map((t) => <span key={t.data} className="rounded-k border border-garis bg-panel px-2 py-0.5 text-[11px] font-semibold text-redup">{t.teks}</span>)}</div>
                        )}
                        <p className="mt-1 text-[10px] text-samar">{formatTanggalJam(m.waktu)}{keluar ? ` · ${LABEL_KIRIM[m.status_kirim]}` : ""}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <form action={aksiBalasManual} className="flex gap-2 border-t border-garis p-3">
                <input type="hidden" name="lead_id" value={lead.id} />
                <label className="sr-only" htmlFor="isi-balasan">Balasan pemilik</label>
                <textarea id="isi-balasan" name="isi" rows={2} required maxLength={2000} className="masukan flex-1" placeholder={lead.telegram_chat_id ? "Tulis balasan. Terkirim ke Telegram pembeli sebagai pemilik." : "Tulis balasan sebagai pemilik."} />
                <TombolKirim className="tombol tombol-utama self-end">Kirim</TombolKirim>
              </form>
            </>
          )}
        </section>

        {lead && (
          <section className="kartu h-fit lg:col-span-2 xl:col-span-1" aria-label="Info calon pembeli">
            <h2 className="judul-bagian border-b border-garis px-4 py-3">Info calon pembeli</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 p-4 text-sm">
              <dt className="text-samar">Sumber</dt><dd>{lead.sumber === "telegram" ? "Telegram" : "Katalog"}</dd>
              <dt className="text-samar">Telegram</dt><dd>{lead.telegram_username ? `@${lead.telegram_username}` : "-"}</dd>
              <dt className="text-samar">Telepon</dt><dd>{lead.nomor_telepon ?? "-"}</dd>
              <dt className="text-samar">Mobil</dt><dd>{car ? <Link className="font-semibold text-utama" href={`/mobil/${car.id}`}>{car.merek} {car.model} {car.tahun}</Link> : "-"}</dd>
              <dt className="text-samar">Agen aktif</dt><dd className="capitalize">{lead.agen_aktif}</dd>
              <dt className="text-samar">Pengingat</dt><dd>{lead.jumlah_pengingat} kali</dd>
              {lead.catatan && <><dt className="text-samar">Catatan</dt><dd>{lead.catatan}</dd></>}
            </dl>
            <form action={aksiStatusLead} className="flex gap-2 border-t border-garis p-4">
              <input type="hidden" name="lead_id" value={lead.id} />
              <label className="sr-only" htmlFor="status-lead">Status</label>
              <select id="status-lead" name="status" defaultValue={lead.status} className="masukan">
                {STATUS_LEAD.map((s) => <option key={s} value={s}>{LABEL_STATUS_LEAD[s]}</option>)}
              </select>
              <TombolKirim className="tombol">Ubah</TombolKirim>
            </form>
            {janji.length > 0 && (
              <div className="border-t border-garis p-4 text-sm">
                <h3 className="judul-bagian mb-1.5">Jadwal kunjungan</h3>
                <ul className="space-y-1">{janji.map((j) => <li key={j.id}>{formatTanggalJam(j.waktu_kunjungan)} · <span className="capitalize">{j.status}</span></li>)}</ul>
              </div>
            )}
            {simulasi.length > 0 && (
              <div className="border-t border-garis p-4 text-sm">
                <h3 className="judul-bagian mb-1.5">Simulasi kredit</h3>
                <ul className="space-y-1">{simulasi.map((s) => <li key={s.id}>{s.tenor_bulan / 12} tahun: {formatRupiah(s.cicilan_per_bulan)}/bulan (uang muka {formatRupiah(s.uang_muka)})</li>)}</ul>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
