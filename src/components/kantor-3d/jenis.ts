import { AWAL_PEMAIN, type Titik, type TombolGerak } from "@/lib/kantor-3d";
import type { Agen } from "@/lib/types";

/** Data agen untuk adegan 3D (dari status meja di server). */
export type DataAgen3D = {
  kode: Agen;
  nama: string;
  peran: string;
  aktif: boolean;
  status: string;
  /** Ada yang menunggu pemilik (penanda "!" di atas kepala). */
  tanda: boolean;
};

/** Mobil tersedia yang dipajang di showroom 3D. */
export type DataMobil3D = { id: number; nama: string; harga: string };

export type ModeKamera = "ikuti" | "kantor";

const DIAM: TombolGerak = { maju: false, mundur: false, kiri: false, kanan: false };

/**
 * Keadaan permainan yang dibagi HUD dan adegan. Dibaca tiap frame tanpa render ulang React,
 * jadi perubahan lewat method (bukan state React).
 */
export class PengendaliKantor {
  tombol: TombolGerak = { ...DIAM };
  mode: ModeKamera = "ikuti";
  posisi: Titik = { ...AWAL_PEMAIN };
  dekat: Agen | null = null;

  setTombol(arah: keyof TombolGerak, nilai: boolean) {
    this.tombol = { ...this.tombol, [arah]: nilai };
  }

  lepasSemua() {
    this.tombol = { ...DIAM };
  }

  setMode(mode: ModeKamera) {
    this.mode = mode;
  }

  /** Memindahkan pemain; mengembalikan selisih posisi agar kamera bisa ikut bergeser. */
  pindah(p: Titik): Titik {
    const selisih = { x: p.x - this.posisi.x, z: p.z - this.posisi.z };
    this.posisi = p;
    return selisih;
  }

  /** true bila agen terdekat berubah. */
  setDekat(kode: Agen | null): boolean {
    if (kode === this.dekat) return false;
    this.dekat = kode;
    return true;
  }
}
