import {
  BarChart3,
  Building2,
  CalendarDays,
  CarFront,
  CheckCheck,
  ChevronLeft,
  LayoutDashboard,
  Lock,
  MessageSquare,
  MessagesSquare,
  MoreVertical,
  Paperclip,
  Plus,
  Search,
  Send,
  Settings,
  Users,
} from "lucide-react";
import { IkonMerek, Logo } from "@/components/logo";

const MENU_MINI = [
  { label: "Kantor Virtual", Ikon: Building2 },
  { label: "Dasbor", Ikon: LayoutDashboard, aktif: true },
  { label: "Pembeli", Ikon: MessagesSquare, jumlah: 2 },
  { label: "Mobil", Ikon: CarFront },
  { label: "Jadwal", Ikon: CalendarDays },
  { label: "Laporan", Ikon: BarChart3 },
  { label: "Pengaturan", Ikon: Settings },
];

const RINGKASAN_MINI = [
  { label: "Mobil aktif", nilai: "18", ket: "3 sedang dipesan", Ikon: CarFront },
  { label: "Chat masuk", nilai: "64", ket: "7 hari terakhir", Ikon: MessageSquare },
  { label: "Calon pembeli", nilai: "21", ket: "4 baru hari ini", Ikon: Users },
  { label: "Kunjungan", nilai: "5", ket: "2 hari ini", Ikon: CalendarDays },
];

const AKTIVITAS_MINI = [
  { huruf: "R", warna: "bg-[#F3EFFC] text-[#5B3EB8]", teks: "Video iklan Xpander 2022 siap", waktu: "2 mnt" },
  { huruf: "D", warna: "bg-utama-muda text-utama", teks: "Membalas chat Budi soal Avanza", waktu: "5 mnt" },
  { huruf: "S", warna: "bg-[#E8F6F4] text-[#0E6E64]", teks: "Kunjungan Rina besok 10.00", waktu: "12 mnt" },
  { huruf: "F", warna: "bg-emas-muda text-[#995C16]", teks: "Simulasi cicilan 4 tahun terkirim", waktu: "20 mnt" },
  { huruf: "L", warna: "bg-[#FBF0F4] text-[#9E2B57]", teks: "Laporan harian siap dibaca", waktu: "1 jam" },
  { huruf: "D", warna: "bg-utama-muda text-utama", teks: "Mengirim video HR-V ke Andi", waktu: "1 jam" },
  { huruf: "S", warna: "bg-[#E8F6F4] text-[#0E6E64]", teks: "Pengingat H-1 terkirim ke Rina", waktu: "2 jam", layarBesar: true },
  { huruf: "R", warna: "bg-[#F3EFFC] text-[#5B3EB8]", teks: "Teks iklan OLX Brio 2020 siap", waktu: "3 jam", layarBesar: true },
];

const HARI_MINI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const CHAT_MINI = [7, 9, 8, 11, 10, 13, 14];
const PEMBELI_MINI = [2, 3, 3, 4, 3, 5, 5];

const GRAFIK_W = 300;
const GRAFIK_H = 100;
const GRAFIK_MAKS = 16;

function titikGrafik(data: number[]) {
  return data.map((v, i) => ({ x: (i / (data.length - 1)) * GRAFIK_W, y: GRAFIK_H - (v / GRAFIK_MAKS) * GRAFIK_H }));
}

function jalur(titik: { x: number; y: number }[]) {
  return titik.reduce((d, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const s = titik[i - 1]!;
    const mx = (s.x + p.x) / 2;
    return `${d} C ${mx} ${s.y}, ${mx} ${p.y}, ${p.x} ${p.y}`;
  }, "");
}

const TITIK_CHAT = titikGrafik(CHAT_MINI);
const GARIS_CHAT = jalur(TITIK_CHAT);
const AREA_CHAT = `${GARIS_CHAT} L ${GRAFIK_W} ${GRAFIK_H} L 0 ${GRAFIK_H} Z`;
const GARIS_PEMBELI = jalur(titikGrafik(PEMBELI_MINI));
const UJUNG_CHAT = TITIK_CHAT[TITIK_CHAT.length - 1]!;

function LayarDasbor() {
  return (
    <div className="flex h-full flex-col bg-latar text-teks">
      <div className="flex h-7 shrink-0 items-center gap-3 border-b border-garis bg-panel px-3">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2 rounded-full bg-[#D8D3C8]" />
          ))}
        </div>
        <div className="mx-auto flex w-[46%] items-center justify-center gap-1.5 rounded-md bg-latar py-[3px] text-[9.5px] text-samar">
          <Lock size={8} />
          garasify.id/dasbor
        </div>
        <span className="w-[34px]" />
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[136px] shrink-0 flex-col gap-3 bg-[linear-gradient(180deg,#1F2125_0%,#111215_100%)] px-2.5 py-3">
          <div className="px-1">
            <Logo ukuran={18} gelap />
          </div>
          <ul className="space-y-0.5">
            {MENU_MINI.map(({ label, Ikon, aktif, jumlah }) => (
              <li
                key={label}
                className={`flex items-center gap-2 rounded-md px-2 py-[5px] text-[10px] ${
                  aktif ? "bg-white/[0.08] font-semibold text-emas-terang shadow-[inset_2px_0_0_#C9A35A]" : "text-white/55"
                }`}
              >
                <Ikon size={11} className={aktif ? "text-emas-terang" : "text-white/35"} />
                <span className="flex-1">{label}</span>
                {jumlah && (
                  <span className="rounded-full bg-aksen px-1 text-[8px] font-bold leading-[13px] text-white">{jumlah}</span>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-auto rounded-lg border border-white/10 bg-white/[0.04] p-2">
            <p className="truncate text-[9.5px] font-bold text-white">Sinar Jaya Mobil</p>
            <p className="text-[8.5px] text-emas-terang/80">Paket Pro · 5 agen aktif</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[12.5px] font-bold tracking-tight">Selamat pagi, Anwar</p>
              <p className="text-[9px] text-samar">Sinar Jaya Mobil · Ringkasan hari ini</p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="flex w-[110px] items-center gap-1.5 rounded-md border border-garis bg-panel px-2 py-[3px] text-[9px] text-samar">
                <Search size={9} />
                Cari...
              </span>
              <span className="flex items-center gap-1 rounded-md bg-[#16171A] px-2 py-[4px] text-[9px] font-semibold text-white">
                <Plus size={9} />
                Tambah mobil
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {RINGKASAN_MINI.map(({ label, nilai, ket, Ikon }) => (
              <div key={label} className="rounded-lg border border-garis bg-panel p-2 shadow-[0_1px_2px_rgba(20,32,27,0.04)]">
                <div className="flex items-center justify-between">
                  <span className="text-[8.5px] font-medium text-redup">{label}</span>
                  <Ikon size={10} className="text-samar" />
                </div>
                <p className="mt-0.5 text-[16px] font-extrabold leading-tight tracking-tight">{nilai}</p>
                <p className="text-[8px] text-samar">{ket}</p>
              </div>
            ))}
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-[1.45fr_1fr] gap-2">
            <div className="flex min-h-0 flex-col rounded-lg border border-garis bg-panel p-2.5 shadow-[0_1px_2px_rgba(20,32,27,0.04)]">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold">Grafik Tren 7 Hari</p>
                <span className="rounded border border-garis px-1.5 py-px text-[8px] text-samar">7 hari</span>
              </div>
              <div className="mt-1.5 flex gap-4">
                <div>
                  <p className="flex items-center gap-1 text-[8px] text-samar"><span className="size-1.5 rounded-full bg-utama" />Chat masuk</p>
                  <p className="text-[13px] font-extrabold leading-tight">72</p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-[8px] text-samar"><span className="size-1.5 rounded-full bg-[#6E7076]" />Calon pembeli</p>
                  <p className="text-[13px] font-extrabold leading-tight">25</p>
                </div>
              </div>
              <div className="relative mt-2.5 min-h-0 flex-1">
                <svg viewBox={`0 0 ${GRAFIK_W} ${GRAFIK_H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                  <defs>
                    <linearGradient id="mini-area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C9A35A" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#C9A35A" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[0.25, 0.5, 0.75].map((r) => (
                    <line key={r} x1="0" x2={GRAFIK_W} y1={GRAFIK_H * r} y2={GRAFIK_H * r} stroke="#E4E0D7" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                  ))}
                  <line x1="0" x2={GRAFIK_W} y1={GRAFIK_H} y2={GRAFIK_H} stroke="#E4E0D7" vectorEffect="non-scaling-stroke" />
                  <path d={AREA_CHAT} fill="url(#mini-area)" />
                  <path d={GARIS_PEMBELI} fill="none" stroke="#6E7076" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  <path d={GARIS_CHAT} fill="none" stroke="#A9843F" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </svg>
                <span
                  className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-utama bg-panel"
                  style={{ left: "100%", top: `${(UJUNG_CHAT.y / GRAFIK_H) * 100}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[8px] text-samar">
                {HARI_MINI.map((h) => (
                  <span key={h}>{h}</span>
                ))}
              </div>
            </div>

            <div className="flex min-h-0 flex-col rounded-lg border border-garis bg-panel p-2.5 shadow-[0_1px_2px_rgba(20,32,27,0.04)]">
              <p className="text-[10px] font-bold">Aktivitas Agen</p>
              <ul className="mt-1.5 flex-1 divide-y divide-garis overflow-hidden">
                {AKTIVITAS_MINI.map(({ huruf, warna, teks, waktu, layarBesar }) => (
                  <li key={teks} className={`${layarBesar ? "hidden xl:flex" : "flex"} items-center gap-1.5 py-[5px]`}>
                    <span className={`inline-flex size-[18px] shrink-0 items-center justify-center rounded-full text-[8.5px] font-bold ${warna}`}>{huruf}</span>
                    <span className="min-w-0 flex-1 truncate text-[9px] text-redup">{teks}</span>
                    <span className="shrink-0 text-[8px] text-samar">{waktu}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Komputer() {
  return (
    <div>
      <div className="relative rounded-[18px] border border-[#3A3C42] bg-[linear-gradient(180deg,#2C2E33_0%,#151619_100%)] px-[9px] pt-[9px] shadow-[0_30px_60px_-28px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]">
        <span className="absolute left-1/2 top-[3px] size-[4px] -translate-x-1/2 rounded-full bg-[#4A4C52]" />
        <div className="aspect-video overflow-hidden rounded-[8px] border border-black/60 bg-panel">
          <LayarDasbor />
        </div>
        <div className="flex h-[28px] items-center justify-center">
          <span className="text-[8px] font-bold tracking-[0.42em] text-emas-terang/55">GARASIFY</span>
        </div>
      </div>
      {/* Penyangga monitor: leher dan alas. */}
      <div className="mx-auto h-[64px] w-[15%] bg-[linear-gradient(90deg,#141518_0%,#3A3C42_42%,#2C2E33_62%,#121316_100%)] [clip-path:polygon(16%_0,84%_0,100%_100%,0_100%)]" />
      <div className="mx-auto h-[11px] w-[36%] rounded-full border border-[#3A3C42] bg-[linear-gradient(180deg,#4A4C52_0%,#26282C_55%,#141518_100%)] shadow-[0_18px_30px_-10px_rgba(0,0,0,0.9)]" />
    </div>
  );
}

function Ponsel() {
  return (
    <div className="w-[260px] rounded-[44px] border border-[#4A4C52] bg-[linear-gradient(160deg,#3A3C42_0%,#141518_100%)] p-[7px] shadow-[0_50px_80px_-30px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)]">
      <div className="flex h-[530px] flex-col overflow-hidden rounded-[37px] border border-black/60 bg-[#EFEBE3]">
        <div className="flex items-center justify-between bg-panel px-6 pb-1 pt-3 text-[10.5px] font-semibold text-teks">
          <span>09.41</span>
          <span className="flex items-center gap-1.5">
            <span className="flex items-end gap-[2px]">
              {[4, 6, 8, 10].map((t) => (
                <span key={t} className="w-[3px] rounded-[1px] bg-teks" style={{ height: t }} />
              ))}
            </span>
            <span className="relative h-[10px] w-[20px] rounded-[3px] border border-teks/50 p-[1.5px]">
              <span className="block h-full w-[75%] rounded-[1.5px] bg-teks" />
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2.5 border-b border-garis bg-panel px-3 pb-2.5 pt-1.5">
          <ChevronLeft size={18} className="text-utama" />
          <IkonMerek ukuran={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold text-teks">Sinar Jaya Mobil</p>
            <p className="text-[10px] font-medium text-utama">bot · online</p>
          </div>
          <MoreVertical size={16} className="text-samar" />
        </div>

        <div className="flex flex-1 flex-col gap-2.5 px-3 py-3">
          <span className="mx-auto rounded-full bg-panel/85 px-2.5 py-0.5 text-[9.5px] font-semibold text-samar">Hari ini</span>

          <div className="max-w-[78%] self-end rounded-2xl rounded-br-md bg-[#F1E4C3] px-3 py-2">
            <p className="text-[12px] leading-snug text-teks">Avanza 2019 masih ada?</p>
            <p className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-utama-tua/80">
              09.40
              <CheckCheck size={11} />
            </p>
          </div>

          <div className="max-w-[90%] self-start rounded-2xl rounded-bl-md border border-garis bg-panel px-3 py-2 shadow-[0_1px_1px_rgba(20,32,27,0.04)]">
            <p className="text-[10px] font-bold text-utama">Dimas · Layanan Pembeli</p>
            <p className="mt-0.5 text-[12px] leading-snug text-teks">Masih tersedia, Bapak/Ibu. Berikut detail unitnya:</p>
            <div className="mt-2 rounded-xl border border-garis bg-latar p-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-utama-muda text-utama">
                  <CarFront size={15} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-teks">Toyota Avanza 2019</p>
                  <p className="text-[9.5px] text-samar">Manual · 68.000 km</p>
                </div>
              </div>
              <p className="mt-1.5 text-[13.5px] font-extrabold tracking-tight text-utama">Rp 158.000.000</p>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-teks">Mau lihat langsung ke showroom?</p>
            <p className="mt-0.5 text-right text-[9px] text-samar">09.41</p>
          </div>

          <div className="grid w-[90%] gap-1.5">
            {["Jadwalkan kunjungan", "Hitung cicilan"].map((t) => (
              <span key={t} className="rounded-xl border border-utama-garis bg-panel py-1.5 text-center text-[11px] font-semibold text-utama shadow-[0_1px_1px_rgba(20,32,27,0.04)]">
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-garis bg-panel px-3 py-2.5">
          <Paperclip size={15} className="text-samar" />
          <span className="flex-1 rounded-full bg-latar px-3 py-1.5 text-[11px] text-samar">Tulis pesan...</span>
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-utama text-white">
            <Send size={13} />
          </span>
        </div>
        <div className="bg-panel pb-2 pt-1">
          <div className="mx-auto h-1 w-24 rounded-full bg-garis-kuat" />
        </div>
      </div>
    </div>
  );
}

/**
 * Ilustrasi beranda: monitor komputer berisi Dasbor Garasify dan ponsel (lebih kecil, berdiri di depan sisi kanan monitor)
 * berisi balasan otomatis Dimas di Telegram. Di layar kecil hanya ponsel yang tampil.
 */
export function PratinjauBeranda() {
  return (
    <div
      role="img"
      aria-label="Pratinjau Dasbor Garasify di komputer dan balasan otomatis Dimas di Telegram pada ponsel"
      className="relative mx-auto max-w-[1080px] select-none"
    >
      <div className="hidden lg:block lg:w-[82%]">
        <Komputer />
      </div>
      <div aria-hidden="true" className="absolute inset-x-[6%] -bottom-4 hidden h-8 rounded-full bg-black/45 blur-2xl lg:block" />
      <div className="mx-auto w-fit lg:absolute lg:-bottom-3 lg:right-0 lg:origin-bottom-right lg:scale-[0.7] xl:scale-[0.78]">
        <Ponsel />
      </div>
    </div>
  );
}
