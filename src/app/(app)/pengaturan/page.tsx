import { connection } from "next/server";
import { aksiKodePemilikBaru, aksiPutuskanTelegram, aksiTeruskanChat } from "@/app/aksi";
import { FormShowroom, FormTokenTelegram } from "@/components/form-pengaturan";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { JudulHalaman, Lencana, Titik } from "@/components/ui";
import { tautanBot } from "@/lib/telegram-aturan";
import { formatTanggalJam } from "@/lib/waktu";
import { getSetting } from "@/server/db";
import type { HasilPeriksa } from "@/server/periksa";
import { periksaDatabase, periksaFfmpeg } from "@/server/periksa";
import { statusTelegram, workerHidup } from "@/server/kueri";
import { svgQr } from "@/server/qr";
import { ambilShowroom } from "@/server/repo";

export const metadata = { title: "Pengaturan" };

const LANGKAH_BOT = [
  "Buka Telegram, cari @BotFather.",
  "Kirim /newbot.",
  "Isi nama bot, misalnya Jaya Mobil.",
  "Isi username yang berakhiran 'bot', misalnya JayaMobilDemoBot.",
  "Salin token yang diberikan, lalu tempel di kolom ini.",
];

export default async function HalamanPengaturan() {
  await connection();
  const showroom = ambilShowroom();
  const tg = statusTelegram();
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
  const teruskan = getSetting("telegram_teruskan_chat") !== "0";

  return (
    <>
      <Penyegar detik={6} />
      <JudulHalaman judul="Pengaturan" />
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <section className="kartu" aria-labelledby="j-profil">
            <h2 id="j-profil" className="judul-bagian border-b border-garis px-4 py-3">Profil showroom</h2>
            <FormShowroom s={showroom} />
          </section>
          <section className="kartu" aria-labelledby="j-status">
            <h2 id="j-status" className="judul-bagian border-b border-garis px-4 py-3">Status sistem {statusWorker && <span className="normal-case tracking-normal">· diperiksa {formatTanggalJam(statusWorker.waktu)}</span>}</h2>
            <ul className="divide-y divide-garis">
              {hasil.map((h) => (
                <li key={h.nama} className="px-4 py-2.5 text-sm">
                  <p className="flex items-center gap-2"><Titik warna={h.ok ? "hijau" : h.nama === "Telegram" ? "abu" : "aksen"} /><span className="w-28 font-semibold">{h.nama}</span><span className="flex-1 text-redup">{h.pesan}</span></p>
                  {!h.ok && h.perbaikan && <p className="ml-4 mt-1 text-xs text-redup">Cara memperbaiki: {h.perbaikan}</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="kartu" aria-labelledby="j-telegram">
          <h2 id="j-telegram" className="judul-bagian flex items-center gap-2 border-b border-garis px-4 py-3">
            Telegram {tg.tersambung ? <Lencana nada="utama">Tersambung</Lencana> : <Lencana>Belum tersambung</Lencana>}
          </h2>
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
            </div>
            <div className="rounded-k border border-garis p-3">
              <h3 className="text-sm font-bold">Akun pemilik</h3>
              {tg.pemilikTertaut ? (
                <>
                  <p className="mt-1 text-sm text-redup">Tertaut ke akun Telegram {tg.namaPemilik ?? "pemilik"}. Laporan Lia, pemberitahuan pembeli, dan jadwal kunjungan baru dikirim ke akun ini.</p>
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
        </section>
      </div>
    </>
  );
}
