import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { TombolBagikanKatalog } from "@/components/tombol-bagikan";
import { getDb, getSetelan } from "@/server/db";
import { asetMenunggu, statusTelegram } from "@/server/kueri";

type Langkah = { judul: string; isi: string; selesai: boolean; aksi: React.ReactNode; opsional?: boolean };

/**
 * Panduan pemilik baru di Dasbor. Urutan dibuat dari yang paling mudah: tambah mobil, setujui iklan, bagikan katalog.
 * Telegram ditaruh terakhir dan opsional karena caranya paling teknis. Kartu hilang setelah tiga langkah utama selesai.
 */
export function LangkahAwal({ sid, slug, namaShowroom, pemilik }: { sid: number; slug: string; namaShowroom: string; pemilik: boolean }) {
  const db = getDb();
  const tg = statusTelegram(sid, db);
  const telegramSiap = tg.tersambung && !!getSetelan(sid, "telegram_owner_chat_id", db);
  const adaMobil = !!db.prepare("SELECT 1 FROM cars WHERE showroom_id = ? LIMIT 1").get(sid);
  const adaVideo = !!db.prepare("SELECT 1 FROM ad_assets WHERE showroom_id = ? AND jenis = 'video_tegak' AND status = 'disetujui' LIMIT 1").get(sid);
  const adaPembeli = !!db.prepare("SELECT 1 FROM leads WHERE showroom_id = ? LIMIT 1").get(sid);
  const menunggu = asetMenunggu(sid, db)[0];
  if (adaMobil && adaVideo && adaPembeli) return null;

  const langkah: Langkah[] = [
    {
      judul: "Tambah mobil pertama", isi: "Isi data mobil dan unggah foto atau video dari HP. Rara langsung membuatkan video iklan.",
      selesai: adaMobil, aksi: <Link href="/mobil/baru" className="tombol tombol-utama">Tambah mobil</Link>,
    },
    {
      judul: "Periksa iklan dari Rara", isi: "Tonton videonya. Bila sudah cocok, tekan Setujui. Video yang disetujui dikirim Dimas ke pembeli.",
      selesai: adaVideo, aksi: <Link href={menunggu ? `/mobil/${menunggu.car_id}` : "/mobil"} className="tombol">{menunggu ? "Periksa iklan" : "Lihat mobil"}</Link>,
    },
    {
      judul: "Bagikan katalog ke pembeli", isi: "Kirim tautan katalog lewat WhatsApp, Status, atau grup jual beli. Dimas menjawab chat pembeli 24 jam.",
      selesai: adaPembeli,
      aksi: (
        <span className="flex flex-wrap gap-2">
          <TombolBagikanKatalog slug={slug} namaShowroom={namaShowroom} />
          <Link href={`/katalog/${slug}`} target="_blank" className="tombol"><ExternalLink size={14} aria-hidden="true" />Lihat</Link>
        </span>
      ),
    },
    {
      judul: "Sambungkan Telegram (boleh nanti)", opsional: true,
      isi: pemilik ? "Agar pembeli bisa chat lewat Telegram dan Anda mendapat pemberitahuan di HP. Panduannya ada di Pengaturan." : "Pemilik showroom bisa menyambungkan Telegram di Pengaturan.",
      selesai: telegramSiap, aksi: pemilik ? <Link href="/pengaturan#j-telegram" className="tombol">Lihat panduan</Link> : null,
    },
  ];
  const jumlahSelesai = langkah.filter((l) => l.selesai && !l.opsional).length;

  return (
    <section className="kartu overflow-hidden" aria-labelledby="judul-langkah">
      <div className="flex flex-wrap items-center gap-3 border-b border-garis px-5 py-4">
        <div className="flex-1">
          <h2 id="judul-langkah" className="text-base font-bold text-teks">Mulai berjualan dalam 3 langkah</h2>
          <p className="text-sm text-redup">{jumlahSelesai} dari 3 langkah selesai. Kartu ini hilang sendiri setelah semua selesai.</p>
        </div>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-netral" aria-hidden="true">
          <div className="h-full rounded-full bg-[linear-gradient(90deg,#B8914A,#E2C07A)]" style={{ width: `${(jumlahSelesai / 3) * 100}%` }} />
        </div>
      </div>
      <ol className="divide-y divide-garis">
        {langkah.map((l, i) => (
          <li key={l.judul} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${l.selesai ? "bg-[linear-gradient(145deg,#2A2C31,#121316)] text-emas-terang" : "bg-netral text-redup"}`} aria-hidden="true">
              {l.selesai ? "✓" : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-teks">{l.judul}{l.selesai && <span className="ml-2 text-xs font-semibold text-utama">Selesai</span>}</p>
              <p className="text-sm text-redup">{l.isi}</p>
            </div>
            {!l.selesai && l.aksi}
          </li>
        ))}
      </ol>
    </section>
  );
}
