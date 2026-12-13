# Garasify

**AI Agent Virtual Office untuk showroom mobil bekas.** Lima agen AI (kecerdasan buatan) bekerja di kantor virtual: membuat iklan, membalas chat pembeli di Telegram, menghitung kredit, mengingatkan pembeli, dan membuat laporan harian.

> 🚀 **Baru pertama kali membuka proyek ini?** Ikuti **[Panduan Mulai dari Nol](#panduan-mulai-dari-nol)**: 8 langkah dari mengunduh proyek sampai website, bot Telegram, dan halaman admin berjalan.

> **Contoh:** pemilik menambah mobil Avanza 2022 beserta 5 klip dari HP. Rara langsung membuat video iklan. Saat pembeli bertanya di Telegram *"Ada mobil matic di bawah 200 juta?"*, Dimas menjawab dalam beberapa detik beserta pilihan mobilnya.

**Daftar isi:** [Panduan Mulai dari Nol](#panduan-mulai-dari-nol) · [Masalah dan solusi](#masalah-dan-solusi) · [Lima agen AI](#lima-agen-ai) · [Cara kerja AI Agent](#cara-kerja-ai-agent) · [Video demo](#video-demo) · [Fitur utama](#fitur-utama) · [Paket langganan](#paket-langganan) · [Model bisnis](#model-bisnis) · [Potensi implementasi](#potensi-implementasi) · [Coba sendiri](#coba-sendiri-contoh-perintah) · [Perintah penting](#perintah-penting) · [Teknologi](#teknologi) · [Struktur folder](#struktur-folder) · [Keamanan](#keamanan) · [Lisensi](#lisensi-dan-sumber-media)

## Panduan Mulai dari Nol

Ikuti Langkah 1 sampai 8 secara berurutan.

**Yang perlu disiapkan:**

- Komputer Windows yang tersambung ke internet.
- [Node.js](https://nodejs.org) versi **22.5 atau lebih baru** (pilih versi LTS saat mengunduh).
- [Visual Studio Code](https://code.visualstudio.com).
- Aplikasi Telegram di HP. Untuk menguji sebagai pembeli, siapkan juga **akun Telegram kedua** (misalnya HP teman).
- Tidak wajib: [Git](https://git-scm.com) untuk Cara B di Langkah 1, dan akun GitHub yang punya akses Copilot untuk Langkah 3.

### Langkah 1: Unduh proyek

Pilih salah satu cara.

**Cara A, tanpa Git (paling mudah):**

1. Buka <https://github.com/AlamsyahSahlan/garasify>.
2. Klik tombol hijau **Code**, lalu klik **Download ZIP**.
3. Buka folder Downloads, klik kanan `garasify-main.zip`, lalu pilih **Extract All** (Ekstrak semua).
4. Pindahkan folder hasil ekstrak ke tempat yang mudah dicari, misalnya `D:\Proyek\garasify-main`.

> Pakai folder yang **langsung berisi berkas `package.json`**. Kadang hasil ekstrak berupa folder di dalam folder, misalnya `garasify-main\garasify-main`.

**Cara B, dengan Git:**

```powershell
git clone https://github.com/AlamsyahSahlan/garasify.git
```

Perintah ini membuat folder baru bernama `garasify`.

### Langkah 2: Buka di Visual Studio Code dan pasang dependensi

1. Buka Visual Studio Code, klik **File → Open Folder**, lalu pilih folder proyek dari Langkah 1.
2. Buka Terminal lewat menu **Terminal → New Terminal**. Terminal muncul di bagian bawah layar.
3. Cek versi Node.js:

   ```powershell
   node -v
   ```

   Hasilnya harus `v22.5.0` atau lebih besar, misalnya `v24.11.0`.
4. Pasang dependensi (pustaka yang dibutuhkan proyek, termasuk FFmpeg untuk membuat video):

   ```powershell
   npm install
   ```

   Tunggu sampai selesai. Langkah ini butuh internet dan beberapa menit.

> **Muncul tulisan merah "running scripts is disabled"?** Ganti `npm` dengan `npm.cmd`, misalnya `npm.cmd install` dan `npm.cmd run demo`.

### Langkah 3: Masuk ke GitHub Copilot

Copilot dipakai agen untuk menulis kalimat jawaban dan teks iklan. **Langkah ini boleh dilewati.** Tanpa Copilot, website tetap berjalan dan agen memakai jawaban bawaan (**mode cadangan**). Angka harga dan cicilan tetap dihitung kode, jadi hasilnya tetap benar.

1. Pasang Copilot CLI (cukup sekali):

   ```powershell
   npm install -g @github/copilot
   ```

2. Ketik `copilot`, tekan Enter, lalu ketik `/login`. Ikuti petunjuknya di browser dan masuk dengan akun GitHub yang punya akses Copilot.
3. Setelah berhasil, tekan `Ctrl+C` dua kali untuk keluar dari Copilot.

Tidak perlu kunci rahasia tambahan. Status Copilot terlihat di Terminal saat Langkah 4 dan di halaman **Pengaturan**.

### Langkah 4: Jalankan website dan pekerja latar

```powershell
npm run demo
```

Tunggu sampai muncul tulisan `Garasify siap. Buka http://localhost:3000`, lalu buka <http://localhost:3000> di browser.

Perintah ini otomatis:

- membuat file pengaturan `.env.local` (semua nilai sudah terisi bawaan, tidak perlu diubah);
- membuat database di folder `data/`;
- menjalankan website dan **pekerja latar** (agen, bot Telegram, dan penjadwal) bersamaan;
- memeriksa Copilot, FFmpeg, Telegram, dan database. Contoh hasil: `[OK] Copilot: Tersambung sebagai namaakun`. Bila ada masalah, cara memperbaikinya tampil di Terminal dan di halaman **Pengaturan**.

> **Penting:** biarkan Terminal ini tetap terbuka. Bila Terminal ditutup atau Anda menekan `Ctrl+C`, website dan bot Telegram ikut berhenti. Untuk menjalankan lagi, ketik `npm run demo`.

### Langkah 5: Daftar akun showroom (atau pakai data contoh)

**Pilihan A, daftar akun baru:**

1. Di <http://localhost:3000>, klik **Daftar Gratis**.
2. Isi nama lengkap, email, kata sandi, nama showroom, nomor telepon, alamat, kota, dan zona waktu (WIB, WITA, atau WIT; dipilihkan otomatis dari nama kota).
3. Centang **Isi dengan 3 mobil contoh** bila ingin langsung mencoba.
4. Klik **Daftar dan masuk**. Anda langsung masuk ke **Dasbor**. Kartu **Mulai berjualan dalam 3 langkah** menunjukkan langkah berikutnya.

Lain kali cukup klik **Masuk** dengan email dan kata sandi tadi.

**Pilihan B, data contoh lengkap:**

1. Di Terminal, tekan `Ctrl+C` untuk menghentikan `npm run demo`.
2. Jalankan:

   ```powershell
   npm run demo:reset
   npm run demo
   ```

3. Masuk dengan email `demo@garasify.id` dan kata sandi `demo123`.

Isinya showroom Jaya Mobil (Makassar, Paket Pro) dengan 8 mobil, 6 calon pembeli, riwayat chat, 2 jadwal kunjungan, dan laporan.

> `npm run demo:reset` **menghapus semua showroom dan akun lain** di database ini. Token bot Telegram showroom pertama tetap disimpan.

### Langkah 6: Buat dan sambungkan bot Telegram

1. Di Telegram, cari bot resmi **BotFather** (`@BotFather`), buka, lalu kirim `/newbot`.
2. Isi **nama bot**, misalnya `Jaya Mobil`.
3. Isi **username bot** yang berakhiran `bot`, misalnya `JayaMobilDemoBot`.
4. BotFather membalas dengan **token**, bentuknya seperti `123456789:ABC-DEF1234ghIkl-zyx57W2v1u123ew11`. Salin token itu dan **jangan bagikan** ke orang lain.
5. Di Garasify, buka menu **Pengaturan → Telegram**. Tempel token di kolom **Kode bot dari BotFather (token)**, lalu klik **Sambungkan**. Bila berhasil, bilah atas menampilkan `Telegram (@namabot)`, dan bot mulai menerima pesan dalam beberapa detik.
6. Masih di **Pengaturan**, klik **Tautkan Telegram saya (sekali ketuk)** dari HP Anda, lalu tekan **Mulai** di bot. Akun Telegram Anda kini menjadi **akun pemilik**. Cara lain: kirim `/pemilik 123456` ke bot (kode 6 angka ada di halaman Pengaturan).

Setelah tertaut, pemilik menerima di Telegram: laporan Lia, salinan chat pembeli, jadwal kunjungan baru, dan video baru dari Rara untuk disetujui.

> Bot hanya bisa mengirim pesan lebih dulu kepada orang yang pernah menekan **Mulai** (`/start`). Karena itu, Sinta hanya menindaklanjuti calon pembeli dari Telegram.

<details>
<summary><b>Fitur Telegram lainnya</b></summary>

- **Tautan untuk iklan**: tombol **Salin tautan bot Telegram** ada di menu samping, dan setiap mobil punya tautan sendiri di halaman detail mobil. Tempel tautan ini di iklan Instagram, Facebook, atau OLX.
- **Deskripsi bot**: bila deskripsi bot masih kosong, Garasify mengisinya otomatis (nama showroom dan ajakan menekan **Mulai**). Deskripsi yang Anda atur sendiri di BotFather tidak ditimpa.
- **Balas dari Telegram**: tekan **Balas pembeli ini** pada salinan chat, lalu ketik balasan atau kirim foto/video. Pesan diteruskan ke pembeli sebagai pemilik.
- **Foto bagian mobil**: pembeli bisa meminta bagian tertentu, misalnya *"kirim foto dalamnya"*. Bila belum ada, pemilik mendapat tombol **Kirim foto/video**. Berkas yang dikirim (maksimal 20 MB, ketik `selesai` bila sudah) langsung diteruskan ke pembeli dan disimpan untuk pembeli berikutnya.
- **Menu**: setiap balasan bot punya tombol **Lihat mobil lain**, dan tombol **Menu** di Telegram membuka `/start`.
- **Keamanan token**: token bot disimpan di database dan tidak pernah dikirim ke browser (hanya 4 karakter terakhir yang ditampilkan). Tombol **Putuskan Telegram** menghapus token. Penerusan chat ke pemilik bisa dimatikan di **Pengaturan → Akun pemilik**.

</details>

### Langkah 7: Uji langsung

**A. Rara membuat video iklan**

1. Buka menu **Mobil**, lalu klik **Tambah mobil**.
2. Isi data mobil (merek, model, tahun, harga, dan lainnya). Untuk percobaan cepat, buka bagian **Untuk percobaan (tanpa mobil sungguhan)**, lalu klik **Isi data mobil contoh**.
3. Klik **Pilih foto/video dari HP**, lalu pilih sampai 6 foto atau video (video maksimal 1 menit dan 100 MB). Tidak punya foto/video? Centang **Pakai 5 video contoh Toyota Voxy hitam**.
4. Klik **Simpan dan buat video iklan**. Halaman mobil menampilkan progres Rara, misalnya "Memotong klip 2 dari 5". Sekitar 1 menit kemudian, video tegak, video mendatar, dan teks iklan sudah siap.
5. Periksa hasilnya, lalu klik **Setujui iklan** agar videonya bisa dikirim ke pembeli.

**B. Dimas, Fajar, dan Sinta membalas di Telegram**

> Akun Telegram yang sudah ditautkan sebagai **pemilik** tidak dilayani sebagai pembeli. Untuk langkah ini, pakai **akun Telegram kedua**.

1. Dari akun Telegram kedua, buka `t.me/usernamebot` (ganti dengan username bot Anda), lalu tekan **Mulai**. Dimas menyapa dan menampilkan daftar mobil.
2. Kirim *"Ada mobil matic di bawah 200 juta?"*. **Dimas** menjawab dengan mobil yang cocok. Pilih satu mobil lewat tombolnya.
3. Tekan **Simulasi kredit**, lalu **Uang muka 20%**. **Fajar** mengirim cicilan per bulan untuk 1–5 tahun.
4. Tekan **Jadwalkan kunjungan**, atau ketik *"besok jam 3 sore"*. **Sinta** mencatat jadwal dan mengirim konfirmasi.
5. Lihat hasilnya di website: chat ada di menu **Pembeli**, jadwal ada di menu **Jadwal**, dan semua kerja agen terlihat di **Dasbor** serta **Kantor Virtual**. Akun Telegram pemilik juga menerima salinan chatnya.

Ingin mencoba perintah lain? Lihat [Coba sendiri: contoh perintah](#coba-sendiri-contoh-perintah).

### Langkah 8: Aktifkan halaman Admin pengelola (`/admin`)

Halaman admin dipakai pengelola aplikasi untuk melihat foto bukti bayar paket Starter atau Pro, lalu menyetujuinya. Tanpa sandi admin, halaman ini terkunci.

1. Buka file `.env.local` di folder proyek (dibuat otomatis saat Langkah 4).
2. Isi sandi admin buatan Anda sendiri, **minimal 8 karakter**:

   ```text
   KEMUDI_ADMIN_KUNCI=ganti-dengan-sandi-minimal-8-karakter
   ```

3. Tidak wajib: isi data rekening yang tampil di menu **Langganan** milik showroom:

   ```text
   KEMUDI_BAYAR_BANK=BCA
   KEMUDI_BAYAR_REKENING=1234567890
   KEMUDI_BAYAR_ATAS_NAMA=Nama Pemilik Rekening
   ```

4. Simpan file, lalu mulai ulang aplikasi: tekan `Ctrl+C` di Terminal, lalu jalankan `npm run demo` lagi.
5. Buka <http://localhost:3000/admin>, isi kolom **Kunci admin** dengan sandi tadi, lalu klik **Masuk sebagai pengelola**.
6. Di bagian **Menunggu konfirmasi**, lihat foto bukti bayar. Klik **Setujui · aktifkan 30 hari** bila nominalnya benar, atau tulis alasan lalu klik **Kirim penolakan**.

Contoh alurnya: pemilik showroom membuka menu **Langganan**, memilih paket Pro, transfer, lalu mengunggah foto bukti bayar. Bukti itu muncul di halaman admin. Setelah disetujui, Paket Pro langsung aktif 30 hari.

Bisa juga lewat Terminal (buka Terminal baru, karena Terminal pertama dipakai `npm run demo`):

```powershell
npm run admin -- daftar
npm run admin -- setujui 1
```

Angka `1` adalah nomor bukti bayar dari perintah `daftar`.

> File `.env.local` berisi sandi, jadi **jangan diunggah ke GitHub**. File ini sudah dikecualikan lewat `.gitignore`.

## Masalah dan solusi

| Masalah showroom | Solusi Garasify |
| --- | --- |
| Chat pembeli malam hari atau hari libur tidak dibalas, lalu pembeli pindah ke showroom lain. | **Dimas** membalas 24 jam dalam beberapa detik, sesuai stok yang ada. |
| Membuat video dan teks iklan untuk OLX, Facebook, dan Instagram makan waktu berjam-jam. | **Rara** membuat video iklan dan teksnya otomatis dari klip HP. |
| Pembeli sering bertanya cicilan, dan penjual harus menghitung manual. | **Fajar** langsung mengirim tabel cicilan 1–5 tahun. |
| Pembeli yang sudah bertanya lalu diam terlupakan. | **Sinta** mengingatkan mereka dan membuat jadwal kunjungan. |
| Pemilik tidak tahu kinerja harian showroom. | **Lia** mengirim laporan dan saran setiap malam. |

Semua kerja agen terlihat di **Dasbor** dan **Kantor Virtual 3D**, jadi pemilik bisa memantau seperti melihat karyawan di kantor.

## Lima agen AI

| Agen | Tugas | Contoh |
| --- | --- | --- |
| **Rara** | Promosi | Membuat video iklan tegak dan mendatar (sekitar 30 detik) serta teks iklan untuk OLX, Facebook, Instagram, dan Telegram. |
| **Dimas** | Layanan pembeli | Membalas chat Telegram 24 jam. *"Ada mobil matic di bawah 200 juta?"* → daftar mobil yang cocok, lengkap dengan tombol. |
| **Fajar** | Simulasi kredit | Menghitung cicilan 1–5 tahun. Pembeli pilih uang muka 15–30% atau ketik sendiri, misalnya *"DP 50 juta"*. |
| **Sinta** | Tindak lanjut | Mengingatkan pembeli yang diam 24 jam dan membuat jadwal kunjungan, misalnya *"besok jam 3 sore"*. |
| **Lia** | Laporan | Mengirim laporan harian pukul 20.00 waktu showroom (WIB, WITA, atau WIT) ke Telegram pemilik. |

Kalimat jawaban ditulis oleh **GitHub Copilot**. Angka (harga, cicilan, laporan) selalu dihitung oleh kode, jadi tidak dikarang AI. Bila Copilot tidak tersedia, agen tetap bekerja dengan jawaban bawaan (**mode cadangan**).

## Cara kerja AI Agent

```mermaid
flowchart LR
    A["Masukan<br/>chat pembeli, data mobil,<br/>atau perintah pemilik"] --> B["Antrean tugas<br/>dan pekerja latar"]
    B --> C["Agen<br/>Rara, Dimas, Fajar,<br/>Sinta, Lia"]
    C --> D["GitHub Copilot<br/>menulis kalimat"]
    C --> E["Kode<br/>menghitung angka<br/>dan memeriksa jawaban"]
    D -. "bila gagal" .-> F["Mode cadangan<br/>jawaban bawaan"]
    D --> G["Hasil<br/>balasan Telegram, video iklan,<br/>jadwal, laporan<br/>(tampil di Dasbor dan<br/>Kantor Virtual 3D)"]
    E --> G
    F --> G
```

Contoh dari masukan sampai hasil:

| Agen | Masukan | Hasil |
| --- | --- | --- |
| **Rara** | Pemilik menambah mobil dan 5 klip, atau memberi perintah *"buat ulang video Avanza"* | Video iklan tegak dan mendatar, gambar sampul, serta teks iklan OLX, Facebook, Instagram, dan Telegram |
| **Dimas** | Pembeli chat *"Ada mobil matic di bawah 200 juta?"* | Daftar mobil yang cocok, tombol pilih mobil, dan video iklannya |
| **Fajar** | Pembeli menekan **Simulasi kredit** lalu **Uang muka 20%** | Tabel cicilan per bulan untuk 1, 2, 3, 4, dan 5 tahun |
| **Sinta** | Pembeli diam 24 jam, atau mengetik *"besok jam 3 sore"* | Pesan pengingat, jadwal kunjungan baru, dan pengingat sehari sebelum datang |
| **Lia** | Pukul 20.00 setiap hari, atau perintah *"buat laporan hari ini"* | Laporan jumlah chat, calon pembeli baru, dan saran untuk besok |

## Video demo

[![Tonton video demo Garasify](docs/video-demo-sampul.jpg)](https://alamsyahsahlan.github.io/garasify/)

Klik gambar di atas untuk menonton di browser (3 menit 13 detik, ada suara). Bisa juga [unduh videonya](https://github.com/AlamsyahSahlan/garasify/raw/main/docs/video-demo.mp4). Isi video, dari perintah sampai hasil:

| Menit | Yang ditampilkan |
| --- | --- |
| 0:00 | Pembuka dan halaman depan Garasify |
| 0:18 | **Dasbor**: nilai stok, chat masuk, calon pembeli, dan kunjungan |
| 0:27 | **Masukan**: isi data mobil dan klip dari HP, lalu tekan **Simpan dan buat video iklan** |
| 0:40 | **Hasil Rara**: video iklan tegak siap diunggah ke Story, Reels, dan TikTok |
| 1:02 | **Revisi dengan Copilot**: pemilik menulis perintah revisi di kolom chat |
| 1:24 | **Hasil revisi**: Versi 3 bergaya mewah emas dengan info kredit uang muka 20% |
| 1:41 | **Chat pembeli**: Dimas menjawab stok, Fajar menghitung cicilan, dan tawar harga diteruskan ke pemilik |
| 2:02 | **Hitung cicilan** di halaman detail mobil |
| 2:12 | **Sinta**: jadwal kunjungan, pengingat, dan kabar mobil pengganti |
| 2:21 | **Kantor Virtual 3D**: lima agen bekerja, klik agen untuk melihat riwayat dan memberi perintah |
| 2:40 | **Laporan Lia**: grafik, ringkasan, dan saran harian |
| 2:48 | **Paket langganan**: Gratis, Starter, dan Pro |
| 3:07 | Penutup |

## Fitur utama

- **Dasbor**: ringkasan nilai stok, chat masuk, calon pembeli baru, kunjungan hari ini, dan hal yang perlu Anda tindak.
- **Iklan otomatis**: tambah mobil dan unggah klip atau foto, lalu Rara membuat video dan teks iklan. Teks iklannya siap ditempel ke OLX, Facebook, atau Instagram.
- **Revisi video dengan Copilot**: tulis perintah, misalnya *"Perlama video jadi 40 detik"*, atau klik perintah cepat. Setiap revisi menjadi versi baru, dan versi lama bisa dipakai lagi.
- **Chat pembeli**: semua chat Telegram tampil di halaman **Pembeli**. Penjual bisa membalas sendiri dan mengirim foto, video, atau dokumen (misalnya brosur PDF).
- **Antrean peminat**: bila mobil sudah dipesan atau terjual, jadwal pembeli lain dibatalkan otomatis, lalu mereka diberi tahu dan ditawari 2–3 mobil pengganti.
- **Kantor Virtual 3D**: gedung kantor 3D tempat lima agen terlihat bekerja. Klik agen untuk melihat pekerjaannya atau memberi perintah.
- **Banyak showroom**: satu website untuk banyak showroom. Data, bot Telegram, dan zona waktu tiap showroom terpisah.
- **Akun karyawan**: pemilik membuat akun untuk penjual. Karyawan tidak bisa membuka Pengaturan showroom, Telegram, akun karyawan, dan Langganan.
- **Lupa kata sandi**: kode 6 angka dikirim ke Telegram pemilik.

## Paket langganan

Semua paket mendapat lima agen. Bedanya hanya batas pemakaian.

| Paket | Harga | Mobil aktif | Video iklan | Revisi video Copilot | Akun |
| --- | --- | --- | --- | --- | --- |
| Gratis | Rp 0, selamanya | 3 | 5 untuk seumur akun | Tidak ada | 1 pemilik |
| Starter | Rp 79.000/bulan | 20 | 30 per bulan | 3 kali per mobil | 1 pemilik + 2 karyawan |
| Pro | Rp 149.000/bulan | Tanpa batas | 150 per bulan | 3 kali per mobil | 1 pemilik + 10 karyawan |

Cara bayar: transfer bank atau QRIS (Quick Response Code Indonesian Standard) di menu **Langganan**, lalu unggah bukti bayar. Admin menyetujui di halaman `/admin`, dan paket aktif 30 hari. Bila masa aktif habis, akun kembali ke Gratis tanpa kehilangan data.

## Model bisnis

- **Pelanggan**: showroom mobil bekas kecil dan menengah yang berjualan lewat OLX, Facebook, dan Instagram, tetapi belum punya admin chat 24 jam.
- **Cara mendapat uang**: langganan bulanan. Showroom mencoba Paket Gratis dulu, lalu naik ke Starter (Rp 79.000/bulan) atau Pro (Rp 149.000/bulan) saat butuh lebih banyak mobil, video, dan akun karyawan.
- **Contoh hitungan**: 10 showroom Starter dan 5 showroom Pro = Rp 790.000 + Rp 745.000 = **Rp 1.535.000 per bulan**.
- **Biaya utama**: langganan GitHub Copilot, server, dan nama domain. Telegram, FFmpeg, dan SQLite gratis. Contoh: 1 revisi video dengan Copilot sekitar Rp 200–300.
- **Untung bagi showroom**: biaya langganan jauh lebih kecil daripada menggaji admin chat dan pembuat video sendiri.

## Potensi implementasi

- **WhatsApp Business resmi**: kebanyakan pembeli mobil di Indonesia memakai WhatsApp. Alur agennya tetap sama, hanya kanal chatnya bertambah.
- **Usaha lain dengan alur serupa** (iklan, chat, kredit, jadwal, laporan): dealer motor, rental mobil, dan penjual properti.
- **Showroom banyak cabang**: sudah didukung lewat banyak showroom dan akun karyawan.
- **Tersambung langsung**: memasang iklan otomatis ke Instagram dan Facebook, serta mengirim pengajuan kredit ke perusahaan pembiayaan (leasing).
- **Sebelum dipakai sungguhan**: pasang HTTPS (alamat web yang aman), ganti kunci admin dengan yang kuat, pakai gerbang pembayaran resmi, dan buat cadangan database secara rutin.

## Coba sendiri: contoh perintah

Cocok untuk sesi *Interactive AI Challenge*. Masuk dengan akun contoh, lalu coba perintah di bawah.

**1. Kantor Virtual** (klik agen, lalu **Beri perintah**). Hasilnya tampil di linimasa aktivitas.

| Agen | Contoh perintah | Hasil |
| --- | --- | --- |
| Rara | `buat ulang video Avanza` | Video iklan baru dibuat (memakai 1 jatah video) |
| Dimas | `sampaikan bahwa showroom tutup pada hari libur nasional` | Catatan disimpan dan dipakai Dimas saat menjawab pembeli |
| Fajar | `simulasi Xpander dp 30%` | Tabel cicilan 1–5 tahun |
| Sinta | `jalankan tindak lanjut sekarang` | Pengingat dikirim ke pembeli yang lama diam |
| Lia | `buat laporan hari ini` | Laporan baru di menu **Laporan** |

**2. Chat Telegram** (sebagai pembeli, setelah bot tersambung; pakai akun Telegram selain akun pemilik):

- `Ada mobil matic di bawah 200 juta?` → Dimas memberi daftar mobil yang cocok.
- `Bandingkan Avanza dan Xpander` → Dimas membandingkan harga, transmisi, bahan bakar, dan kilometer.
- `Kirim foto dalamnya` → Dimas mengirim foto interior, atau meminta pemilik mengirimnya.
- `Avanza DP 50 juta berapa cicilannya?` → Fajar menghitung cicilan.
- `Bisa kurang harganya?` → Dimas menjawab sopan dan menandai **Perlu dijawab pemilik**.
- `besok jam 3 sore` → Sinta membuat jadwal kunjungan.

**3. Revisi video** (halaman detail mobil, Paket Starter atau Pro):

- `Perlama video jadi 40 detik dan pakai transisi geser`
- `Ganti latar akhir jadi hitam dengan tulisan emas`

## Perintah penting

| Perintah | Fungsi |
| --- | --- |
| `npm run demo` | Menjalankan website dan pekerja latar |
| `npm run demo:reset` | Mengisi ulang data contoh Jaya Mobil (akun `demo@garasify.id`) |
| `npm run mulai-baru` | Mengosongkan semua data agar bisa daftar dari awal |
| `npm run reset-sandi -- email SandiBaru` | Mengganti kata sandi akun dari terminal |
| `npm run admin -- daftar` | Melihat bukti bayar paket yang menunggu (lihat rincian di bawah) |
| `npm run test` | Menjalankan tes otomatis |
| `npm run lint` / `npm run typecheck` / `npm run build` | Memeriksa kode dan membuat versi produksi |

Hentikan `npm run demo` (Ctrl+C) sebelum menjalankan `demo:reset` atau `mulai-baru`.

<details>
<summary><b>Perintah admin pembayaran</b></summary>

```powershell
npm run admin -- daftar
npm run admin -- setujui 1
npm run admin -- tolak 1 "Nominal tidak sesuai"
```

Halaman `/admin` memakai kunci `KEMUDI_ADMIN_KUNCI` di `.env.local`. Admin juga bisa membuat kata sandi sementara untuk pemilik yang lupa kata sandi.

</details>

<details>
<summary><b>Pengaturan <code>.env.local</code></b></summary>

Semua nilai sudah punya isi bawaan (lihat `.env.example`).

| Nama | Fungsi |
| --- | --- |
| `COPILOT_MODEL` | Model Copilot, bawaan `claude-sonnet-5.5` |
| `KEMUDI_COPILOT` | `aktif` atau `mati` (selalu mode cadangan) |
| `COPILOT_TIMEOUT_MS` | Batas waktu satu jawaban Copilot, bawaan 45000 (45 detik) |
| `KEMUDI_BASE_URL` | Alamat website untuk tautan di pesan |
| `KEMUDI_ADMIN_KUNCI` | Kunci halaman `/admin` (minimal 8 karakter) |
| `KEMUDI_BAYAR_BANK`, `KEMUDI_BAYAR_REKENING`, `KEMUDI_BAYAR_ATAS_NAMA`, `KEMUDI_BAYAR_QRIS` | Data pembayaran di menu Langganan |

</details>

<details>
<summary><b>Rincian revisi video dengan Copilot</b></summary>

Panel ada di halaman detail mobil.

- **Contoh perintah**: *"Perlama video jadi 40 detik dan pakai transisi geser"*, *"Ganti latar akhir jadi hitam dengan tulisan emas"*, *"Matikan musiknya"*.
- **Perintah cepat**: Perlama 40 dtk, Gaya fokus kredit, Gaya mewah emas, Gaya TikTok cepat, Latar akhir foto buram, Transisi geser, Matikan musik.
- **Ubah cepat tanpa chat**: durasi, transisi, warna, musik, tulisan, layar penutup, serta urutan dan durasi tiap klip.
- **Batas**: durasi 15–60 detik. Copilot hanya boleh mengubah pengaturan yang diizinkan, dan hasilnya diperiksa ulang oleh kode.
- **Versi**: setiap revisi menjadi versi baru. Tekan **Gunakan versi ini** untuk kembali ke versi lama.
- **Gaya bawaan**: tekan **Simpan sebagai gaya bawaan showroom** agar video mobil berikutnya memakai gaya yang sama.
- **Aturan paket**: Gratis tidak bisa merevisi (panel terkunci). Starter dan Pro bisa 3 kali per mobil. Revisi tidak mengurangi jatah video iklan. Revisi yang gagal, tanpa perubahan, dan "Simpan gaya" tidak dihitung.

</details>

<details>
<summary><b>Kontrol Kantor Virtual 3D</b></summary>

Gedung berisi 5 ruangan agen, aula dengan 3 mobil pajangan, dan ruang tunggu pembeli. Agen yang punya tugas duduk dan mengetik di mejanya. Agen yang santai berjalan di ruangannya.

| Kontrol | Fungsi |
| --- | --- |
| `W A S D` atau tombol panah | Berjalan |
| Klik lantai | Berjalan ke titik itu |
| `E` dekat kursi atau sofa | Duduk / berdiri |
| `E` dekat agen, atau klik agen | Buka panel agen dan **Beri perintah** |
| Seret mouse / scroll | Putar kamera / zoom |
| `Esc` | Tutup panel |
| **Ikuti saya** / **Seluruh kantor** / **Reset** | Ganti sudut pandang |

Di HP muncul tombol arah di layar. Bila perangkat tidak mendukung 3D, tampil daftar agen biasa.

</details>

<details>
<summary><b>Naskah demo 5 menit</b></summary>

1. **Daftar** (30 detik): jalankan `npm run mulai-baru`, lalu daftar dan centang **Isi dengan 3 mobil contoh**.
2. **Kantor Virtual** (1 menit): tunjukkan agen bekerja. Jalan ke ruangan Dimas, tekan `E`, lalu `Esc`.
3. **Tambah mobil** (1 menit): isi data, unggah klip, lalu tekan **Simpan dan buat video iklan**. Progres Rara tampil di halaman mobil.
4. **Video iklan** (1 menit): putar video, salin teks OLX, tekan **Setujui iklan**, lalu coba perintah cepat **Gaya mewah emas**.
5. **Pembeli bertanya** (1 menit): kirim *"Ada mobil otomatis di bawah 200 juta?"* ke bot Telegram.
6. **Simulasi kredit**: tekan **Simulasi kredit** dan pilih uang muka.
7. **Jadwal** (30 detik): ketik *"besok jam 3 sore"* di Telegram. Jadwal muncul di menu **Jadwal**.
8. **Laporan** (30 detik): buka **Laporan**, lalu tekan **Buat laporan sekarang**.
9. **Pembeli**: tunjukkan semua chat, tombol **Saya balas sendiri**, dan kirim lampiran.

</details>

## Teknologi

- **Website**: Next.js 16, React 19, TypeScript, Tailwind CSS
- **Database**: SQLite bawaan Node.js (`node:sqlite`)
- **AI**: GitHub Copilot SDK (model `claude-sonnet-5.5`)
- **Telegram**: grammY
- **Video**: FFmpeg
- **3D**: Three.js dengan React Three Fiber
- **Tes**: Vitest

## Struktur folder

```text
src/app          halaman web, API, dan aksi formulir
src/agents       lima agen (Rara, Dimas, Fajar, Sinta, Lia)
src/server       database, Copilot, FFmpeg, aturan paket dan akses
src/worker       pekerja latar: bot Telegram, antrean tugas, penjadwal
src/lib          fungsi bersama (paket, kredit, waktu, lampiran)
src/components   komponen tampilan, termasuk Kantor Virtual 3D
scripts          perintah npm (demo, seed, admin, reset sandi)
tests            tes otomatis
public/demo      foto dan video mobil contoh
docs             video demo, gambar sampul, dan halaman pemutar (GitHub Pages)
data/            database dan media (dibuat otomatis, tidak diunggah ke GitHub)
```

Website dan pekerja latar hanya berkomunikasi lewat database.

## Keamanan

- Database, token bot, dan file `.env.local` tidak diunggah ke GitHub.
- Data dan media setiap showroom terpisah. Pengguna showroom A tidak bisa membuka data showroom B.
- Menu khusus pemilik ditolak di server untuk akun karyawan.
- Lampiran chat diperiksa isinya. Contoh: berkas HTML yang namanya diganti menjadi `foto.jpg` ditolak.
- Teks dari Copilot atau pengguna tidak pernah dijalankan sebagai perintah FFmpeg.

## Lisensi dan sumber media

- **Kode**: lisensi MIT (lihat [LICENSE](LICENSE)). Boleh dipakai untuk belajar, diubah, dan dikembangkan, asalkan pemberitahuan lisensinya tetap disertakan.
- **Foto, video, musik, dan huruf contoh**: rekaman asli berlisensi gratis, dengan lisensinya masing-masing. Rinciannya (pembuat, tautan, dan lisensi) ada di [SUMBER.md](SUMBER.md).
