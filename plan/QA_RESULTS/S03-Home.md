# QA S03 — Home (trainer)
Tanggal: 2026-07-28 · Device: 127.0.0.1:16384 (MuMu, 900x1600) · Build: 3cb9415 · Akun: VEXORA (approved)

## Ringkasan
Lolos dengan catatan — 2 temuan (0 tinggi, 1 sedang, 1 rendah)

## Perbandingan Figma (`Home/Home.png`)
| Elemen | Figma | Aplikasi | Sesuai? | Catatan |
|---|---|---|---|---|
| Hero band + greeting + bell | ada | ada | ya | foto stand-in (deviasi terdokumentasi) |
| Banner verifikasi | tidak ada | ada (hijau "Account Verified") | deviasi disengaja | terdokumentasi di context.md |
| Balance / Total Members | ada | ada + icon badge | ya | |
| Block Time / Pause / Vacation | ada | ada | ya | glyph ikon Pause/Vacation beda (heroicons) |
| Upcoming Sessions | ada | ada (border ungu) | ya | empty-state "No upcoming sessions." |
| Promo banner carousel | ada | ada (2 banner + CTA) | ya | |
| Bottom tab | Home/Chat/Calendar/Bookings/Profile | Home/Chat/Calendar/Bookings/**Account** | beda label | rename terdokumentasi |

## Uji fungsional
| Aksi | Diharapkan | Aktual | OK? |
|---|---|---|---|
| Tap bell | buka Notification | buka Notification | ya |
| Tap Block Time / Pause / Vacation | buka ScheduleBlockModal | modal benar terbuka | ya |
| Realtime booking baru | Upcoming Sessions terisi tanpa refresh | terisi otomatis setelah sesi dikonfirmasi | ya |
| Badge bell | muncul saat ada notif baru | muncul (titik merah) | ya |
| Scroll penuh | semua konten terjangkau | ya | ya |

## Temuan
### T1 — Judul layar & label tab tidak konsisten [rendah]
Tab bar menulis "Account", judul layar Akun menulis "PROFILE"; Figma memakai "Profile" di keduanya.
Dugaan lokasi: `components/trainer/TrainerTabBar.tsx`, `components/ui/ProfileScreen.tsx`

### T2 — Status Pause/Vacation aktif tidak terlihat di Home [sedang]
Reproduksi: Home → Pause New Bookings → 1 Hour → Confirm → kembali ke Home.
Diharapkan: indikator status aktif + aksi batal. Aktual: tidak ada jejak apa pun di UI.
Dugaan lokasi: `app/trainer/index.tsx`, `components/trainer/ScheduleBlockModal.tsx`

## Tidak bisa dites
| Item | Alasan |
|---|---|
| Balance > 0 | saldo Rp0, belum di-seed |
| Total Members > 0 | booking baru belum berjalan/selesai |

## Status perbaikan (28 Jul 2026)
Temuan tinggi & sedang di laporan ini sudah diperbaiki dan diverifikasi live di device. Temuan rendah belum diperbaiki.
