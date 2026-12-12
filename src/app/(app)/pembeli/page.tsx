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
import { daftarLead, FILTER_STATUS_KHUSUS, tandaiChatDibaca } from "@/server/kueri";
import { ambilShowroom, leadShowroom, mobilShowroom, pesanLead } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Pembeli" };

const LABEL_KIRIM: Record<string, string> = { antre: "Sedang dikirim", terkirim: "Terkirim", gagal: "Gagal terkirim", demo: "Tersimpan (tanpa Telegram)" };

const LABEL_SUMBER: Record<string, string> = { telegram: "Telegram", katalog: "Katalog", manual: "Manual" };

type Cari = { lead?: string; q?: string; status?: string; sumber?: string };

export default async function HalamanPembeli({ searchParams }: { searchParams: Promise<Cari> }) {
  await connection();
  const { showroom_id: sid } = await wajibMasuk();
  const zona = ambilShowroom(sid).zona_waktu;
  const cari = await searchParams;
  const { lead: leadParam, q = "", status = "", sumber = "" } = cari;
  const leads = daftarLead(sid, { q, status, sumber });
  // Pada saringan "Chat baru" chat tidak dibuka otomatis; bila dibuka otomatis, chat langsung terbaca lalu hilang dari daftar.
  const otomatis = status === "belum_dibaca" ? 0 : leads[0]?.id ?? 0;
  const lead = leadShowroom(sid, Number(leadParam ?? otomatis));
  // Chat yang sedang dibuka dianggap sudah dibaca (halaman ini disegarkan tiap 3 detik).
  if (lead) {
    tandaiChatDibaca(sid, lead.id);
    const diDaftar = leads.find((l) => l.id === lead.id);
    if (diDaftar) diDaftar.belum_dibaca = 0;
    else if (status === "belum_dibaca") {
      // Tetap tampilkan chat yang sedang dibuka walau sudah terbaca, agar tidak hilang saat halaman disegarkan.
      const sama = daftarLead(sid, { q, sumber }).find((l) => l.id === lead.id);
      if (sama) leads.unshift({ ...sama, belum_dibaca: 0 });
    }
  }
  const jumlahBaru = leads.filter((l) => l.belum_dibaca).length;
  const pesan = lead ? pesanLead(lead.id) : [];
  const car = lead?.car_id_diminati ? mobilShowroom(sid, lead.car_id_diminati) : undefined;
  const adaFilter = !!(q || status || sumber);
  const tautan = (id: number) => `/pembeli?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(sumber ? { sumber } : {}), lead: String(id) })}#percakapan`;
  const db = getDb();
  const janji = lead ? (db.prepare("SELECT * FROM appointments WHERE lead_id = ? ORDER BY waktu_kunjungan DESC").all(lead.id) as { id: number; waktu_kunjungan: string; status: string }[]) : [];
  const simulasi = lead ? (db.prepare("SELECT * FROM credit_simulations WHERE lead_id = ? ORDER BY id DESC LIMIT 5").all(lead.id) as { id: number; uang_muka: number; tenor_bulan: number; cicilan_per_bulan: number }[]) : [];
  const diambilAlih = lead?.agen_aktif === "pemilik";

  return (
    <>
      <Penyegar detik={3} />
      <JudulHalaman judul="Pembeli" keterangan="Semua chat calon pembeli dari Telegram dan katalog. Dimas membalas otomatis 24 jam; Anda bisa ikut membalas kapan saja." />
      <form className="kartu mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_170px_auto]" role="search" aria-label="Cari calon pembeli">
        <label className="sr-only" htmlFor="q-pembeli">Cari nama, nomor telepon, atau username</label>
        <input id="q-pembeli" name="q" defaultValue={q} className="masukan" placeholder="Cari nama, nomor telepon, atau @username" />
        <label className="sr-only" htmlFor="status-filter">Status</label>
        <select id="status-filter" name="status" defaultValue={status} className="masukan">
          <option value="">Semua status</option>
          {Object.entries(FILTER_STATUS_KHUSUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          {STATUS_LEAD.map((s) => <option key={s} value={s}>{LABEL_STATUS_LEAD[s]}</option>)}
        </select>
        <label className="sr-only" htmlFor="sumber-filter">Sumber chat</label>
        <select id="sumber-filter" name="sumber" defaultValue={sumber} className="masukan">
          <option value="">Semua sumber</option>
          <option value="telegram">Telegram</option>
          <option value="katalog">Katalog</option>
          <option value="manual">Manual</option>
        </select>
        <div className="flex gap-2">
          <button className="tombol tombol-utama flex-1">Terapkan</button>
          {adaFilter && <Link href="/pembeli" className="tombol">Reset</Link>}
        </div>
      </form>
      <div className="grid gap-4 lg:grid-cols-[300px_1fr] xl:grid-cols-[300px_1fr_280px]">
        <section className="kartu max-h-[75vh] overflow-y-auto" aria-label="Daftar calon pembeli">
          <p className="flex items-center justify-between border-b border-garis px-3 py-2 text-xs font-semibold text-samar"><span>{leads.length} calon pembeli{adaFilter ? " cocok" : ""}</span>{jumlahBaru > 0 && <span className="text-utama">{jumlahBaru} chat baru</span>}</p>
          {leads.length === 0 ? <Kosong>{status === "belum_dibaca" ? "Semua chat sudah Anda buka." : adaFilter ? "Tidak ada calon pembeli yang cocok dengan pencarian." : "Belum ada calon pembeli."}</Kosong> : (
            <ul className="divide-y divide-garis">
              {leads.map((l) => (
                <li key={l.id}>
                  <Link href={tautan(l.id)} aria-current={l.id === lead?.id ? "true" : undefined}
                    className={`block px-3 py-2.5 ${l.id === lead?.id ? "bg-utama-muda" : "hover:bg-latar"}`}>
                    <div className="flex items-center gap-2">
                      {l.belum_dibaca ? <span className="size-2 shrink-0 rounded-full bg-emas" title="Chat baru belum dibaca" /> : null}
                      <span className={`flex-1 truncate text-sm ${l.belum_dibaca ? "font-extrabold text-teks" : "font-semibold"}`}>{l.nama}</span>
                      <span className="text-[11px] text-samar">{l.waktu_terakhir ? relatif(l.waktu_terakhir, new Date().getTime(), zona) : ""}</span>
                    </div>
                    <p className="truncate text-xs text-redup">{l.pesan_terakhir?.replace(/```[\s\S]*?```/g, "[tabel]") ?? "-"}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <StatusLeadLencana status={l.status} />
                      <Lencana>{LABEL_SUMBER[l.sumber] ?? l.sumber}</Lencana>
                      {l.belum_dibaca ? <Lencana nada="utama">Chat baru</Lencana> : null}
                      {l.perlu_pemilik ? <Lencana nada="aksen">Perlu dijawab Anda</Lencana> : null}
                      {l.agen_aktif === "pemilik" && <Lencana nada="utama">Dibalas pemilik</Lencana>}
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
                  <TombolKirim className={diambilAlih ? "tombol" : "tombol tombol-utama"}>{diambilAlih ? "Biarkan Dimas membalas lagi" : "Saya balas sendiri"}</TombolKirim>
                </form>
              </div>
              <p className={`border-b border-garis px-4 py-1.5 text-xs ${diambilAlih ? "bg-utama-muda text-utama" : "bg-latar text-redup"}`}>
                {diambilAlih
                  ? "Anda yang membalas chat ini. Dimas berhenti membalas otomatis sampai Anda menekan \"Biarkan Dimas membalas lagi\"."
                  : lead.perlu_pemilik
                    ? "Pembeli ini butuh jawaban Anda (misalnya soal tawar harga). Tulis balasan di bawah, atau tekan \"Saya balas sendiri\" agar Dimas berhenti membalas."
                    : "Dimas sedang membalas chat ini secara otomatis. Anda tetap bisa menulis balasan di bawah."}
              </p>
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
                        <p className="mt-1 text-[10px] text-samar">{formatTanggalJam(m.waktu, zona)}{keluar ? ` · ${LABEL_KIRIM[m.status_kirim]}` : ""}</p>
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
              <dt className="text-samar">Sumber</dt><dd>{LABEL_SUMBER[lead.sumber] ?? lead.sumber}</dd>
              <dt className="text-samar">Telegram</dt><dd>{lead.telegram_username ? `@${lead.telegram_username}` : "-"}</dd>
              <dt className="text-samar">Telepon</dt><dd>{lead.nomor_telepon ?? "-"}</dd>
              <dt className="text-samar">Mobil</dt><dd>{car ? <Link className="font-semibold text-utama" href={`/mobil/${car.id}`}>{car.merek} {car.model} {car.tahun}</Link> : "-"}</dd>
              <dt className="text-samar">Dibalas oleh</dt><dd>{diambilAlih ? "Anda (pemilik)" : "Dimas (otomatis)"}</dd>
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
                <ul className="space-y-1">{janji.map((j) => <li key={j.id}>{formatTanggalJam(j.waktu_kunjungan, zona)} · <span className="capitalize">{j.status}</span></li>)}</ul>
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
