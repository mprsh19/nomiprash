# Hasil pemeriksaan

## Nilai toleransi

Nilai dihitung dari rumus sistem ISO 286 untuk ukuran sampai 500 mm. Nilai terbitan yang berbeda dari rumus dicatat sebagai koreksi di `IT_ADJUST` dan `DEV_ADJUST`.

| Pembanding | Yang dicek | Hasil |
| --- | --- | --- |
| [IS 919-1:1993](https://law.resource.org/pub/in/bis/S01/is.919.1.1993.pdf), identik dengan ISO 286-1:1988 | IT5 sampai IT11 dan posisi poros c sampai s | Cocok, kecuali 2 sel yang tidak terbaca jelas di pindaiannya |
| Paket [iso-286-fits](https://www.npmjs.com/package/iso-286-fits) 1.0.0 | IT dan huruf d sampai s, 226 nilai | Cocok |
| Paket [standards-mcp-server](https://www.npmjs.com/package/standards-mcp-server) 0.3.0 | Huruf c, p, r, s, dan u | Cocok |
| [Tabel JIS B 0401 dari Misumi](https://uk.misumi-ec.com/files/images/techblog/1_general-tolerances/tolerance-tables-according-to-ji.pdf) | 393 batas lubang C sampai U | Cocok |

**Batasnya:** dokumen ISO 286 edisi 2010 belum dibuka langsung.

## Simulasi

Bukan hasil part nyata. Part baru, 30 suaian, 3 pembacaan per part. Yakin berarti keyakinan minimal 80%.

| Alat | Pasangan | Teratas benar | Masuk 3 besar | Benar saat yakin |
| --- | --- | --- | --- | --- |
| Mikrometer | 1 | 54% | 94% | >99% |
| Mikrometer | 5 | 89% | >99% | 99% |
| Jangka sorong | 1 | 30% | 62% | >99% |
| Jangka sorong | 5 | 44% | 72% | >99% |

Kalau suaian aslinya tidak ada di daftar, jawabannya bisa yakin tapi salah: 3% kasus dengan 1 pasangan dan 15% dengan 5 pasangan (mikrometer).

## Data ukur dari makalah

20 pasangan suaian sesak dari dua makalah: *Analysis of Interference-Fit Joints* (Applied Sciences, 2021) dan *Effects of Ultrasonic Oscillation on Shrink-Fitted Assembly* (Journal of Machine Engineering, 2024). Dihitung satu per satu, ukuran nominalnya benar di 20 dari 20 pasangan, dan suaian yang ditulis makalah masuk 3 kandidat di 20 dari 20. Data ukurnya tidak disertakan di repo ini.

## Masih anggapan

- Semua suaian di daftar dianggap sama sering dipakai.
- Peluang awal di luar daftar 30%.
- Ukuran bulat dan ukuran umum dianggap lebih mungkin.
- Aus dianggap merata sampai batas yang diisi.
- Error telescopic gauge dan small hole gauge diambil dari angka umum di bengkel, bukan data pabrik.
- Belum dihitung: part lonjong, tirus, dan suhu.
