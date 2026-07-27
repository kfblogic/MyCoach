# QA S04 — Block Time / Pause New Bookings / Vacation Mode
Tanggal: 2026-07-28 · Device: 127.0.0.1:16384 · Build: 3cb9415

## Ringkasan
Lolos dengan catatan — 3 temuan (0 tinggi, 1 sedang, 2 rendah)

## Perbandingan Figma (`Home/Block Time.png`, `Pause New Bookings.png`, `Vacation Mode.png`)
| Elemen | Figma | Aplikasi | Sesuai? |
|---|---|---|---|
| Judul + tombol X | ada | ada | ya |
| Block Time: label waktu | **"Start Time" DAN "End Time"** | hanya "Start Time" | tidak |
| Time field | kotak berisi (bg lebih terang) | kotak nyaris tak terlihat (kontras rendah) | sebagian |
| Reason chip Break/Travel/Personal | ada, terpilih border gold | sama | ya |
| Notes | kotak input, placeholder di dalam kotak | placeholder tampak melayang tanpa kotak | sebagian |
| Cancel outline + Confirm solid | ada | ada | ya |
| Pause: chip 1 Hour/Today/Until Tomorrow/Custom | ada | ada | ya |

## Uji fungsional
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Pilih chip Reason | chip aktif border gold | ya | ya |
| Isi Notes | teks masuk ke field | ya | ya |
| Confirm (Pause 1 Hour) | tersimpan ke `trainer_schedule_blocks` | alert "Berhasil — Pengaturan jadwal disimpan" | ya |
| Efek ke slot booking customer | belum di-enforce (deviasi diketahui) | slot customer tetap penuh 08:00–22:00 | sesuai dokumentasi |

## Temuan
### T1 — Label "End Time" hilang [rendah]
Hanya satu label dirender untuk baris berisi dua field waktu.
Dugaan lokasi: `components/trainer/ScheduleBlockModal.tsx:133`

### T2 — Kontras input terlalu rendah [rendah]
`colors.input` di dark theme hampir sama dengan background modal, sehingga field Notes/waktu tampak tanpa kotak (Figma jelas berkotak).
Dugaan lokasi: `components/trainer/ScheduleBlockModal.tsx:135,231-238`

### T3 — Block yang sudah dibuat tidak bisa dilihat/dibatalkan [sedang]
Row tersimpan tapi tidak ada daftar block aktif; tidak ada cara mengakhiri lebih awal.

## Tidak bisa dites
| Item | Alasan |
|---|---|
| Enforcement block ke slot booking | memang belum diimplementasi |

## Status perbaikan (28 Jul 2026)
Temuan tinggi & sedang di laporan ini sudah diperbaiki dan diverifikasi live di device. Temuan rendah belum diperbaiki.
