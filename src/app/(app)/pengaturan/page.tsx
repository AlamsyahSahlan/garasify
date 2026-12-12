import Link from "next/link";
import { connection } from "next/server";
import { aksiHapusKaryawan, aksiKodePemilikBaru, aksiPutuskanTelegram, aksiStatusKaryawan, aksiTeruskanChat } from "@/app/aksi";
import { FormGantiSandi, FormResetSandiKaryawan, FormShowroom, FormTambahKaryawan, FormTokenTelegram } from "@/components/form-pengaturan";
import { Penyegar } from "@/components/penyegar";
import { TombolKirim } from "@/components/tombol-kirim";
import { JudulHalaman, Kosong, Lencana, Titik } from "@/components/ui";
import { tautanBot } from "@/lib/telegram-aturan";
import { formatTanggal } from "@/lib/waktu";
import { daftarAkunShowroom } from "@/server/auth";
import { getSetelan } from "@/server/db";
import { batasKaryawan } from "@/server/kuota";
import { statusTelegram, workerHidup } from "@/server/kueri";
import { svgQr } from "@/server/qr";
import { ambilShowroom } from "@/server/repo";
import { wajibMasuk } from "@/server/sesi";

export const metadata = { title: "Pengaturan" };

const LANGKAH_BOT: React.ReactNode[] = [
  <>Buka <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="font-semibold text-utama underline">BotFather di Telegram</a> (akun resmi Telegram untuk membuat bot), lalu tekan <b>Mulai</b>.</>,
  <>Ketik <b>/newbot</b> lalu kirim.</>,
  <>Ketik nama bot, misalnya <b>Jaya Mobil</b>.</>,
  <>Ketik nama pengguna bot yang diakhiri kata <b>bot</b>, misalnya <b>JayaMobilBot</b>.</>,
  <>BotFather membalas dengan kode panjang, contohnya <span className="font-mono">123456789:AAH...xyz</span>. Salin kode itu, tempel di kolom di atas, lalu tekan <b>Sambungkan</b>.</>,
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
  const hidup = workerHidup();
  // Status sederhana untuk pemilik. Pemeriksaan teknis lengkap ada di halaman /admin.
  const statusLayanan = [
    { nama: "Lima agen", ok: hidup, pesan: hidup ? "Bekerja normal. Chat pembeli dibalas dan video iklan dibuat." : "Sedang berhenti. Chat pembeli belum dibalas. Hubungi admin Garasify." },
    { nama: "Katalog web", ok: true, pesan: "Aktif. Pembeli bisa melihat mobil dan chat lewat katalog." },
    { nama: "Telegram", ok: tg.tersambung, pesan: tg.tersambung ? `Tersambung ke @${tg.username}.` : tg.pesan && tg.akhiranToken ? tg.pesan : "Belum disambungkan (boleh nanti). Lihat panduan di bagian Telegram." },
  ];
  const tautanPemilik = tg.username && tg.kodePemilik ? `https://t.me/${tg.username}?start=pemilik_${tg.kodePemilik}` : null;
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
            aksi={<span className="text-xs font-semibold text-redup">{batas.maks === 0 ? `Tidak termasuk Paket ${batas.namaPaket}` : `${batas.terpakai} dari ${batas.maks} akun · Paket ${batas.namaPaket}`}</span>}>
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
                      <FormResetSandiKaryawan userId={a.id} nama={a.nama} />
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

          <Bagian id="j-status" judul="Status layanan">
            <ul className="divide-y divide-garis">
              {statusLayanan.map((h) => (
                <li key={h.nama} className="flex items-start gap-2 px-4 py-2.5 text-sm">
                  <span className="mt-1.5"><Titik warna={h.ok ? "hijau" : h.nama === "Telegram" ? "abu" : "aksen"} /></span>
                  <span className="w-24 shrink-0 font-semibold">{h.nama}</span>
                  <span className="flex-1 text-redup">{h.pesan}</span>
                </li>
              ))}
            </ul>
          </Bagian>
        </div>

        <Bagian id="j-telegram" judul={<>Telegram {tg.tersambung ? <Lencana nada="utama">Tersambung</Lencana> : <Lencana>Boleh nanti</Lencana>}</>}>
          <div className="space-y-5 p-4">
            {!tg.tersambung && (
              <p className="rounded-k border border-garis bg-latar px-3 py-2 text-sm text-redup">
                Telegram <b>tidak wajib</b>. Tanpa Telegram, pembeli tetap bisa chat lewat katalog web dan Dimas tetap membalas. Telegram berguna agar pembeli bisa chat dari aplikasi Telegram dan Anda mendapat pemberitahuan di HP.
              </p>
            )}
            {tg.tersambung && (
              <div className="flex flex-wrap items-start gap-4">
                {qr && <div className="size-32 shrink-0 rounded-k border border-garis bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} aria-label={`Kode QR untuk @${tg.username}`} role="img" />}
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="font-bold">{tg.nama}</p>
                  <a href={tautanBot(tg.username!)} target="_blank" rel="noreferrer" className="font-semibold text-utama underline">t.me/{tg.username}</a>
                  <p className="text-xs text-redup">Kode bot berakhiran ...{tg.akhiranToken}. Demi keamanan, kode tidak ditampilkan utuh.</p>
                  <form action={aksiPutuskanTelegram} className="pt-2"><TombolKirim className="tombol">Putuskan Telegram</TombolKirim></form>
                </div>
              </div>
            )}
            <FormTokenTelegram akhiran={tg.akhiranToken} />
            <div>
              <h3 className="mb-1.5 text-sm font-bold">Cara membuat bot Telegram (sekitar 3 menit)</h3>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-redup">{LANGKAH_BOT.map((l, i) => <li key={i}>{l}</li>)}</ol>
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
                <p className="mt-1 text-sm text-redup">Belum tertaut. Tautkan agar laporan harian dan pemberitahuan pembeli masuk ke Telegram Anda.</p>
              )}
              {tautanPemilik ? (
                <div className="mt-3 space-y-1.5">
                  <a href={tautanPemilik} target="_blank" rel="noreferrer" className="tombol tombol-utama">{tg.pemilikTertaut ? "Tautkan ke akun Telegram lain" : "Tautkan Telegram saya (sekali ketuk)"}</a>
                  <p className="text-xs text-samar">Buka dari HP yang ada Telegram-nya, lalu tekan <b>Mulai</b>. Cara lain: kirim <code className="rounded-k bg-netral px-1 font-mono">/pemilik {tg.kodePemilik}</code> ke bot.</p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-redup">Sambungkan bot dulu, lalu tombol penautan muncul di sini.</p>
              )}
              {tautanPemilik && <form action={aksiKodePemilikBaru} className="mt-2"><TombolKirim className="text-xs font-semibold text-utama hover:underline">Buat kode baru</TombolKirim></form>}
            </div>
          </div>
        </Bagian>
      </div>
    </>
  );
}
