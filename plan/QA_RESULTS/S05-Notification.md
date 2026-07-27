# QA S05 — Notification
Tanggal: 2026-07-28 · Device: 127.0.0.1:16384 · Build: 3cb9415

## Ringkasan
Lolos dengan catatan — 2 temuan (0 tinggi, 1 sedang, 1 rendah)

## Perbandingan Figma (`Home/Notification.png`)
| Elemen | Figma | Aplikasi | Sesuai? |
|---|---|---|---|
| Header back + "Notification" + ikon chat | ada | ada (tombol bulat, ikon chat filled + dot) | ya |
| Kartu notifikasi | judul, isi, tanggal | judul, nama, kategori, tanggal, badge status | superset (terdokumentasi) |
| Filter chip | tidak ada | ada (Semua/Upcoming/Ongoing/Canceled) | superset (terdokumentasi) |

## Uji fungsional
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Tap kartu notifikasi | buka detail booking (shell baru) | membuka Training History lama, tampil kosong | **tidak** |
| Badge bell di Home | update saat notif baru | ya | ya |

## Temuan
### T1 — Tap notifikasi masih menuju layar lama `/trainer/history` [sedang]
Reproduksi: Home → bell → tap kartu "Booking Baru — Konfirmasi Diperlukan".
Diharapkan: `goToBookingDetail()` → `booking-detail/[bookingId]`.
Aktual: `router.push({pathname:"/trainer/history", params:{openBookingId}})`; pada akun test layar itu kosong sehingga user tidak melihat apa pun.
Dugaan lokasi: `app/trainer/notification/index.tsx:320-324`

### T2 — Chip "Semua" tidak ikut i18n [rendah]
Mode EN: chip pertama tetap "Semua", chip lain English. (Notification memang belum di-i18n — bagian S28.)

## Status perbaikan (28 Jul 2026)
Temuan tinggi & sedang di laporan ini sudah diperbaiki dan diverifikasi live di device. Temuan rendah belum diperbaiki.
