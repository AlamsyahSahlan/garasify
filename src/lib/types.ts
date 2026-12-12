export type Agen = "rara" | "dimas" | "sinta" | "fajar" | "lia";
export type Pengirim = "dimas" | "sinta" | "fajar" | "lia" | "pemilik" | "pembeli";
export type StatusLead = "baru" | "tertarik" | "dijadwalkan" | "datang" | "membeli" | "batal" | "tidak_aktif";
export type LabelKlip = "depan" | "samping" | "belakang" | "interior" | "dasbor" | "mesin" | "lainnya";

export const LABEL_KLIP: LabelKlip[] = ["depan", "samping", "belakang", "interior", "dasbor", "mesin", "lainnya"];
export const LABEL_KLIP_TAMPIL: Record<LabelKlip, string> = {
  depan: "Depan", samping: "Samping/berkeliling", belakang: "Belakang", interior: "Interior", dasbor: "Dasbor", mesin: "Mesin/lampu", lainnya: "Lainnya",
};
export const STATUS_LEAD: StatusLead[] = ["baru", "tertarik", "dijadwalkan", "datang", "membeli", "batal", "tidak_aktif"];

export type Showroom = {
  id: number; nama: string; slug: string; alamat: string; kota: string; nomor_telepon: string; jam_buka: string;
  jam_buka_mulai: number; jam_buka_selesai: number; warna_utama: string; logo_path: string | null;
  bunga_flat_per_tahun: number; batas_pengingat: number; lat: number | null; lng: number | null;
  zona_waktu: string; paket: "gratis" | "starter" | "pro"; paket_mulai: string | null; paket_berakhir: string | null; dibuat_pada: string | null;
};

export type Peran = "pemilik" | "karyawan";
export type StatusAkun = "aktif" | "nonaktif";

export type Car = {
  id: number; showroom_id: number; merek: string; model: string; varian: string | null; tahun: number; transmisi: string; bahan_bakar: string;
  warna: string; jarak_tempuh_km: number; harga: number; pajak_berlaku_sampai: string | null; kondisi: string | null;
  kelengkapan: string | null; status: "tersedia" | "dipesan" | "terjual"; dibuat_pada: string;
  /** Pembeli yang memesan/membeli unit ini (bila dipilih pemilik). */
  dipesan_oleh?: number | null;
};

export type CarMedia = {
  id: number; showroom_id: number; car_id: number; jenis: "foto" | "video"; label: LabelKlip; path: string; durasi_detik: number | null; urutan: number;
};

export type AdAsset = {
  id: number; showroom_id: number; car_id: number; jenis: "video_tegak" | "video_mendatar" | "teks_olx" | "teks_facebook" | "teks_instagram" | "teks_telegram";
  path_atau_isi: string; status: "draf" | "disetujui" | "ditolak"; dibuat_pada: string; versi: number | null; pengaturan_json: string | null;
};

export type Lead = {
  id: number; showroom_id: number; nama: string; telegram_chat_id: string | null; telegram_username: string | null; nomor_telepon: string | null;
  car_id_diminati: number | null; sumber: "telegram" | "katalog" | "manual"; status: StatusLead; agen_aktif: string;
  perlu_pemilik: number; jumlah_pengingat: number; terakhir_pesan_masuk: string | null; terakhir_dihubungi: string | null;
  catatan: string | null; kunci_pengunjung: string | null; dibuat_pada: string; dibaca_pada: string | null;
};

export type Tombol = { teks: string; data: string };

export type Message = {
  id: number; showroom_id: number; lead_id: number; arah: "masuk" | "keluar"; isi: string; lampiran_path: string | null; pengirim: Pengirim;
  status_kirim: "antre" | "terkirim" | "gagal" | "demo"; telegram_message_id: string | null; tombol_json: string | null; waktu: string;
};

export type Appointment = {
  id: number; showroom_id: number; lead_id: number; car_id: number | null; waktu_kunjungan: string; status: "terjadwal" | "datang" | "batal";
  pengingat_terkirim: number; dibuat_pada: string;
};

export type AgentActivity = {
  id: number; showroom_id: number; agen: Agen; aksi: string; ringkasan: string; status: "berjalan" | "selesai" | "gagal" | "menunggu_persetujuan";
  mode: "copilot" | "cadangan" | null; waktu: string; ref_id: number | null;
};

export type Job = {
  id: number; showroom_id: number | null; jenis: string; payload_json: string; status: "antre" | "berjalan" | "selesai" | "gagal"; percobaan: number;
  error: string | null; progres: number; keterangan: string | null; dibuat_pada: string; selesai_pada: string | null;
};

export type DailyReport = {
  id: number; showroom_id: number; tanggal: string; data_json: string; saran_teks: string; terkirim_telegram: number; mode: string | null; dibuat_pada: string;
};
