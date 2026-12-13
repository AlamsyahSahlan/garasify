"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BookmarkPlus, Lock, Send, SlidersHorizontal, Sparkles } from "lucide-react";
import { aksiRevisiVideo, aksiSimpanGayaVideo, aksiUbahCepatVideo, type HasilAksi } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";
import {
  DURASI_KLIP, DURASI_PENUTUP, DURASI_TOTAL, GAYA_WARNA_VIDEO, NAMA_GAYA_WARNA, NAMA_PRESET, NAMA_TRANSISI, namaWarnaHex, type PengaturanVideo, TRANSISI_VIDEO,
} from "@/lib/pengaturan-video";

export type BarisRiwayatRevisi = {
  id: number; perintah: string; ringkasan: string | null; mode: string | null; status: string; gratis: boolean;
  versi: number | null; waktu: string; gagal: string | null;
};

export type KlipPanel = { media_id: number; nama: string; jenis: "foto" | "video"; durasiAsli: number | null; durasi: number | null; sembunyi: boolean; teks: string | null };

/** Perintah sekali klik untuk penjual yang baru mencoba. */
export const PERINTAH_CEPAT: { label: string; perintah: string }[] = [
  { label: "Perlama 40 dtk", perintah: "Perlama video jadi 40 detik" },
  { label: "Gaya fokus kredit", perintah: "Ubah ke gaya fokus kredit dengan uang muka 20%" },
  { label: "Gaya mewah emas", perintah: "Pakai gaya mewah emas" },
  { label: "Gaya TikTok cepat", perintah: "Pakai gaya TikTok cepat" },
  { label: "Latar akhir foto buram", perintah: "Latar akhir pakai foto mobil yang diburamkan" },
  { label: "Transisi geser", perintah: "Pakai transisi geser halus" },
  { label: "Matikan musik", perintah: "Matikan musik" },
];

const LABEL_MODE: Record<string, string> = { copilot: "Copilot", cadangan: "Mode cadangan", manual: "Ubah cepat" };

function Pesan({ hasil }: { hasil: HasilAksi }) {
  if (!hasil) return null;
  return <p role="status" className={`rounded-k border px-3 py-2 text-sm ${hasil.ok ? "border-utama-garis bg-utama-muda text-utama-tua" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>{hasil.pesan}</p>;
}

function statusRevisi(r: BarisRiwayatRevisi): { teks: string; nada: string } {
  if (r.gagal) return { teks: `Gagal: ${r.gagal}`, nada: "text-aksen" };
  if (r.status === "selesai") return { teks: `Versi ${r.versi} siap. Periksa lalu tekan "Setujui iklan".`, nada: "text-utama-tua" };
  if (r.status === "tanpa_perubahan") return { teks: "Video tidak diubah.", nada: "text-redup" };
  return { teks: "Rara sedang merakit ulang video...", nada: "text-[#7A4B0F]" };
}

/** Bagian panel yang terkunci: tetap terlihat (redup) dan setiap klik menampilkan pesan kunci. */
function BagianKunci({ terkunci, onKlik, label, children }: { terkunci: boolean; onKlik: () => void; label: string; children: ReactNode }) {
  if (!terkunci) return <>{children}</>;
  return (
    <div className="relative">
      <div inert className="pointer-events-none select-none opacity-45">{children}</div>
      <button type="button" onClick={onKlik} aria-label={label}
        className="absolute inset-0 cursor-not-allowed rounded-k focus-visible:outline focus-visible:outline-2 focus-visible:outline-utama" />
    </div>
  );
}

export type KunciRevisi = { jenis: "paket" | "habis"; pesan: string; pemilik: boolean } | null;

/** Pesan saat bagian revisi yang terkunci diklik: ajakan daftar Starter/Pro (Paket Gratis) atau batas per mobil habis. */
function PesanKunci({ kunci }: { kunci: NonNullable<KunciRevisi> }) {
  return (
    <div role="alert" className="space-y-2 rounded-k border border-emas-garis bg-emas-muda px-3 py-3 text-sm text-utama-tua">
      <p className="flex items-start gap-2 font-semibold"><Lock size={15} className="mt-0.5 shrink-0" aria-hidden="true" />{kunci.pesan}</p>
      {kunci.jenis === "paket" && (kunci.pemilik
        ? <Link href="/langganan" className="tombol tombol-utama">Daftar Paket Starter atau Pro</Link>
        : <p className="text-xs">Minta pemilik showroom mendaftar Paket Starter atau Pro.</p>)}
    </div>
  );
}

export function PanelRevisiVideo({ carId, riwayat, sisaRevisi, batasRevisi, kunci, sedangProses, pengaturan, klip }: {
  carId: number; riwayat: BarisRiwayatRevisi[]; sisaRevisi: number; batasRevisi: number; kunci: KunciRevisi; sedangProses: boolean;
  pengaturan: PengaturanVideo; klip: KlipPanel[];
}) {
  const [hasil, aksi] = useActionState(aksiRevisiVideo, null);
  const [hasilCepat, aksiCepat] = useActionState(aksiUbahCepatVideo, null);
  const [hasilGaya, aksiGaya] = useActionState(aksiSimpanGayaVideo, null);
  const [tampilKunci, setTampilKunci] = useState(0);
  const kotakKunci = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tampilKunci) kotakKunci.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [tampilKunci]);
  const klikKunci = () => setTampilKunci((n) => n + 1);
  const terkunci = !!kunci;
  // Batas per mobil habis: "Simpan gaya" tetap boleh karena tidak merakit video dan tidak memakai jatah revisi.
  const gayaTerkunci = kunci?.jenis === "paket";
  const labelKunci = kunci?.jenis === "paket" ? "Revisi video dengan Copilot terkunci. Klik untuk melihat cara membukanya." : "Batas revisi mobil ini sudah habis. Klik untuk melihat keterangan.";
  const urut = [...riwayat].reverse();
  const musik = !pengaturan.musik.aktif || pengaturan.musik.volume === "mati" ? "mati" : pengaturan.musik.volume;
  const ringkas = [
    `Gaya ${NAMA_PRESET[pengaturan.preset]}`,
    `±${pengaturan.durasi_target} detik`,
    NAMA_TRANSISI[pengaturan.transisi],
    `Warna ${NAMA_GAYA_WARNA[pengaturan.gaya_warna].toLowerCase()}`,
    musik === "mati" ? "Tanpa musik" : `Musik ${musik}`,
    `Tulisan ${pengaturan.teks.posisi}`,
    pengaturan.penutup.latar === "foto_buram" ? "Penutup foto buram" : `Penutup ${namaWarnaHex(pengaturan.penutup.warna_latar)}`,
  ];

  return (
    <section className="kartu" aria-labelledby="j-revisi">
      <div className="flex flex-wrap items-center gap-2 border-b border-garis px-4 py-3">
        <Sparkles size={16} className="text-emas" aria-hidden="true" />
        <h2 id="j-revisi" className="judul-bagian">Revisi Video dengan Copilot (Rara)</h2>
        <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emas-garis bg-emas-muda px-2.5 py-0.5 text-xs font-semibold text-[#7A4B0F]">
          {kunci?.jenis === "paket" ? <><Lock size={12} aria-hidden="true" />Khusus Paket Starter & Pro</>
            : kunci?.jenis === "habis" ? <><Lock size={12} aria-hidden="true" />Batas {batasRevisi} revisi mobil ini habis</>
              : `Revisi Copilot mobil ini: sisa ${sisaRevisi} dari ${batasRevisi}`}
        </span>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-sm text-redup">
          Kurang cocok dengan videonya? Tulis saja perubahan yang Anda mau. Rara merakit ulang video tegak dan mendatar menjadi versi baru. Versi lama tetap tersimpan.
        </p>
        <ul className="flex flex-wrap gap-1.5" aria-label="Pengaturan video sekarang">
          {ringkas.map((r) => <li key={r} className="rounded-full border border-garis bg-netral px-2.5 py-0.5 text-xs text-redup">{r}</li>)}
        </ul>

        {kunci && (kunci.jenis === "habis" || tampilKunci > 0) && <div ref={kotakKunci}><PesanKunci kunci={kunci} /></div>}

        <BagianKunci terkunci={terkunci} onKlik={klikKunci} label={labelKunci}>
          <div className="flex flex-wrap gap-2" aria-label="Perintah cepat">
            {PERINTAH_CEPAT.map((c) => (
              <form key={c.label} action={aksi}>
                <input type="hidden" name="car_id" value={carId} />
                <input type="hidden" name="perintah" value={c.perintah} />
                <TombolKirim className="tombol py-1 text-xs" disabled={sedangProses || terkunci} proses="Mengirim...">{c.label}</TombolKirim>
              </form>
            ))}
          </div>
        </BagianKunci>

        {urut.length > 0 && (
          <ol className="max-h-80 space-y-3 overflow-y-auto rounded-k border border-garis bg-netral/50 p-3" aria-label="Riwayat revisi">
            {urut.map((r) => {
              const st = statusRevisi(r);
              return (
                <li key={r.id} className="space-y-1.5">
                  <div className="ml-auto max-w-[85%] rounded-k rounded-br-sm bg-utama px-3 py-2 text-sm text-white">
                    <p className="whitespace-pre-line">{r.perintah}</p>
                    <p className="mt-0.5 text-[11px] text-white/60">Anda · {r.waktu}</p>
                  </div>
                  <div className="max-w-[90%] rounded-k rounded-bl-sm border border-garis bg-panel px-3 py-2 text-sm">
                    <p className="text-xs font-bold text-emas">Rara{r.mode ? ` · ${LABEL_MODE[r.mode] ?? r.mode}` : ""}{r.status !== "tanpa_perubahan" ? (r.gratis ? " · revisi Copilot" : " · memakai 1 kuota") : ""}</p>
                    {r.ringkasan ? <p className="mt-0.5">{r.ringkasan}</p> : <p className="mt-0.5 text-redup">Rara sedang membaca perintah Anda...</p>}
                    <p className={`mt-1 text-xs font-semibold ${st.nada}`}>{st.teks}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <BagianKunci terkunci={terkunci} onKlik={klikKunci} label={labelKunci}>
          <form action={aksi} key={riwayat[0]?.id ?? 0} className="space-y-2">
            <input type="hidden" name="car_id" value={carId} />
            <label htmlFor="perintah-revisi" className="label">Perintah revisi</label>
            <textarea id="perintah-revisi" name="perintah" rows={3} maxLength={500} required disabled={terkunci} className="masukan"
              placeholder={'Contoh: "Ganti warna latar akhir jadi hitam dengan tulisan emas, tambahkan tulisan \'Bisa kredit uang muka 20%\'"'} />
            <div className="flex flex-wrap items-center gap-2">
              <TombolKirim className="tombol tombol-utama" disabled={sedangProses || terkunci} proses="Mengirim ke Rara...">
                <Send size={15} aria-hidden="true" />Kirim revisi
              </TombolKirim>
              {sedangProses && <span className="text-xs text-[#7A4B0F]">Tunggu video selesai dibuat sebelum mengirim revisi berikutnya.</span>}
            </div>
            <Pesan hasil={hasil} />
          </form>
        </BagianKunci>

        <BagianKunci terkunci={terkunci} onKlik={klikKunci} label={labelKunci}>
          <details className="group rounded-k border border-garis">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-semibold text-utama hover:underline">
              <SlidersHorizontal size={15} aria-hidden="true" />Ubah cepat tanpa chat
            </summary>
            <form action={aksiCepat} className="space-y-4 border-t border-garis p-3">
              <input type="hidden" name="car_id" value={carId} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm"><span className="label">Durasi video (detik)</span>
                  <input name="durasi_target" type="number" min={DURASI_TOTAL.min} max={DURASI_TOTAL.maks} defaultValue={pengaturan.durasi_target} className="masukan" /></label>
                <label className="text-sm"><span className="label">Durasi layar penutup (detik)</span>
                  <input name="durasi_penutup" type="number" min={DURASI_PENUTUP.min} max={DURASI_PENUTUP.maks} defaultValue={pengaturan.durasi_penutup} className="masukan" /></label>
                <label className="text-sm"><span className="label">Transisi</span>
                  <select name="transisi" defaultValue={pengaturan.transisi} className="masukan">
                    {TRANSISI_VIDEO.map((t) => <option key={t} value={t}>{NAMA_TRANSISI[t]}</option>)}
                  </select></label>
                <label className="text-sm"><span className="label">Gaya warna</span>
                  <select name="gaya_warna" defaultValue={pengaturan.gaya_warna} className="masukan">
                    {GAYA_WARNA_VIDEO.map((g) => <option key={g} value={g}>{NAMA_GAYA_WARNA[g]}</option>)}
                  </select></label>
                <label className="text-sm"><span className="label">Musik</span>
                  <select name="musik" defaultValue={musik} className="masukan">
                    <option value="pelan">Pelan</option><option value="sedang">Sedang</option><option value="mati">Mati</option>
                  </select></label>
                <label className="text-sm"><span className="label">Posisi tulisan</span>
                  <select name="teks_posisi" defaultValue={pengaturan.teks.posisi} className="masukan">
                    <option value="atas">Atas</option><option value="tengah">Tengah</option><option value="bawah">Bawah</option>
                  </select></label>
                <label className="text-sm"><span className="label">Ukuran tulisan</span>
                  <select name="teks_ukuran" defaultValue={pengaturan.teks.ukuran} className="masukan">
                    <option value="sedang">Sedang</option><option value="besar">Besar</option>
                  </select></label>
                <label className="text-sm"><span className="label">Warna tulisan klip</span>
                  <input name="teks_warna" type="color" defaultValue={pengaturan.teks.warna.toLowerCase()} className="masukan h-10 p-1" /></label>
              </div>

              <fieldset className="space-y-2">
                <legend className="label">Teks pembuka (3 detik pertama)</legend>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pembuka_aktif" defaultChecked={pengaturan.pembuka.aktif} />Tampilkan teks pembuka</label>
                <input name="pembuka_teks" maxLength={48} defaultValue={pengaturan.pembuka.teks} placeholder="Kosongkan agar Rara memakai data asli mobil" className="masukan" />
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="label">Layar penutup</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-sm"><span className="label">Latar</span>
                    <select name="penutup_latar" defaultValue={pengaturan.penutup.latar} className="masukan">
                      <option value="warna">Warna polos</option><option value="foto_buram">Foto mobil diburamkan</option>
                    </select></label>
                  <label className="text-sm"><span className="label">Warna latar</span>
                    <input name="penutup_warna_latar" type="color" defaultValue={pengaturan.penutup.warna_latar.toLowerCase()} className="masukan h-10 p-1" /></label>
                  <label className="text-sm"><span className="label">Warna tulisan</span>
                    <input name="penutup_warna_teks" type="color" defaultValue={pengaturan.penutup.warna_teks.toLowerCase()} className="masukan h-10 p-1" /></label>
                </div>
                <input name="penutup_judul" maxLength={70} defaultValue={pengaturan.penutup.judul} placeholder="Kalimat ajakan, mis. Unit siap pakai · Bisa kredit" className="masukan" />
                <div className="flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" name="tampil_telepon" defaultChecked={pengaturan.penutup.tampil_telepon} />Telepon</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="tampil_bot" defaultChecked={pengaturan.penutup.tampil_bot} />Bot Telegram</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="tampil_alamat" defaultChecked={pengaturan.penutup.tampil_alamat} />Alamat</label>
                </div>
              </fieldset>

              {klip.length > 0 && (
                <fieldset className="space-y-2">
                  <legend className="label">Klip (urutan, durasi, dan tulisan)</legend>
                  <ul className="space-y-2">
                    {klip.map((k, i) => (
                      <li key={k.media_id} className="grid grid-cols-[3.5rem_1fr] gap-2 rounded-k border border-garis p-2 text-sm sm:grid-cols-[3.5rem_1fr_6rem_auto]">
                        <label><span className="sr-only">Urutan {k.nama}</span>
                          <input name={`klip_${k.media_id}_urutan`} type="number" min={1} max={klip.length} defaultValue={i + 1} className="masukan px-2" /></label>
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{k.nama}</p>
                          <input name={`klip_${k.media_id}_teks`} maxLength={48} defaultValue={k.teks ?? ""} placeholder="Tulisan (kosong = otomatis)" className="masukan mt-1" />
                        </div>
                        <label className="text-xs"><span className="text-samar">Detik ({DURASI_KLIP.min}–{DURASI_KLIP.maks})</span>
                          <input name={`klip_${k.media_id}_durasi`} type="number" min={DURASI_KLIP.min} max={DURASI_KLIP.maks} step={0.5} defaultValue={k.durasi ?? ""} placeholder="Otomatis" className="masukan px-2" /></label>
                        <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" name={`klip_${k.media_id}_sembunyi`} defaultChecked={k.sembunyi} />Sembunyikan</label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              )}
              <TombolKirim className="tombol tombol-utama" disabled={sedangProses || terkunci} proses="Menyimpan...">Terapkan perubahan</TombolKirim>
              <Pesan hasil={hasilCepat} />
            </form>
          </details>
        </BagianKunci>

        <BagianKunci terkunci={gayaTerkunci} onKlik={klikKunci} label={labelKunci}>
          <form action={aksiGaya} className="flex flex-wrap items-center gap-2 border-t border-garis pt-3">
            <input type="hidden" name="car_id" value={carId} />
            <TombolKirim className="tombol" disabled={gayaTerkunci} proses="Menyimpan..."><BookmarkPlus size={15} aria-hidden="true" />Simpan sebagai gaya bawaan showroom</TombolKirim>
            <span className="text-xs text-samar">Gaya video ini dipakai otomatis saat Rara membuat video mobil berikutnya.</span>
            <div className="basis-full"><Pesan hasil={hasilGaya} /></div>
          </form>
        </BagianKunci>
      </div>
    </section>
  );
}
