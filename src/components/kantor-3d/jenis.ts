import {
  ajakanSaatIni,
  aturTujuanLantai,
  buatStatusAdegan,
  gantiDuduk,
  langkahAgenDiAdegan,
  langkahPemain,
  terapkanStatusAgen,
  URUTAN_AGEN,
  type AjakanInteraksi,
  type ArahInput,
  type Kotak,
  type StatusAdegan,
  type Titik,
} from "@/lib/kantor-3d";
import type { Agen } from "@/lib/types";

export type DataAgen3D = {
  kode: Agen;
  nama: string;
  peran: string;
  aktif: boolean;
  status: string;
  tanda: boolean;
  ringkasan?: string;
};

/** `warna` (hex) mengikuti warna mobil sebenarnya; bila kosong, panggung memakai warna bawaannya. */
export type DataMobil3D = { id: number; nama: string; harga: string; warna?: string };
export type DataTugas3D = { id: number; agen: string; ringkasan: string; berjalan: boolean };

export type ModeKamera = "pemain" | "kantor";
export type TargetKamera =
  | { jenis: "pemain" }
  | { jenis: "kantor" }
  | { jenis: "agen"; kode: Agen }
  | { jenis: "titik"; titik: Titik };

export type PerintahKamera = { id: number; target: TargetKamera };

/**
 * Pembungkus status adegan 3D yang bertahan selama komponen terpasang (tidak direset oleh penyegaran data server).
 * Semua mutasi dilakukan lewat metode kelas agar lint React Compiler tetap bersih.
 */
export class PengendaliKantor {
  readonly status: StatusAdegan;
  private kunciAjakan = "";

  constructor(agenAwal: readonly DataAgen3D[]) {
    this.status = buatStatusAdegan(PengendaliKantor.petaAktif(agenAwal));
  }

  private static petaAktif(agen: readonly DataAgen3D[]): Record<Agen, boolean> {
    const peta = {} as Record<Agen, boolean>;
    for (const k of URUTAN_AGEN) {
      peta[k] = agen.find((a) => a.kode === k)?.aktif ?? false;
    }
    return peta;
  }

  terapkanAgen(agen: readonly DataAgen3D[]): void {
    terapkanStatusAgen(this.status, PengendaliKantor.petaAktif(agen));
  }

  setTombol(arah: ArahInput, ditekan: boolean): void {
    if (ditekan) this.status.tombol.add(arah);
    else this.status.tombol.delete(arah);
  }

  lepasSemua(): void {
    this.status.tombol.clear();
  }

  aturTujuan(titik: Titik): void {
    aturTujuanLantai(this.status, titik);
  }

  gantiDuduk(): boolean {
    return gantiDuduk(this.status);
  }

  aturDepanKamera(depan: Titik): void {
    this.status.depanKamera = depan;
  }

  aturOrangPertama(aktif: boolean): void {
    this.status.orangPertama = aktif;
  }

  majukanPemain(dt: number, rintangan: readonly Kotak[]): void {
    langkahPemain(this.status, dt, rintangan);
  }

  majukanAgen(kode: Agen, dt: number): void {
    langkahAgenDiAdegan(this.status, kode, dt);
  }

  cekAjakan(): { berubah: boolean; nilai: AjakanInteraksi } {
    const nilai = ajakanSaatIni(this.status);
    const kunci = nilai === null ? "" : nilai.jenis === "bicara" ? `b:${nilai.agen}` : nilai.jenis === "duduk" ? `d:${nilai.label}` : "s";
    if (kunci === this.kunciAjakan) return { berubah: false, nilai };
    this.kunciAjakan = kunci;
    return { berubah: true, nilai };
  }
}
