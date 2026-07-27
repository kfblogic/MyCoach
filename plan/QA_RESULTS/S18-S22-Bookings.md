# QA S18/S19/S20/S22 — Bookings list, Booking Detail, Confirm, Session Plan — PARSIAL
Tanggal: 2026-07-28 · Device trainer: 127.0.0.1:16384 · Device customer: 192.168.18.159:34653 · Build: 3cb9415

## Data seed yang dibuat
Booking baru dari device customer (4IA07_Kevin Febrian) ke VEXORA:
kategori Gym, Single, 2 sesi (2026-07-29 10:00 & 2026-07-30 10:00), lokasi "Sudirman Gym Center", total Rp320.000.
Pembayaran **tidak diselesaikan** (halaman Pakasir kena Cloudflare challenge → app menampilkan "Halaman pembayaran error"), namun booking tetap terbuat dan muncul di sisi trainer.

## S18 — Bookings list (`Bookings/Bookings/Active.png`)
| Elemen | Figma | Aplikasi | Sesuai? |
|---|---|---|---|
| Judul "BOOKINGS" + pill Active/Completed/Cancelled | ada | ada | ya |
| Kartu: avatar + nama | ada | ada | ya |
| Kategori berwarna + ikon | ada | ada (Gym hijau) | ya |
| Badge Single/Couple/Group | ada | "Single" | ya |
| Next Session + tanggal | ada | ada | ya |
| Badge "Booking Confirmation" | ada | ada | ya |
| Progress "Session 0/2" | ada | ada | ya |
| Empty state | — | "No bookings here yet." | ya |

Realtime: kartu muncul di tab Bookings **tanpa refresh manual** setelah customer checkout. OK.

## S19 — Booking Detail (`Active Bookings/Detail.png`, `Session Plan.png`)
| Elemen | Figma | Aplikasi | Sesuai? |
|---|---|---|---|
| Back arrow saja (tanpa judul) | ada | ada | ya |
| Badge status + progress "Session 0/2" | ada | ada | ya |
| Address card + Get Direction | ada | ada | ya |
| Pill tab Detail/Session/Attachments | ada | ada | ya |
| Detail: kategori + durasi + Single/For N People + peserta | ada | ada | ya |
| Detail: Total | ada | Rp 320.000 | ya |
| Bottom bar | Chat + CTA kontekstual | hanya "Chat" (belum ada sesi siap mulai) | sesuai kondisi |

## S20 — Confirm/Reject sesi
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Tab Session pada booking `pending_confirmation` | tiap sesi punya Reject + Confirm | ya | ya |
| Tap Confirm sesi 1 | status → upcoming, customer dinotifikasi | alert "Sesi Dikonfirmasi — Customer diberitahu", baris berubah jadi mode plan | ya |
| Home Upcoming Sessions | terisi sesi terkonfirmasi | terisi otomatis (realtime) | ya |

Belum diuji: Reject, Start Session (perlu sesi ≤ jam mulai), aturan 1 `in_progress` per trainer, urut waktu.

## S22 — Session Plan (`Bookings/Add Session Plan.png`)
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Tap ikon pensil di baris sesi | modal "Add Session Plan" berisi semua sesi booking | ya (2 kartu tanggal + textarea) | ya |
| Isi plan sesi 1 → Submit | tersimpan, tampil inline di baris sesi | ya ("Latihan-dada-bahu" tampil di bawah tanggal) | ya |
| Copy modal | sesuai Figma | sesuai ("A session plan is required before starting…") | ya |

## Temuan
### T1 — Badge tetap "Booking Confirmation" walau sebagian sesi sudah dikonfirmasi [rendah]
Setelah sesi 1 dikonfirmasi (sesi 2 masih pending), badge merah "Booking Confirmation" tidak berubah dan progress tetap 0/2 (progress memang menghitung sesi selesai, bukan terkonfirmasi — tapi kombinasinya membingungkan).

### T2 — String belum di-i18n di tab Session [rendah]
"Belum ada rencana sesi." tampil saat mode bahasa EN.

## Catatan lingkungan (bukan bug aplikasi)
- `adb shell input text` yang mengandung dua huruf "r" memicu shortcut dev-menu React Native (reload JS) di emulator MuMu — layar tampak blank sesaat. Gunakan teks tanpa "r" ganda saat mengisi field lewat adb.
- Tombol back fisik di layar blank hasil reload akan keluar dari aplikasi.

## Tidak bisa dites
| Item | Alasan |
|---|---|
| Pembayaran sampai lunas | halaman Pakasir kena Cloudflare "Verifying…" di device customer |
| Tab Attachments, Finish Session, Share Notes, Health Assessment, Reschedule, Completed/Cancelled | butuh sesi berjalan/selesai/dibatalkan — lanjutan sesi berikutnya |
