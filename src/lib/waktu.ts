/** Zona waktu showroom di Indonesia. Ketiganya tanpa musim panas, jadi selisihnya tetap terhadap UTC. */
export type ZonaWaktu = "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";

export const DAFTAR_ZONA: { kode: ZonaWaktu; singkat: "WIB" | "WITA" | "WIT"; nama: string; selisihJam: number }[] = [
  { kode: "Asia/Jakarta", singkat: "WIB", nama: "Waktu Indonesia Barat", selisihJam: 7 },
  { kode: "Asia/Makassar", singkat: "WITA", nama: "Waktu Indonesia Tengah", selisihJam: 8 },
  { kode: "Asia/Jayapura", singkat: "WIT", nama: "Waktu Indonesia Timur", selisihJam: 9 },
];

export const ZONA_BAWAAN: ZonaWaktu = "Asia/Makassar";

export function zonaValid(zona: unknown): zona is ZonaWaktu {
  return DAFTAR_ZONA.some((z) => z.kode === zona);
}

const KATA_ZONA: [ZonaWaktu, string[]][] = [
  ["Asia/Jayapura", ["papua", "jayapura", "merauke", "sorong", "manokwari", "timika", "biak", "nabire", "wamena", "fakfak", "kaimana", "raja ampat",
    "maluku", "ambon", "ternate", "tidore", "tual", "sofifi", "masohi", "halmahera"]],
  ["Asia/Makassar", ["bali", "denpasar", "badung", "gianyar", "tabanan", "buleleng", "singaraja", "klungkung", "ntb", "ntt", "nusa tenggara", "lombok",
    "mataram", "sumbawa", "bima", "dompu", "kupang", "flores", "ende", "maumere", "labuan bajo", "sumba", "waingapu", "atambua",
    "kalimantan selatan", "kalsel", "banjarmasin", "banjarbaru", "martapura", "kotabaru", "kalimantan timur", "kaltim", "samarinda",
    "balikpapan", "bontang", "tenggarong", "kalimantan utara", "kaltara", "tarakan", "tanjung selor", "nunukan",
    "sulawesi", "sulsel", "sulut", "sulteng", "sultra", "sulbar", "makassar", "gowa", "maros", "parepare", "pare pare", "bone", "palopo",
    "bulukumba", "manado", "bitung", "tomohon", "kotamobagu", "gorontalo", "palu", "poso", "luwuk", "kendari", "baubau", "kolaka",
    "mamuju", "majene", "polewali"]],
  ["Asia/Jakarta", ["jakarta", "bogor", "depok", "tangerang", "bekasi", "bandung", "cimahi", "cirebon", "tasikmalaya", "sukabumi", "karawang",
    "purwakarta", "garut", "serang", "cilegon", "banten", "semarang", "solo", "surakarta", "yogyakarta", "jogja", "yogya", "magelang", "salatiga",
    "tegal", "pekalongan", "purwokerto", "kudus", "jepara", "klaten", "surabaya", "malang", "sidoarjo", "gresik", "mojokerto", "kediri",
    "madiun", "blitar", "jember", "banyuwangi", "pasuruan", "probolinggo", "madura", "bangkalan", "sumenep", "jawa", "medan", "binjai",
    "pematangsiantar", "padang", "bukittinggi", "pekanbaru", "riau", "dumai", "batam", "tanjungpinang", "jambi", "palembang", "prabumulih",
    "lubuklinggau", "bengkulu", "lampung", "pangkalpinang", "bangka", "belitung", "aceh", "lhokseumawe", "sumatera", "sumatra",
    "pontianak", "singkawang", "ketapang", "kalimantan barat", "kalbar", "palangkaraya", "palangka raya", "sampit", "pangkalan bun",
    "kalimantan tengah", "kalteng"]],
];

/** Menebak zona waktu dari nama kota/provinsi. Hasil null bila kota tidak dikenal, jadi pengguna tetap memilih sendiri. */
export function tebakZonaDariKota(kota: string): ZonaWaktu | null {
  const teks = ` ${kota.toLowerCase().replace(/[^a-z]+/g, " ").trim()} `;
  if (teks.trim().length < 3) return null;
  for (const [zona, kata] of KATA_ZONA) {
    if (kata.some((k) => teks.includes(` ${k} `))) return zona;
  }
  return null;
}

export function infoZona(zona: string | null | undefined) {
  return DAFTAR_ZONA.find((z) => z.kode === zona) ?? DAFTAR_ZONA[1];
}

export function singkatanZona(zona: string | null | undefined): string {
  return infoZona(zona).singkat;
}

function selisihMs(zona: string | null | undefined) {
  return infoZona(zona).selisihJam * 60 * 60 * 1000;
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export type BagianWaktu = { tahun: number; bulan: number; tanggal: number; jam: number; menit: number; hari: number };

/** Komponen tanggal/jam menurut zona waktu showroom. bulan dimulai dari 1. */
export function bagianLokal(waktu: Date | string | number, zona: string = ZONA_BAWAAN): BagianWaktu {
  const d = new Date(new Date(waktu).getTime() + selisihMs(zona));
  return {
    tahun: d.getUTCFullYear(), bulan: d.getUTCMonth() + 1, tanggal: d.getUTCDate(),
    jam: d.getUTCHours(), menit: d.getUTCMinutes(), hari: d.getUTCDay(),
  };
}

/** Membuat Date dari jam dinding di zona showroom. */
export function dariLokal(tahun: number, bulan: number, tanggal: number, jam = 0, menit = 0, zona: string = ZONA_BAWAAN): Date {
  return new Date(Date.UTC(tahun, bulan - 1, tanggal, jam, menit) - selisihMs(zona));
}

/** "2026-12-12" menurut zona showroom. */
export function tanggalLokal(waktu: Date | string | number = Date.now(), zona: string = ZONA_BAWAAN): string {
  const b = bagianLokal(waktu, zona);
  return `${b.tahun}-${jam2(b.bulan)}-${jam2(b.tanggal)}`;
}

/** Awal hari (00.00) di zona showroom sebagai Date. */
export function awalHariLokal(tanggal: string, zona: string = ZONA_BAWAAN): Date {
  const [t, b, h] = tanggal.split("-").map(Number);
  return dariLokal(t, b, h, 0, 0, zona);
}

/** Menambah n hari pada tanggal "YYYY-MM-DD" (tidak bergantung zona). */
export function tambahHari(tanggal: string, n: number): string {
  const [t, b, h] = tanggal.split("-").map(Number);
  const d = new Date(Date.UTC(t, b - 1, h + n));
  return `${d.getUTCFullYear()}-${jam2(d.getUTCMonth() + 1)}-${jam2(d.getUTCDate())}`;
}

export function jam2(n: number) {
  return String(n).padStart(2, "0");
}

export function formatJam(waktu: Date | string | number, zona: string = ZONA_BAWAAN): string {
  const b = bagianLokal(waktu, zona);
  return `${jam2(b.jam)}.${jam2(b.menit)}`;
}

type OpsiTanggal = { hari?: boolean; pendek?: boolean; zona?: string };

function teksTanggal(b: Pick<BagianWaktu, "tahun" | "bulan" | "tanggal" | "hari">, opsi: OpsiTanggal) {
  const bulan = opsi.pendek ? BULAN_PENDEK[b.bulan - 1] : BULAN[b.bulan - 1];
  const teks = `${b.tanggal} ${bulan} ${b.tahun}`;
  return opsi.hari ? `${HARI[b.hari]}, ${teks}` : teks;
}

export function formatTanggal(waktu: Date | string | number, opsi: OpsiTanggal = {}): string {
  return teksTanggal(bagianLokal(waktu, opsi.zona), opsi);
}

/** Format tanggal kalender "YYYY-MM-DD" apa adanya (misalnya tanggal laporan), tanpa konversi zona. */
export function formatTanggalKalender(tanggal: string, opsi: Omit<OpsiTanggal, "zona"> = {}): string {
  const [t, b, h] = tanggal.split("-").map(Number);
  const d = new Date(Date.UTC(t, b - 1, h));
  return teksTanggal({ tahun: t, bulan: b, tanggal: h, hari: d.getUTCDay() }, opsi);
}

export function formatTanggalJam(waktu: Date | string | number, zona: string = ZONA_BAWAAN): string {
  return `${formatTanggal(waktu, { hari: true, zona })}, pukul ${formatJam(waktu, zona)} ${singkatanZona(zona)}`;
}

export function formatBulanTahun(tanggal: string): string {
  const [t, b] = tanggal.split("-").map(Number);
  return `${BULAN[b - 1]} ${t}`;
}

export function namaHari(waktu: Date | string | number, zona: string = ZONA_BAWAAN): string {
  return HARI[bagianLokal(waktu, zona).hari];
}

export function salamWaktu(waktu: Date | string | number = Date.now(), zona: string = ZONA_BAWAAN): string {
  const jam = bagianLokal(waktu, zona).jam;
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}

export function relatif(waktu: Date | string | number, sekarang = Date.now(), zona: string = ZONA_BAWAAN): string {
  const detik = Math.round((sekarang - new Date(waktu).getTime()) / 1000);
  if (detik < 60) return "baru saja";
  const menit = Math.floor(detik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari < 30) return `${hari} hari lalu`;
  return formatTanggal(waktu, { pendek: true, zona });
}

/** Teks jam buka, misalnya "08.00–17.00 WIB". */
export function teksJamBuka(mulai: number, selesai: number, zona: string = ZONA_BAWAAN): string {
  return `${jam2(mulai)}.00–${jam2(selesai)}.00 ${singkatanZona(zona)}`;
}