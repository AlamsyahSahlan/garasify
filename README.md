# Garasify

**Showroom mobil bekas Anda, melaju otomatis.** Kantor virtual dengan lima agen AI untuk showroom mobil bekas.

Nama "Garasify" adalah kata ciptaan: *garasi* + akhiran *-fy* (menjadikan, seperti pada Spotify atau Shopify). Artinya "membuat garasi atau showroom mobil menjadi pintar", sehingga dari namanya langsung terlihat bahwa aplikasi ini untuk mobil. Lima agen kecerdasan buatan membantu dari promosi, layanan pembeli, simulasi kredit, tindak lanjut, sampai laporan. Logo berupa **garis coupe sport berwarna emas sampanye** (atap panjang, lengkung roda, garis lampu depan) di atas lencana **grafit hitam** berbingkai emas, dengan tulisan **GARASIFY** berjarak lebar ala merek otomotif. Tema website "Obsidian & Emas": sampul dan menu samping grafit gelap dengan cahaya emas dan kisi halus, isi halaman berlatar gading, tombol utama hitam, dan tombol ajakan emas. Logo yang sama dipasang di fasad depan dan papan lorong Kantor Virtual 3D. Nama aplikasi diatur di satu tempat, `src/lib/merek.ts`. Logo ada di `src/components/logo.tsx` (komponen), `src/app/icon.svg` (ikon tab browser), dan `src/app/apple-icon.png`.

Garasify berisi lima agen yang membantu showroom melayani calon pembeli, dari iklan sampai pembeli datang ke showroom:

| Agen | Peran | Yang dikerjakan |
| --- | --- | --- |
| Rara | Promosi | Memotong klip ponsel menjadi video iklan tegak (1080×1920) dan mendatar (1920×1080), serta teks iklan OLX, Facebook Marketplace, Instagram, dan Telegram (otomatis menyertakan tautan bot Telegram mobil tersebut bila bot tersambung). Video bawaan sekitar 30–35 detik (isi ±28 detik + layar penutup 4 detik) dengan judul pembuka 3 detik pertama, tulisan di setiap klip, layar penutup berisi nama mobil, harga, dan kontak, serta gambar sampul berjudul (nama mobil + harga) untuk Reels/TikTok/Facebook. Bila hanya ada foto, Rara memberi gerakan kamera pelan (mendekat dan bergeser). Hasil video bisa direvisi lewat chat (lihat **Revisi Video dengan Copilot**) |
| Dimas | Layanan Pembeli | Membalas chat Telegram 24 jam secara cepat, ramah, dan sopan berdasarkan seluruh stok showroom (bisa merekomendasikan dan membandingkan beberapa mobil). Menyaring stok dengan kode tanpa biaya: anggaran ("di bawah 200 juta", "budget 150jt", "100-200 juta"), transmisi, bahan bakar, dan urutan (termurah, tahun termuda, km terendah). Mengenali unit yang dimaksud dari tahun, warna, dan transmisi; bila ada beberapa unit model sama, pembeli diminta memilih unitnya. Tanpa potongan harga: bila pembeli menawar, Dimas tetap menjawab ketersediaan dan harga, menandai **Perlu dijawab pemilik**, dan memberi tahu pemilik; pertanyaan kredit di pesan yang sama langsung dihitung Fajar. Menjawab syarat umum kredit, menanyakan data mobil lama untuk **tukar tambah** lalu meneruskannya ke pemilik, mengerti bahasa sehari-hari ("lihat dalamnya dong", "spill interior"), dan membalas sapaan dengan tombol cepat. Menangani kiriman foto, video, pesan suara, dokumen, dan stiker pembeli (caption tetap dijawab, pesan suara diteruskan ke pemilik). Daftar mobil mendukung halaman (6 unit per halaman) serta kondisi stok kosong. Detail mobil menampilkan Kondisi, Kelengkapan, dan 5 tombol cepat (Simulasi kredit, Jadwalkan kunjungan, Foto/video dalam & mesin, Alamat & telepon showroom, Lihat mobil lain) |
| Fajar | Simulasi Kredit | Menghitung cicilan bunga flat tenor 1–5 tahun dengan pilihan tombol uang muka 15%, 20%, 25%, dan 30%, serta mendukung nominal atau persentase bebas yang diketik pembeli |
| Sinta | Tindak Lanjut | Mengingatkan pembeli yang diam 24 jam, menawarkan jadwal kunjungan fleksibel (hari ini minimal 1 jam lagi bila masih buka + besok pagi/siang/sore), mengenali waktu bebas yang diketik pembeli (mis. "besok jam 3 sore", "Sabtu jam 11 siang", "lusa jam 10"), menawarkan jam terdekat bila waktu di luar jam buka, tombol **Ubah jadwal** dan **Batalkan jadwal** di konfirmasi, serta pengingat H-1 dengan lokasi |
| Lia | Laporan | Laporan harian pukul 20.00 waktu setempat showroom (WIB, WITA, atau WIT), dikirim ke Telegram pemilik bila tertaut |

Fitur bantu untuk penjual: tanda **chat baru** (angka di menu Pembeli dan pita pemberitahuan di atas halaman), tombol **Salin tautan bot Telegram** di menu samping dan **Salin tautan Telegram mobil ini** di halaman detail mobil untuk ditempel ke iklan Instagram/TikTok/Facebook/OLX, dan **Hitung cicilan** di halaman detail mobil. Iklan draf lama otomatis diganti saat Rara membuat iklan baru (tetap tersimpan di riwayat versi).

### Revisi Video dengan Copilot (Rara)

Di halaman detail mobil (`/mobil/[id]`), bagian **Revisi Video dengan Copilot (Rara)** dipakai bila video pertama kurang cocok. Fitur ini hanya mengubah video iklan, bukan data lain.

- **Kolom chat**: tulis perubahan dalam Bahasa Indonesia, misalnya "Perlama video jadi 40 detik dan pakai transisi geser halus", "Ganti warna latar akhir jadi hitam dengan tulisan emas, tambahkan tulisan 'Bisa kredit uang muka 20%'", "Klip interior dibuat lebih lama 6 detik, ubah tulisan klip kedua jadi 'Kabin bersih terawat', dan matikan musiknya", atau "Ubah ke gaya fokus kredit dengan uang muka 20%".
- **Perintah cepat** sekali klik: Perlama 40 dtk, Gaya fokus kredit, Gaya mewah emas, Gaya TikTok cepat, Latar akhir foto buram, Transisi geser, Matikan musik.
- **Ubah cepat tanpa chat** (terlipat): durasi, transisi, gaya warna, musik, posisi/ukuran/warna tulisan, teks pembuka, latar dan warna layar penutup, kalimat ajakan, tampil/sembunyi telepon-bot-alamat, serta urutan, durasi (2–10 detik), tulisan, dan sembunyikan per klip.
- Yang bisa diatur (`PengaturanVideo`, divalidasi ketat dengan Zod di `src/lib/pengaturan-video.ts`): durasi total 15–60 detik, layar penutup 3–6 detik, transisi (memudar biasa, memudar silang, geser kiri/kanan), gaya warna (normal, cerah, hangat, elegan), musik (pelan, sedang, mati), paket gaya cepat (standar, TikTok cepat, mewah emas, fokus kredit), latar penutup warna polos atau foto mobil diburamkan. Angka cicilan pada gaya fokus kredit selalu dihitung `src/lib/kredit.ts` dari harga asli dan bunga showroom.
- Cara kerja: Copilot membaca pengaturan versi sekarang, daftar klip, dan data mobil, lalu hanya boleh mengembalikan JSON sesuai skema. Hasilnya dilengkapi perubahan yang dikenali aturan, diperiksa ulang (klip milik mobil ini, warna `#RRGGBB`, angka dibatasi, tulisan tidak boleh menyebut harga lain atau potongan harga), lalu Rara merakit ulang video tegak dan mendatar di pekerja latar (progres tampil langsung). Bila Copilot mati, mode cadangan berbasis aturan tetap menjalankan perintah umum.
- **Riwayat versi**: setiap hasil revisi menjadi Versi baru (file versi lama tidak dihapus). Pilih versi di atas video untuk memutarnya, lalu tekan **Gunakan versi ini** untuk menjadikannya video aktif kembali. Versi revisi berstatus draf; pembeli tetap menerima versi yang sudah disetujui sampai versi baru disetujui.
- **Gaya bawaan showroom**: tekan **Simpan sebagai gaya bawaan showroom** (atau tulis "simpan gaya ini untuk video berikutnya"). Rara memakainya otomatis untuk video mobil berikutnya.
- **Batas per paket** (angka di `PAKET` pada `src/lib/paket.ts`, dibaca kartu paket, panel revisi, dan server): Paket **Gratis** tidak termasuk revisi video dengan Copilot. Panelnya tetap tampil tetapi terkunci (gembok, isian redup); bila diklik muncul ajakan **Daftar Paket Starter atau Pro** (karyawan diminta menghubungi pemilik), dan server (`mintaRevisi`) ikut menolak. Paket **Starter** dan **Pro**: maksimal **3 revisi per mobil**; revisi ke-4 ditolak (pakai **Gunakan versi ini** atau **Buat ulang video**). Revisi tidak pernah mengurangi jatah video iklan. Yang dihitung hanya revisi yang merakit ulang video (termasuk yang masih antre/berjalan); revisi gagal, perintah tanpa perubahan, dan "Simpan gaya" tidak dihitung. Bila paket berbayar habis, revisi terkunci kembali tanpa menghapus versi dan riwayat lama; setelah membayar lagi, hitungan per mobil dilanjutkan. Tombol kirim ditahan selama video mobil masih dibuat.

### Antrean peminat mobil yang sama

Agar pembeli tidak telanjur datang saat mobil sudah dipesan atau terjual (semua berjalan dengan kode, SQLite, dan Telegram yang ada, tanpa biaya tambahan):

- **Jadwal peminat lain**: bila mobil masih tersedia tetapi sudah ada calon pembeli lain yang terjadwal melihatnya, Dimas menambahkan catatan sopan berisi hari, tanggal, dan jam kunjungan terdekat (zona waktu showroom) di detail mobil, tautan `/start mobil_<id>`, dan jawaban ketersediaan/harga. Nama, username, dan telepon pembeli lain tidak pernah ditampilkan; jadwal milik pembeli sendiri tidak dihitung.
- **Ubah status mobil** (halaman detail mobil, atau tombol **Membeli** di Jadwal) memakai satu fungsi pusat `perbaruiStatusMobil` (`src/agents/antrean.ts`). Saat mobil menjadi **Dipesan** atau **Terjual**, jadwal kunjungan aktif pembeli lain otomatis dibatalkan (pengingat H-1 tidak terkirim), lalu Sinta mengabari mereka di Telegram beserta 2–3 mobil pengganti (transmisi sama, harga terdekat). Pilih **Pembeli yang memesan/membeli** agar jadwal pembeli tersebut tidak ikut dibatalkan. Kejadian ini tercatat di linimasa; pembeli tanpa Telegram ditandai perlu dihubungi lewat telepon.
- **Mobil pengganti dan daftar tunggu**: pembeli yang membuka atau menanyakan mobil dipesan/terjual langsung mendapat mobil pengganti. Untuk mobil dipesan ada tombol **Ingatkan jika batal dipesan** (disimpan di tabel `car_waitlist`); saat mobil kembali **Tersedia**, Sinta otomatis mengabari mereka sekali beserta harga dan tombol **Jadwalkan kunjungan**. Mobil terjual tidak bisa dijadwalkan kunjungan, dan pengingat 24 jam Sinta tidak pernah menyebut mobil yang sudah dipesan/terjual sebagai "masih tersedia".

### Kirim foto, video, dan dokumen dari chat Pembeli

Kolom balasan di halaman **Pembeli** bekerja seperti WhatsApp/Instagram. Pemilik dan karyawan bisa mengirim teks dan lampiran ke calon pembeli. Lampiran dikirim lewat bot Telegram showroom tanpa biaya tambahan.

- **Cara melampirkan**: tekan ikon klip, tempel gambar (Ctrl+V), atau seret berkas ke kolom balasan. Maksimal 5 berkas sekali kirim. Pratinjau tampil sebelum dikirim dan bisa dibatalkan dengan tombol ×. Teks yang ditulis menjadi keterangan berkas pertama.
- **Format dan ukuran** (batas Bot API Telegram): foto JPG/PNG/WEBP maksimal 10 MB. Video MP4/MOV/WEBM maksimal 50 MB. Dokumen PDF, Word, Excel, PowerPoint, TXT, atau CSV maksimal 50 MB. Contoh: brosur PDF, rincian kredit Excel, atau foto bukti servis.
- **Keamanan**: isi berkas diperiksa harus cocok dengan jenisnya, jadi berkas palsu yang diganti namanya akan ditolak. Format berbahaya seperti HTML, SVG, atau program juga ditolak. Berkas disimpan di `data/media/unggahan/pemilik/<showroom>` dan hanya bisa dibuka pengguna showroom itu.
- **Di Telegram pembeli**: foto terkirim sebagai foto, video MP4/MOV sebagai video, lalu dokumen dan WEBM sebagai berkas dengan nama aslinya. Di web, dokumen tampil sebagai kartu dengan tombol **Unduh**, dan daftar chat menampilkan pratinjau seperti "Dokumen: brosur.pdf".

Satu website Garasify bisa dipakai **banyak showroom**. Setiap showroom punya data sendiri (mobil, pembeli, chat, jadwal, laporan), bot Telegram sendiri, zona waktu sendiri, dan paket langganan sendiri. Pengguna showroom A tidak bisa melihat, mengubah, atau mencari data maupun media showroom B.

### Akun pemilik dan karyawan

| Peran | Boleh |
| --- | --- |
| Pemilik (yang mendaftarkan showroom) | Semua fitur, termasuk pengaturan showroom, Telegram, akun karyawan, dan Langganan |
| Karyawan/penjual | Kantor Virtual, Dasbor, Mobil, Pembeli, Jadwal, Laporan, dan ganti kata sandinya sendiri. Menu khusus pemilik disembunyikan dan ditolak di server |

Pemilik menambah, menonaktifkan, atau menghapus akun karyawan di **Pengaturan → Akun karyawan**, serta membuat kata sandi baru untuk karyawan yang lupa (**Lupa sandi? Buat baru**). Akun pemilik tidak bisa dihapus atau dinonaktifkan.

**Lupa kata sandi** (`/lupa-sandi`): kode 6 digit dikirim ke akun Telegram pemilik showroom (berlaku 10 menit, maksimal 5 kali salah). Bila Telegram belum tertaut, admin membuat kata sandi sementara di `/admin` (**Bantu akun lupa kata sandi**), atau pengelola server menjalankan `npm run reset-sandi -- email@contoh.com SandiBaru123`.

### Paket langganan

Semua paket mendapat lima agen lengkap. Bedanya hanya batas pemakaian:

| Paket | Harga | Mobil | Video iklan Rara | Revisi video dengan Copilot | Akun |
| --- | --- | --- | --- | --- | --- |
| Gratis | Rp 0 (selamanya, tanpa batas waktu) | Maksimal 3 mobil aktif | 5 video untuk seumur akun (tidak bertambah tiap bulan) | Tidak tersedia | 1 pemilik |
| Starter (paling direkomendasikan) | Rp 79.000/bulan | Maksimal 20 mobil aktif | Maksimal 30 video per bulan | 3 kali per mobil | 1 pemilik + 2 karyawan |
| Pro | Rp 149.000/bulan | Tanpa batas | Maksimal 150 video per bulan | 3 kali per mobil | 1 pemilik + 10 karyawan |

Batas ditegakkan di server: tambah mobil ditolak bila mobil aktif (belum terjual) sudah penuh; "Buat ulang video", mobil baru, dan perintah ke Rara tidak membuat video bila kuota habis (mobil baru tetap tersimpan); tambah karyawan ditolak bila batas tercapai. Video mobil contoh saat mendaftar dan video yang gagal dibuat tidak dihitung. Bila masa aktif Starter/Pro habis, batas kembali ke Gratis tanpa menghapus data.

Pemilik membayar di menu **Langganan**: transfer bank atau QRIS (Quick Response Code Indonesian Standard), lalu unggah foto bukti bayar. Pengelola aplikasi mengonfirmasi di `/admin` (kunci `KEMUDI_ADMIN_KUNCI` di `.env.local`) atau lewat terminal:

```powershell
npm run admin -- daftar
npm run admin -- setujui 1
npm run admin -- tolak 1 "Nominal tidak sesuai"
```

Disetujui berarti paket langsung aktif 30 hari (diperpanjang dari tanggal berakhir bila paketnya sama). Rekening dan QRIS diatur di `.env.local`: `KEMUDI_BAYAR_BANK`, `KEMUDI_BAYAR_REKENING`, `KEMUDI_BAYAR_ATAS_NAMA`, `KEMUDI_BAYAR_QRIS`.

## Menjalankan

Syarat: Windows, Node.js 22.5 atau lebih baru (disarankan versi terbaru), Git, dan koneksi internet untuk `npm install`.

```powershell
git clone https://github.com/AlamsyahSahlan/garasify.git
cd garasify
npm install
npm run demo
```

Buka <http://localhost:3000>, lalu ikuti alurnya:

1. **Daftar**: isi nama, email, kata sandi, serta nama showroom, nomor telepon, alamat, kota, dan zona waktu (WIB, WITA, atau WIT; dipilihkan otomatis dari nama kota dan bisa diganti). Centang **Isi dengan 3 mobil contoh** bila ingin stok langsung terisi untuk percobaan (sesuai batas Paket Gratis).
2. Setelah mendaftar, Anda langsung masuk ke **Dasbor**. Kartu **Mulai berjualan dalam 3 langkah** menunjukkan urutan berikutnya: tambah mobil, periksa iklan dari Rara untuk dipasang ke Instagram/Facebook/OLX, dan sambungkan bot Telegram agar Dimas membalas chat pembeli otomatis 24 jam.
3. Berikutnya cukup **Masuk** dengan email dan kata sandi. Halaman Daftar tetap terbuka untuk showroom lain.

`npm run demo` otomatis:

1. membuat `.env.local` dari `.env.example` (semua nilai punya bawaan, tidak perlu diedit);
2. membuat database `./data/kemudi.sqlite` (kosong, menunggu pendaftaran);
3. menjalankan web (Next.js) dan pekerja latar (antrean agen, bot Telegram, penjadwal) bersamaan;
4. memeriksa Copilot, FFmpeg, Telegram, dan database, lalu menampilkan hasil serta cara memperbaikinya di terminal dan di halaman **Pengaturan**.

**Data contoh lengkap** (showroom Jaya Mobil, Makassar, Paket Pro aktif 30 hari: 8 mobil, 6 calon pembeli dengan riwayat chat, 2 jadwal kunjungan, laporan 7 hari): jalankan `npm run demo:reset`, lalu masuk dengan akun contoh `demo@garasify.id` / `demo123`.

### Skrip npm

| Perintah | Fungsi |
| --- | --- |
| `npm run demo` | Siapkan database, lalu jalankan web + pekerja latar |
| `npm run dev` | Hanya web (Next.js dev) |
| `npm run worker` | Hanya pekerja latar |
| `npm run mulai-baru` | Kosongkan website (semua showroom, akun, mobil, chat, video) agar bisa daftar dari awal. Token bot Telegram showroom pertama disimpan dan otomatis dipakai showroom pertama yang mendaftar |
| `npm run seed` | Isi data contoh (termasuk video Rara) bila database masih kosong |
| `npm run demo:reset` | Hapus semua showroom, lalu isi ulang data contoh Jaya Mobil dengan akun `demo@garasify.id` / `demo123`. Token bot Telegram showroom pertama tetap dipakai |
| `npm run reset-sandi -- email sandiBaru` | Ganti kata sandi akun dari terminal (cadangan lupa kata sandi) |
| `npm run admin -- daftar` / `setujui <id>` / `tolak <id> "alasan"` | Konfirmasi bukti bayar paket langganan |
| `npm run test` | Tes Vitest (Copilot dan Telegram dipalsukan) |
| `npm run lint` / `npm run typecheck` / `npm run build` | Pemeriksaan kode dan build produksi |

Hentikan `npm run demo` (Ctrl+C) sebelum menjalankan `mulai-baru` atau `demo:reset`.

### Kecerdasan buatan (GitHub Copilot)

Agen memakai `@github/copilot-sdk` 1.0.22 dengan login OAuth Copilot milik pengguna Windows yang menjalankan server. Tidak ada kunci API. Model: `COPILOT_MODEL=claude-sonnet-5.5`.

- Copilot hanya menulis kalimat (jawaban Dimas, teks iklan dan teks layar Rara, kalimat pembuka Fajar, saran Lia) dan JSON pengaturan video untuk revisi. Angka (harga, cicilan, laporan) selalu dihitung kode. Tidak ada argumen FFmpeg yang berasal dari Copilot atau pengguna.
- Satu sesi Copilot aktif sekaligus (antrean di pekerja latar), batas waktu 45 detik, sesi terisolasi tanpa alat.
- **Mode cadangan**: bila Copilot belum login, gagal, atau melewati batas waktu, agen memakai templat berbasis aturan. Demo tidak gagal; meja agen menampilkan lencana **Mode cadangan**.
- Untuk mematikan Copilot sepenuhnya, isi `KEMUDI_COPILOT=mati` di `.env.local`.

## Menyambungkan Telegram

Bot Telegram menjadi kanal utama chat calon pembeli dari iklan Instagram, Facebook, OLX, maupun tautan langsung.

### 1. Membuat bot di @BotFather

1. Buka Telegram, cari **@BotFather**.
2. Kirim `/newbot`.
3. Isi nama bot, misalnya **Jaya Mobil**.
4. Isi username yang berakhiran `bot`, misalnya **JayaMobilDemoBot**.
5. Salin token yang diberikan.

### 2. Menempel token

Buka **Pengaturan → Telegram**, tempel token di kolom **Kode bot dari BotFather (token)**, lalu tekan **Sambungkan**. Garasify memeriksa token ke Telegram (`getMe`) dan menampilkan nama serta username bot. Pekerja latar mulai menerima pesan dalam beberapa detik tanpa restart. Header berubah menjadi **Telegram tersambung (@namabot)**. Bila deskripsi bot masih kosong, Garasify mengisinya otomatis (nama showroom dan ajakan menekan **Mulai**) agar layar chat pertama pembeli tidak kosong; deskripsi yang Anda atur sendiri di @BotFather tidak ditimpa.

Token disimpan di database, tidak pernah dikirim ke browser (hanya 4 karakter terakhir yang ditampilkan). Tombol **Putuskan Telegram** menghapus token.

### 3. Menautkan akun pemilik

Di **Pengaturan**, tekan **Tautkan Telegram saya (sekali ketuk)** dari HP yang ada Telegram-nya, lalu tekan **Mulai** di bot (tautan `t.me/<bot>?start=pemilik_<kode>`). Cara lain: kirim kode 6 digit ke bot:

```
/pemilik 123456
```

Setelah tertaut, akun tersebut menerima laporan Lia, pemberitahuan "pembeli membutuhkan jawaban pemilik", jadwal kunjungan baru, **salinan setiap chat dan kiriman media pembeli** dari Telegram, dan **video baru dari Rara** setiap kali mobil ditambahkan. Tekan **Setujui video** agar video itu dikirim ke pembeli. Tekan **Balas pembeli ini** pada salinan chat, lalu ketik balasan: pesan diteruskan ke pembeli dengan pengirim "pemilik". Penerusan chat bisa dimatikan di **Pengaturan → Akun pemilik**.

Kode pemilik berganti setelah dipakai. Akun yang sudah tertaut tetap tertaut.

### 4. Foto dan video bagian mobil

Pembeli bisa meminta bagian tertentu, misalnya *"kirim video dalamnya dan foto dalamnya"*. Bagian yang dikenali: depan, samping, belakang, dalam (interior), dasbor, dan mesin/lampu.

- Bila foto/klip bagian itu sudah diunggah (label pada **Tambah mobil**), Dimas langsung mengirim maksimal 3 berkas asli.
- Bila belum ada, Dimas menjawab jujur bahwa berkas belum tersedia, lalu pemilik menerima pesan dengan tombol **Kirim foto/video**. Tekan tombol itu, lalu kirim foto atau video dari HP ke bot (boleh beberapa, maksimal 20 MB per berkas; ketik `selesai` jika sudah). Setiap berkas langsung diteruskan ke pembeli dan disimpan ke data mobil, sehingga pembeli berikutnya langsung mendapatkannya.
- Setelah menekan **Balas pembeli ini**, pemilik juga bisa mengirim foto atau video (diteruskan ke pembeli, tidak disimpan ke data mobil).

### 5. Kembali ke menu awal

Setiap balasan bot untuk pembeli memuat tombol **Lihat mobil lain**, termasuk setelah simulasi kredit dan konfirmasi jadwal. Bot juga memasang tombol **Menu** di samping kolom ketik Telegram berisi `/start` (menu awal: sapaan dan daftar mobil).

Catatan: bot hanya bisa mengirim pesan lebih dulu kepada orang yang pernah menekan `/start`. Karena itu Sinta hanya menindaklanjuti calon pembeli dari Telegram.

## Kantor Virtual 3D

Halaman **Kantor Virtual** (`/kantor`) berupa gedung showroom 3D interaktif bergaya permainan balok (React Three Fiber) dengan 5 ruangan agen terpisah (2 ruangan di utara: Rara dan Dimas; 3 ruangan di selatan: Fajar, Sinta, dan Lia), lorong utama berkarpet, Aula Showroom timur berisi 3 mobil pajangan yang berputar di panggung, lounge calon pembeli (sofa dan meja kopi), Papan Kerja Tim AI di dinding, serta halaman luar showroom.

Aturan ruangan dan perilaku agen:
- **Agen bekerja**: saat ada tugas aktif dari antrean kerja, agen berjalan ke meja kerjanya, duduk, dan mengetik dengan monitor menyala serta balon status.
- **Agen siaga bergerak mandiri**: agen yang sedang santai berjalan-jalan di dalam ruangannya, sesekali duduk sebentar di kursinya, lalu berjalan kembali tanpa menembus meja atau dinding.
- **Menyapa di pintu**: saat pemain berdiri di keset depan pintu atau masuk ke ruangan agen yang sedang siaga, satu agen berjalan mendekati pintu, melambai menyapa, dan menampilkan pesan singkat.
- **Potongan dinding denah**: saat kamera dinaikkan ke mode **Seluruh kantor**, dinding lorong memendek halus agar seluruh isi ruangan terlihat jelas.
- **Kamera anti-tembus dinding**: pada mode **Orang ketiga**, kamera otomatis mendekat saat terhalang sekat dan beralih ke pandangan orang pertama jika di-zoom sangat dekat.

| Kontrol | Fungsi |
| --- | --- |
| `W A S D` atau tombol panah | Jalan searah kamera |
| Klik lantai | Jalan otomatis menuju titik yang diklik |
| `E` di dekat kursi / sofa | Duduk, tekan `E` lagi (atau bergerak) untuk berdiri |
| `E` di dekat agen | Buka panel agen (riwayat dan **Beri perintah**) |
| Seret mouse (kiri atau kanan) | Putar kamera |
| Scroll | Zoom (hingga pandangan orang pertama) |
| Klik agen, bilah Alur Agen, atau mobil | Fokus kamera dan buka panel agen atau detail mobil |
| `Esc` | Tutup panel agen |
| **Ikuti saya** / **Seluruh kantor** / **Reset** | Ganti sudut pandang kamera |
| **Daftar agen** | Tampilan kartu biasa (otomatis aktif bila perangkat tidak mendukung WebGL) |

Di HP muncul tombol arah sentuh di layar. Tombol gerak tidak diambil alih saat mengetik di kolom isian. Logika denah, tabrakan, gerak otonom agen, duduk, dan kamera (`src/lib/kantor-3d.ts`) diuji di `tests/kantor-3d.test.ts`.

## Naskah demo 5 menit

1. **Daftar** (`/daftar`, 30 detik). Sebelumnya jalankan `npm run mulai-baru`. Isi akun pemilik dan data showroom, pilih zona waktu, centang **Tambahkan 3 mobil contoh**, lalu tekan **Daftar dan masuk**.
2. **Kantor Virtual 3D** (`/kantor`, 1 menit). Tunjukkan 5 ruangan agen yang bergerak sendiri dan aula 3 mobil pajangan. Jalan dengan `WASD` atau klik lantai ke pintu Dimas agar ia melambai menyapa, tekan `E` untuk membuka panelnya, lalu `Esc`. Duduk di sofa showroom dengan `E`, lalu tekan **Seluruh kantor** untuk melihat potongan denah gedung.
3. **Tambah mobil + klip** (`/mobil/baru`, 1 menit). Isi data mobil, unggah 4–5 klip atau foto dengan label (atau centang **pakai 5 klip contoh**). Tekan **Simpan dan buat video iklan**. Halaman mobil menampilkan progres Rara, misalnya "Memotong klip 2 dari 5 (45%)".
4. **Video tegak dan mendatar** (1 menit). Putar kedua video, salin teks OLX, lalu tekan **Setujui iklan**. Coba revisi: tekan perintah cepat **Gaya mewah emas** atau tulis "Ganti warna latar akhir jadi hitam dengan tulisan emas". Rara membuat Versi 2; pilih Versi 1 lalu **Gunakan versi ini** untuk kembali.
5. **Pembeli bertanya** (1 menit). Buka bot Telegram showroom (atau klik tautan mobil dari teks iklan Rara), kirim **"Ada mobil otomatis di bawah 200 juta?"** atau pilih mobil. Dimas menjawab ramah beserta tombol pilihan mobil dan video tegak.
6. **Simulasi kredit**. Tekan **Simulasi kredit**, pilih **Uang muka 15%–30%** atau ketik langsung (mis. "DP 50 juta"). Fajar mengirim cicilan 1–5 tahun.
7. **Tindak lanjut & jadwal** (30 detik). Di Kantor Virtual, klik meja Sinta, tekan **Jalankan sekarang**, atau ketik langsung waktu kunjungan di Telegram (mis. **"besok jam 3 sore"**). Jadwal otomatis muncul di **Jadwal**.
8. **Laporan** (30 detik). Klik meja Lia atau buka **Laporan**, tekan **Buat laporan sekarang**. Laporan muncul (dan terkirim ke Telegram pemilik bila tertaut).
9. Tutup dengan **Pembeli**: semua percakapan berlabel pengirim, tombol **Saya balas sendiri**, dan balasan manual (bisa melampirkan foto, video, atau dokumen).

## Struktur singkat

- `src/app` – halaman (App Router), Route Handlers (`/api/mobil`, `/api/mobil/[id]/media`, `/api/media`, `/api/langganan`, `/api/cari`), Server Actions (`src/app/aksi.ts`).
- `src/server/kuota.ts` dan `src/lib/paket.ts` – aturan dan batas paket; `src/server/auth.ts` – akun, peran, reset kata sandi; `src/server/akses-media.ts` – siapa boleh membuka file media.
- `src/agents` – lima agen: instruksi sistem, fungsi utama, aturan keamanan, mode cadangan, log `agent_activity`. `rara-revisi.ts` menerjemahkan perintah revisi video (Copilot + aturan).
- `src/lib/pengaturan-video.ts` – skema `PengaturanVideo`, paket gaya, dan pemeriksaan teks video; `src/server/video-versi.ts` – riwayat versi, gaya bawaan showroom, dan kuota revisi; `src/server/render-iklan.ts` – perakitan FFmpeg (teks lewat `textfile=` dengan `expansion=none`).
- `src/worker` dan `scripts/worker.ts` – pekerja latar: satu bot Telegram per showroom (long polling, grammY), antrean `jobs`, penjadwal tiap menit per zona waktu showroom.
- `src/server` – database SQLite (`node:sqlite`), adapter Copilot, FFmpeg, seed.
- Web dan pekerja latar hanya berkomunikasi lewat database.

## Sumber video, foto, dan musik

Semua media contoh adalah rekaman/foto asli berlisensi gratis. Rincian (judul, pembuat, URL, lisensi, tanggal unduh) ada di [SUMBER.md](SUMBER.md).

## Catatan produksi

Telegram dipakai untuk uji coba. Untuk produksi, sebaiknya tambahkan **WhatsApp Business** resmi (WhatsApp Business Platform), karena sebagian besar pembeli mobil bekas di Indonesia menghubungi showroom lewat WhatsApp. Aplikasi ini berjalan lokal; sebelum dibuka ke internet, tambahkan HTTPS, kunci admin dan kata sandi yang kuat, gerbang pembayaran resmi, dan cadangan database.
