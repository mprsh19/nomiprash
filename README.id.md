<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/nomiprash-logo-dark.svg">
  <img src="logo/nomiprash-logo.svg" alt="NomiPrash" width="380">
</picture>
</p>

[English](README.md)

Estimasi ukuran nominal dan suaian ISO 286 dari hasil ukur lubang dan poros. Untuk reverse engineering, saat part-nya ada tapi gambar tekniknya tidak.

**[Buka NomiPrash online](https://mprsh19.github.io/nomiprash/)**. Gratis, tidak perlu install.

![Input hasil ukur, keluar ukuran nominal dan tiga kandidat suaian](docs/demo-id.gif)

## Fungsinya

- Mencari ukuran nominal sendiri, dari 1 sampai 500 mm, jadi tidak perlu tahu nominalnya dulu.
- Memberi tiga kandidat suaian dengan persentase keyakinan.
- Menghitung error alat ukur dan kemungkinan aus.
- Bisa sampai 20 pasang part sejenis supaya estimasinya lebih tajam.
- Memberi tahu kalau suaiannya kemungkinan di luar 30 suaian yang ada di daftar.
- Bahasa Indonesia dan Inggris, mode terang dan gelap, HP dan laptop.

## Cara pakai

1. Ukur lubang dan poros, sebaiknya di tiga posisi.
2. Input angkanya, lalu pilih alat ukur dan kondisi part.
3. Baca ukuran nominal dan tiga kandidat suaiannya.

Untuk dipakai offline, download repo ini lalu buka `index.html`.

Mesin hitungnya juga bisa dipakai dari kode. Contohnya ada di [README bahasa Inggris](README.md#use-it).

## Seberapa akurat

**Hasilnya estimasi.** Angka ini dari simulasi. Alat ini belum diuji dengan kumpulan part asli.

| Part baru | Tebakan teratas benar |
| --- | --- |
| Mikrometer, 5 pasang | 89% |
| Mikrometer, 1 pasang | 54% |
| Jangka sorong, 5 pasang | 44% |
| Jangka sorong, 1 pasang | 30% |

Jangan jadikan satu-satunya dasar untuk part kritis atau yang menyangkut keselamatan. Cek gambar teknik dan standarnya. Rinciannya di [docs/pemeriksaan.md](docs/pemeriksaan.md).

Belum bisa: ukuran di bawah 1 mm atau di atas 500 mm, suaian inci, ulir, bearing, pasak, part lonjong atau tirus, dan efek suhu.

## Privasi

Semua dihitung di browser. Tidak ada server, akun, analytics, atau cookie, dan halamannya diatur untuk memblokir koneksi keluar. Data ukur yang disimpan tetap di browser sampai Anda menghapusnya atau menyimpannya ke file.

## Soal standar

Nilai toleransi dihitung dari rumus, dengan koreksi di tempat nilai terbitannya berbeda. Teks dan tabel standar tidak disertakan. Untuk nilai resmi, beli ISO 286-1 dan ISO 286-2 di ISO atau badan standar nasional. Proyek ini tidak berafiliasi dengan ISO.

## Lisensi

Copyright 2026 M.Prash. [Apache License 2.0](LICENSE). Boleh dipakai, diubah, dan dibagikan, juga untuk komersial, asalkan catatan hak cipta dan file [NOTICE](NOTICE) tetap ada. Lisensi huruf (font) ada di NOTICE.
