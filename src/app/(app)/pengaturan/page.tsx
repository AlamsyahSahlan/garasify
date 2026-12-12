import Link from "next/link";
import { connection } from "next/server";
import { aksiHapusKaryawan, aksiKodePemilikBaru, aksiPutuskanTelegram, aksiStatusKaryawan, aksiTeruskanChat } from "@/app/aksi";
import { FormGantiSandi, FormShowroom, FormTambahKaryawan, FormTokenTelegram } from "@/components/form-pengaturan";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { JudulHalaman, Kosong, Lencana, Titik } from "@/components/ui";
import { tautanBot } from "@/lib/telegram-aturan";
import { formatTanggal, formatTanggalJam } from "@/lib/waktu";
import { daftarAkunShowroom } from "@/server/auth";
import { getSetelan, getSetting } from "@/server/db";
import type { HasilPeriksa } from "@/server/periksa";
import { periksaDatabase, periksaFfmpeg } from "@/server/periksa";
import { batasKaryawan } from "@/server/kuota";
import { statusTelegram, workerHidup } from "@/server/kueri";
import { svgQr } from "@/server/qr";
import { ambilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Pengaturan" };

const LANGKAH_BOT = [
  "Buka Telegram, cari @BotFather.",
  "Kirim /newbot.",
  "Isi nama bot, misalnya Jaya Mobil.",
  "Isi username yang berakhiran 'bot', misalnya JayaMobilDemoBot.",
  "Salin token yang diberikan, lalu tempel di kolom ini.",
];

function Bagian({ id, judul, aksi, children }: { id: string; judul: React.ReactNode; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="kartu" aria-labelledby={id}>
      <div className="flex flex-wrap items-center gap-2 border-b border-garis px-4 py-3">
        <h2 id={id} className="judul-bagian flex flex-1 items-center gap-2">{judul}</h2>
        {aksi}
      </div>
      {children}
    </section>
  );
}

export default async function HalamanPengaturan() {
  await connection();
  const pengguna = await wajibMasuk();
  const sid = pengguna.showroom_id;
  const showroom = ambilShowroom(sid);
  const zona = showroom.zona_waktu;
  const pemilik = pengguna.peran === "pemilik";

  if (!pemilik) {
    return (
      <>
        <JudulHalaman judul="Pengaturan" keterangan={`Masuk sebagai ${pengguna.nama} (karyawan ${showroom.nama}).`} />
        <div className="grid gap-5 xl:grid-cols-2">
          <Bagian id="j-sandi" judul="Ganti kata sandi"><FormGantiSandi /></Bagian>
          <section className="kartu p-4 text-sm text-redup">
            <p className="font-semibold text-teks">Pengaturan showroom hanya untuk pemilik</p>
            <p className="mt-1">Profil showroom, Telegram, akun karyawan, dan langganan diatur oleh pemilik showroom. Hubungi pemilik bila ada yang perlu diubah.</p>
          </section>
        </div>
      </>
    );
  }

  const tg = statusTelegram(sid);
  const simpanan = getSetting("status_sistem");
  const statusWorker = simpanan ? (JSON.parse(simpanan) as { waktu: string; hasil: HasilPeriksa[] }) : null;
  const copilot = statusWorker?.hasil.find((h) => h.nama === "Copilot");
  const hidup = workerHidup();
  const tgCek: HasilPeriksa = tg.tersambung
    ? { nama: "Telegram", ok: true, pesan: `Tersambung sebagai @${tg.username}${tg.pesan && !hidup ? " (menunggu pekerja latar)" : ""}.` }
    : { nama: "Telegram", ok: false, pesan: tg.pesan && tg.akhiranToken ? tg.pesan : "Belum tersambung. Demo tetap berjalan melalui katalog.", perbaikan: "Ikuti langkah membuat bot di bawah, lalu tempel tokennya." };
  const hasil: HasilPeriksa[] = [
    periksaDatabase(),
    await periksaFfmpeg(),
    copilot ?? { nama: "Copilot", ok: false, pesan: "Belum diperiksa. Pemeriksaan dilakukan saat pekerja latar dimulai.", perbaikan: "Jalankan npm run demo." },
    tgCek,
    { nama: "Pekerja latar", ok: hidup, pesan: hidup ? "Berjalan (antrean, Telegram, penjadwal)." : "Tidak berjalan.", perbaikan: "Jalankan npm run demo agar web dan pekerja latar berjalan bersamaan." },
  ];
  const qr = tg.username ? await svgQr(tautanBot(tg.username)) : null;
  const teruskan = getSetelan(sid, "telegram_teruskan_chat") !== "0";
  const akun = daftarAkunShowroom(sid);
  const karyawan = akun.filter((a) => a.peran === "karyawan");
  const batas = batasKaryawan(sid);

  return (
    <>
      <Penyegar detik={6} />
      <JudulHalaman judul="Pengaturan" keterangan={`${showroom.nama} · masuk sebagai ${pengguna.nama} (pemilik)`} />
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <Bagian id="j-profil" judul="Profil showroom"><FormShowroom s={showroom} /></Bagian>

          <Bagian id="j-karyawan" judul="Akun karyawan"
            aksi={<span className="text-xs font-semibold text-redup">{batas.terpakai} dari {batas.maks} akun · Paket {batas.namaPaket}</span>}>
            <div className="space-y-4 p-4">
              <p className="text-sm text-redup">Karyawan bisa membuka Kantor Virtual, Dasbor, Mobil, Pembeli, Jadwal, dan Laporan dengan akunnya sendiri. Pengaturan showroom, Telegram, akun karyawan, dan langganan tetap hanya untuk pemilik.</p>
              {batas.maks === 0 ? (
                <p className="rounded-k border border-emas-garis bg-emas-muda px-3 py-2 text-sm text-[#7A4B0F]">
                  Paket Gratis belum termasuk akun karyawan. <Link href="/langganan" className="font-semibold underline">Naikkan ke Starter (2 akun) atau Pro (10 akun)</Link>.
                </p>
              ) : <FormTambahKaryawan penuh={batas.terpakai >= batas.maks} />}
              {karyawan.length === 0 ? <Kosong>Belum ada akun karyawan.</Kosong> : (
                <ul className="divide-y divide-garis rounded-k border border-garis">
                  {karyawan.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{a.nama}</p>
                        <p className="truncate text-xs text-redup">{a.email}{a.dibuat_pada ? ` · dibuat ${formatTanggal(a.dibuat_pada, { pendek: true, zona })}` : ""}</p>
                      </div>
                      <Lencana nada={a.status === "aktif" ? "utama" : "netral"}>{a.status === "aktif" ? "Aktif" : "Nonaktif"}</Lencana>
                      <form action={aksiStatusKaryawan}>
                        <input type="hidden" name="user_id" value={a.id} />
                        <input type="hidden" name="status" value={a.status === "aktif" ? "nonaktif" : "aktif"} />
                        <TombolKirim className="tombol py-1 text-xs">{a.status === "aktif" ? "Nonaktifkan" : "Aktifkan"}</TombolKirim>
                      </form>
                      <form action={aksiHapusKaryawan}>
                        <input type="hidden" name="user_id" value={a.id} />
                        <TombolKirim className="tombol py-1 text-xs text-aksen">Hapus</TombolKirim>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Bagian>

          <Bagian id="j-sandi" judul="Ganti kata sandi"><FormGantiSandi /></Bagian>

          <Bagian id="j-status" judul={<>Status sistem {statusWorker && <span className="normal-case tracking-normal">· diperiksa {formatTanggalJam(statusWorker.waktu, zona)}</span>}</>}>
            <ul className="divide-y divide-garis">
              {hasil.map((h) => (
                <li key={h.nama} className="px-4 py-2.5 text-sm">
                  <p className="flex items-center gap-2"><Titik warna={h.ok ? "hijau" : h.nama === "Telegram" ? "abu" : "aksen"} /><span className="w-28 font-semibold">{h.nama}</span><span className="flex-1 text-redup">{h.pesan}</span></p>
                  {!h.ok && h.perbaikan && <p className="ml-4 mt-1 text-xs text-redup">Cara memperbaiki: {h.perbaikan}</p>}
                </li>
              ))}
            </ul>
          </Bagian>
        </div>

        <Bagian id="j-telegram" judul={<>Telegram {tg.tersambung ? <Lencana nada="utama">Tersambung</Lencana> : <Lencana>Belum tersambung</Lencana>}</>}>
          <div className="space-y-5 p-4">
            {tg.tersambung && (
              <div className="flex flex-wrap items-start gap-4">
                {qr && <div className="size-32 shrink-0 rounded-k border border-garis bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} aria-label={`Kode QR untuk @${tg.username}`} role="img" />}
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="font-bold">{tg.nama}</p>
                  <a href={tautanBot(tg.username!)} target="_blank" rel="noreferrer" className="font-semibold text-utama underline">t.me/{tg.username}</a>
                  <p className="text-xs text-redup">Token berakhiran ...{tg.akhiranToken}. Token tidak pernah ditampilkan utuh.</p>
                  <form action={aksiPutuskanTelegram} className="pt-2"><TombolKirim className="tombol">Putuskan Telegram</TombolKirim></form>
                </div>
              </div>
            )}
            <FormTokenTelegram akhiran={tg.akhiranToken} />
            <div>
              <h3 className="mb-1.5 text-sm font-bold">Cara membuat bot</h3>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-redup">{LANGKAH_BOT.map((l) => <li key={l}>{l}</li>)}</ol>
              <p className="mt-2 text-xs text-samar">Setiap showroom memakai bot sendiri. Bot yang sudah dipakai showroom lain tidak bisa disambungkan.</p>
            </div>
            <div className="rounded-k border border-garis p-3">
              <h3 className="text-sm font-bold">Akun Telegram pemilik</h3>
              {tg.pemilikTertaut ? (
                <>
                  <p className="mt-1 text-sm text-redup">Tertaut ke akun Telegram {tg.namaPemilik ?? "pemilik"}. Laporan Lia, pemberitahuan pembeli, jadwal kunjungan baru, dan kode reset kata sandi dikirim ke akun ini.</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <Titik warna={teruskan ? "hijau" : "abu"} />
                    <span className="flex-1">{teruskan ? "Setiap chat pembeli diteruskan ke Telegram Anda, lengkap dengan tombol Balas pembeli ini." : "Chat pembeli tidak diteruskan. Hanya pertanyaan yang perlu dijawab pemilik yang dikirim."}</span>
                    <form action={aksiTeruskanChat}><TombolKirim className="tombol py-1 text-xs">{teruskan ? "Matikan penerusan chat" : "Teruskan semua chat"}</TombolKirim></form>
                  </div>
                </>
              ) : (
                <p className="mt-1 text-sm text-redup">Belum tertaut.</p>
              )}
              <p className="mt-2 text-sm">Kirim <code className="rounded-k bg-netral px-1.5 py-0.5 font-mono font-bold">/pemilik {tg.kodePemilik}</code> ke bot dari akun Telegram Anda.</p>
              <form action={aksiKodePemilikBaru} className="mt-2"><TombolKirim className="text-xs font-semibold text-utama hover:underline">Buat kode baru</TombolKirim></form>
            </div>
            <p className="text-xs text-samar">Telegram dipakai untuk uji coba. Untuk produksi, sebaiknya tambahkan WhatsApp Business resmi.</p>
          </div>
        </Bagian>
      </div>
    </>
  );
}
