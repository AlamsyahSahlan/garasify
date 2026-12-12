"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarDays,
  CarFront,
  ExternalLink,
  LayoutDashboard,
  MessagesSquare,
  Plus,
  Search,
  Settings,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { AGEN, LABEL_STATUS_LEAD, LABEL_STATUS_MOBIL } from "@/lib/agen";
import { formatRupiah } from "@/lib/format";
import type { HasilCariCepat } from "@/server/kueri";

type ItemPerintah = {
  id: string;
  kelompok: string;
  judul: string;
  keterangan: string;
  href: string;
  tabBaru?: boolean;
  lencana?: string;
  aksen?: boolean;
  ikon: "cari" | "mobil" | "pembeli" | "agen" | "tambah" | "katalog" | "kantor" | "dasbor" | "jadwal" | "laporan" | "atur";
};

function IkonItem({ jenis }: { jenis: ItemPerintah["ikon"] }) {
  const cls = "size-4 shrink-0";
  switch (jenis) {
    case "tambah": return <Plus className={`${cls} text-utama`} aria-hidden="true" />;
    case "kantor": return <Building2 className={`${cls} text-utama`} aria-hidden="true" />;
    case "dasbor": return <LayoutDashboard className={`${cls} text-redup`} aria-hidden="true" />;
    case "mobil": return <CarFront className={`${cls} text-utama`} aria-hidden="true" />;
    case "pembeli": return <MessagesSquare className={`${cls} text-emas`} aria-hidden="true" />;
    case "jadwal": return <CalendarDays className={`${cls} text-redup`} aria-hidden="true" />;
    case "laporan": return <BarChart3 className={`${cls} text-redup`} aria-hidden="true" />;
    case "atur": return <Settings className={`${cls} text-redup`} aria-hidden="true" />;
    case "katalog": return <ExternalLink className={`${cls} text-utama`} aria-hidden="true" />;
    case "agen": return <Sparkles className={`${cls} text-utama`} aria-hidden="true" />;
    default: return <UserRound className={`${cls} text-redup`} aria-hidden="true" />;
  }
}

/** Bilah Perintah & Pencarian Cepat (Ctrl+K) untuk melompat ke mobil, pembeli, ruangan agen 3D, atau aksi cepat. */
export function BilahPerintah({ slugShowroom }: { slugShowroom: string }) {
  const router = useRouter();
  const [terbuka, setTerbuka] = useState(false);
  const [kueri, setKueri] = useState("");
  const [hasil, setHasil] = useState<HasilCariCepat>({ mobil: [], pembeli: [] });
  const [memuat, setMemuat] = useState(false);
  const [aktifIdx, setAktifIdx] = useState(0);
  const masukanRef = useRef<HTMLInputElement>(null);

  const bukaTutup = (nilai: boolean) => {
    setTerbuka(nilai);
    if (nilai) setAktifIdx(0);
  };

  useEffect(() => {
    const tangani = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setTerbuka((v) => {
          const berikut = !v;
          if (berikut) setAktifIdx(0);
          return berikut;
        });
      } else if (e.key === "Escape") {
        setTerbuka(false);
      }
    };
    window.addEventListener("keydown", tangani);
    return () => window.removeEventListener("keydown", tangani);
  }, []);

  useEffect(() => {
    if (!terbuka) return;
    const fokus = window.setTimeout(() => masukanRef.current?.focus(), 20);
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setMemuat(true);
      try {
        const res = await fetch(`/api/cari?q=${encodeURIComponent(kueri)}`, { signal: ctrl.signal });
        if (res.ok) setHasil((await res.json()) as HasilCariCepat);
      } catch {
        /* abaikan bila dibatalkan */
      } finally {
        if (!ctrl.signal.aborted) setMemuat(false);
      }
    }, kueri ? 140 : 0);
    return () => {
      window.clearTimeout(fokus);
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [terbuka, kueri]);

  const daftar = useMemo(() => {
    const q = kueri.trim().toLowerCase();
    const aksiTetap: ItemPerintah[] = [
      { id: "aksi-tambah-mobil", kelompok: "Aksi cepat", judul: "Tambah unit mobil baru", keterangan: "Isi data mobil dan unggah foto atau video untuk dirakit Rara", href: "/mobil/baru", ikon: "tambah" },
      { id: "aksi-kantor", kelompok: "Aksi cepat", judul: "Masuk Kantor Virtual 3D", keterangan: "Temui lima agen di ruangannya masing-masing", href: "/kantor", ikon: "kantor" },
      { id: "aksi-katalog", kelompok: "Aksi cepat", judul: "Buka katalog publik showroom", keterangan: "Lihat tampilan showroom yang dibagikan ke pembeli", href: `/katalog/${slugShowroom}`, tabBaru: true, ikon: "katalog" },
      { id: "nav-dasbor", kelompok: "Halaman", judul: "Dasbor", keterangan: "Ringkasan stok, tren chat, dan hal yang perlu tindakan", href: "/dasbor", ikon: "dasbor" },
      { id: "nav-jadwal", kelompok: "Halaman", judul: "Jadwal kunjungan", keterangan: "Lihat dan tandai kedatangan calon pembeli", href: "/jadwal", ikon: "jadwal" },
      { id: "nav-laporan", kelompok: "Halaman", judul: "Laporan harian Lia", keterangan: "Lihat angka harian dan minta saran terbaru", href: "/laporan", ikon: "laporan" },
      { id: "nav-atur", kelompok: "Halaman", judul: "Pengaturan showroom & Telegram", keterangan: "Atur bunga kredit, jam buka, dan sambungan bot Telegram", href: "/pengaturan", ikon: "atur" },
    ];
    const agenItem: ItemPerintah[] = AGEN.map((a) => ({
      id: `agen-${a.kode}`,
      kelompok: "Ruangan agen 3D",
      judul: `${a.nama} · ${a.peran}`,
      keterangan: a.tugas,
      href: `/kantor?agen=${a.kode}`,
      ikon: "agen",
    }));

    const cocok = (item: ItemPerintah) =>
      !q || `${item.judul} ${item.keterangan} ${item.kelompok}`.toLowerCase().includes(q);

    const mobilItem: ItemPerintah[] = hasil.mobil.map((m) => ({
      id: `mobil-${m.id}`,
      kelompok: "Unit mobil showroom",
      judul: m.nama,
      keterangan: `${formatRupiah(m.harga)} · ${m.warna}`,
      lencana: LABEL_STATUS_MOBIL[m.status] ?? m.status,
      href: `/mobil/${m.id}`,
      ikon: "mobil",
    }));

    const pembeliItem: ItemPerintah[] = hasil.pembeli.map((p) => ({
      id: `pembeli-${p.id}`,
      kelompok: "Calon pembeli",
      judul: p.nama,
      keterangan: p.car_nama ? `Minat: ${p.car_nama}` : "Belum memilih mobil",
      lencana: p.perlu_pemilik ? "Perlu pemilik" : LABEL_STATUS_LEAD[p.status],
      aksen: !!p.perlu_pemilik,
      href: `/pembeli?lead=${p.id}`,
      ikon: "pembeli",
    }));

    return [...mobilItem, ...pembeliItem, ...aksiTetap.filter(cocok), ...agenItem.filter(cocok)];
  }, [kueri, hasil, slugShowroom]);

  const jalankan = (item: ItemPerintah) => {
    setTerbuka(false);
    setKueri("");
    if (item.tabBaru) window.open(item.href, "_blank", "noopener,noreferrer");
    else router.push(item.href);
  };

  const saatTombol = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAktifIdx((i) => (daftar.length ? (i + 1) % daftar.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktifIdx((i) => (daftar.length ? (i - 1 + daftar.length) % daftar.length : 0));
    } else if (e.key === "Enter" && daftar[aktifIdx]) {
      e.preventDefault();
      jalankan(daftar[aktifIdx]!);
    }
  };

  const kelompokUrut = useMemo(() => {
    const peta = new Map<string, { item: ItemPerintah; idx: number }[]>();
    daftar.forEach((item, idx) => {
      if (!peta.has(item.kelompok)) peta.set(item.kelompok, []);
      peta.get(item.kelompok)!.push({ item, idx });
    });
    return [...peta.entries()];
  }, [daftar]);

  return (
    <>
      <button
        type="button"
        onClick={() => bukaTutup(true)}
        aria-label="Buka pencarian dan perintah cepat (Ctrl+K)"
        className="inline-flex items-center gap-2 rounded-lg border border-garis bg-latar px-3 py-1.5 text-xs font-medium text-redup transition-colors hover:border-garis-kuat hover:bg-panel hover:text-teks sm:w-56 xl:w-72"
      >
        <Search size={14} aria-hidden="true" className="text-samar" />
        <span className="hidden min-w-0 truncate sm:block">Cari mobil, pembeli, perintah...</span>
        <span className="sm:hidden">Cari</span>
        <kbd className="ml-auto hidden shrink-0 rounded-md border border-garis bg-panel px-1.5 py-0.5 font-mono text-[10px] font-bold text-samar md:inline">
          Ctrl K
        </kbd>
      </button>

      {terbuka && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pencarian dan perintah cepat"
          className="fixed inset-0 z-50 flex items-start justify-center bg-latar/70 p-4 pt-[10vh] backdrop-blur-sm"
          onClick={() => setTerbuka(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-garis bg-panel shadow-[0_24px_64px_-16px_rgba(16,36,29,0.32)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-garis px-4 py-3">
              <Search size={17} aria-hidden="true" className="text-utama" />
              <input
                ref={masukanRef}
                value={kueri}
                onChange={(e) => { setKueri(e.target.value); setAktifIdx(0); }}
                onKeyDown={saatTombol}
                placeholder="Ketik merek mobil, nama pembeli, agen, atau aksi..."
                className="w-full bg-transparent text-sm font-medium text-teks placeholder:text-samar focus:outline-none"
              />
              {memuat && <span className="text-[11px] text-samar">Mencari...</span>}
              <button
                type="button"
                onClick={() => setTerbuka(false)}
                aria-label="Tutup pencarian cepat"
                className="inline-flex size-7 items-center justify-center rounded-lg text-samar hover:bg-netral hover:text-teks"
              >
                <X size={15} />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {daftar.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-samar">Tidak ada hasil yang cocok untuk &ldquo;{kueri}&rdquo;.</p>
              ) : (
                kelompokUrut.map(([namaKelompok, isi]) => (
                  <div key={namaKelompok} className="mb-2 last:mb-0">
                    <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-samar">{namaKelompok}</p>
                    <ul>
                      {isi.map(({ item, idx }) => {
                        const dipilih = idx === aktifIdx;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onMouseEnter={() => setAktifIdx(idx)}
                              onClick={() => jalankan(item)}
                              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                                dipilih ? "bg-utama-muda text-teks" : "hover:bg-latar"
                              }`}
                            >
                              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-garis bg-panel">
                                <IkonItem jenis={item.ikon} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-teks">{item.judul}</span>
                                <span className="block truncate text-xs text-redup">{item.keterangan}</span>
                              </span>
                              {item.lencana && (
                                <span
                                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    item.aksen
                                      ? "border-aksen-garis bg-aksen-muda text-aksen"
                                      : "border-garis bg-panel text-redup"
                                  }`}
                                >
                                  {item.lencana}
                                </span>
                              )}
                              <ArrowUpRight size={14} aria-hidden="true" className={dipilih ? "text-utama" : "text-samar"} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-garis bg-latar/70 px-4 py-2 text-[11px] text-samar">
              <span>Gunakan panah atas/bawah lalu Enter untuk membuka</span>
              <span>Esc untuk menutup</span>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
