# Sumber media contoh

Semua media di bawah adalah rekaman/foto **asli** (bukan buatan AI) dengan lisensi gratis yang mengizinkan penggunaan komersial. Tanggal unduh: **12 Desember 2026**.

## Video mobil demo (Rara) — `public/demo/videos/`

Mobil di video: **Toyota Voxy Hybrid (generasi R80), warna hitam**, setir kanan. Data seed mobil demo disamakan: Toyota Voxy 1.8 Hybrid 2019, Hitam, transmisi otomatis, bahan bakar hibrida. Tahun dan transmisi tidak terlihat di klip; dipilih sesuai generasi mobil tersebut.

Semua klip berasal dari satu seri Pexels oleh **Михаил Косолапович (Mikhail Kosolapovich)**, diunggah 1 Maret 2022, satu mobil yang sama di tempat parkir terbuka pada siang hari. Lisensi: [Pexels License](https://www.pexels.com/license/) (gratis untuk penggunaan komersial, atribusi tidak wajib, boleh diubah).

Pengolahan: klip asli 4K diperkecil ke 1920×1080, 30 fps, H.264 tanpa audio (maks. 10 MB per klip). Beberapa klip pendek dengan sudut yang sama digabung menjadi satu berkas per label. Papan nama dealer di bumper depan ("JapanAutoDV.ru") **diburamkan** di semua klip depan. Mobil tidak memakai pelat nomor; tidak ada wajah yang terlihat (hanya tangan di klip dasbor).

| Berkas | Label | Klip Pexels (urutan) |
| --- | --- | --- |
| `voxy-depan.mp4` | depan | [11330913](https://www.pexels.com/video/11330913/), [11330904](https://www.pexels.com/video/11330904/), [11330906](https://www.pexels.com/video/11330906/) |
| `voxy-samping.mp4` | samping | [11330915](https://www.pexels.com/video/11330915/), [11330919](https://www.pexels.com/video/11330919/), [11330903](https://www.pexels.com/video/11330903/) |
| `voxy-interior.mp4` | interior | [11330933](https://www.pexels.com/video/11330933/), [11330937](https://www.pexels.com/video/11330937/) |
| `voxy-dasbor.mp4` | dasbor | [11330939](https://www.pexels.com/video/11330939/), [11330940](https://www.pexels.com/video/11330940/), [11330934](https://www.pexels.com/video/11330934/) |
| `voxy-lampu.mp4` | mesin/lampu | [11330905](https://www.pexels.com/video/11330905/), [11330902](https://www.pexels.com/video/11330902/) |

Catatan: seri ini tidak memiliki klip ruang mesin, sehingga label "mesin/lampu" diisi klip lampu depan (prompt mengizinkan "mesin/lampu menyala"). Video demo sebelumnya (Mazda MX-5 dari Mixkit) diganti karena direkam di parkiran bawah tanah yang gelap dan tidak memiliki klip dasbor.

## Foto mobil lain — `public/demo/photos/`

Sumber: Wikimedia Commons (foto asli, lisensi bebas). Foto diperkecil ke lebar maksimal 1600 px; pelat nomor yang terbaca **diburamkan** (Avanza, Innova, Fortuner, Ertiga). Untuk lisensi CC BY-SA 4.0, atribusi di bawah ini wajib dipertahankan dan versi yang diubah (diburamkan/diperkecil) dibagikan dengan lisensi yang sama.

| Berkas | Mobil di seed | Judul/URL | Pembuat | Lisensi |
| --- | --- | --- | --- | --- |
| `avanza.jpg` | Toyota Avanza 2022, Silver | https://commons.wikimedia.org/wiki/File:2022_Toyota_Avanza_(PH).jpg | Ethan Llamas | CC BY-SA 4.0 |
| `brio.jpg` | Honda Brio 2020, Putih | https://commons.wikimedia.org/wiki/File:Honda_Brio_(Side),_Jakarta,_Indonesia.jpg | RichardSummersault | CC0 |
| `innova.jpg` | Toyota Kijang Innova Venturer 2021, Putih | https://commons.wikimedia.org/wiki/File:Toyota_Kijang_Innova_2.4_Venturer_GUN142R_(20221231).jpg | Raflypradana01 | CC BY-SA 4.0 |
| `hrv.jpg` | Honda HR-V 1.5 E 2015, Silver | https://commons.wikimedia.org/wiki/File:HondaHRV15ERU1Bliss.jpg | Celica21gtfour | CC BY-SA 4.0 |
| `xpander.jpg` | Mitsubishi Xpander Cross 2022, Putih | https://commons.wikimedia.org/wiki/File:2022_Mitsubishi_Xpander_Cross_(Indonesia)_front_view.jpg | Andra Febrian | CC BY-SA 4.0 |
| `fortuner.jpg` | Toyota Fortuner 2017, Abu-abu metalik | https://commons.wikimedia.org/wiki/File:Toyota_Fortuner,_Cape_Town_(P1060077).jpg | Matti Blume | CC BY-SA 4.0 |
| `ertiga.jpg` | Suzuki Ertiga 2017, Abu-abu tua | https://commons.wikimedia.org/wiki/File:Maruti_Suzuki_Ertiga(1).jpg | Akashpbrahmavar | CC0 |

Lisensi: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Musik — `public/audio/musik-tenang.mp3`

| Judul | Artis | URL | Lisensi |
| --- | --- | --- | --- |
| Serene View | Arulo | https://mixkit.co/free-stock-music/serene-view-443/ | [Mixkit Stock Music Free License](https://mixkit.co/license/#musicFree) |

Dipakai pelan (volume sekitar 28%) dengan fade masuk/keluar 1 detik di video Rara.

## Huruf — `public/fonts/`, `src/app/fonts/`

Plus Jakarta Sans oleh Tokotype, [SIL Open Font License 1.1](public/fonts/OFL.txt). Sumber: https://github.com/tokotype/PlusJakartaSans dan https://github.com/google/fonts/tree/main/ofl/plusjakartasans. Dipakai untuk antarmuka (next/font) dan teks di video.
