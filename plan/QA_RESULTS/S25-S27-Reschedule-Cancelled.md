# S25 Reschedule + S27 Cancelled (termasuk perbaikan 2 temuan tinggi S23/S26)

Tanggal uji: 28 Jul 2026, 04:45–05:45 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA
Device customer: `192.168.18.159:34653` (SM-A217F) — akun 4IA07_Kevin Febrian
Acuan Figma: `Figma_Trainer/Bookings/Active Bookings/{Reschedule Bookings,Reschedule Confirm}.png`, `Bookings/Cancelled.png`

## Bagian 1 — verifikasi perbaikan temuan tinggi S23/S26

| Perbaikan | Verifikasi |
|---|---|
| Konfirmasi selesai per sesi (`training_feedbacks.session_date/session_time` + unique index) | ✅ booking 2 sesi: sesi 14:00 dikonfirmasi, lalu **sesi 16:00 terbuka normal** (sebelumnya terkunci "Feedback already submitted"). DB: kedua sesi `completed` + `confirmed_at` |
| Chip "Session Photos" & "Isi/Lihat Evaluasi Akhir" di tab Attachments | ✅ tampil; label otomatis "View Final Evaluation" karena evaluasi sudah disubmit |
| Grid foto mode `completed` terjangkau | ✅ 2 foto tampil, "Unduh Semua" → "2 foto tersimpan di folder aplikasi", "Bagikan" tersedia |
| Coach Notes rollup semua sesi | ✅ menampilkan "sesi" **dan** "mantap" (sebelumnya hanya sesi pertama) |

## Bagian 2 — S25 Reschedule

Ditemukan **3 bug yang membuat fitur ini tidak bisa dipakai sama sekali**; semuanya diperbaiki lalu diuji ulang.

### #1 — TINGGI (diperbaiki): sesi upcoming pertama tidak punya tombol aksi apa pun

`app/trainer/booking-detail/[bookingId].tsx` merender Batalkan/Reschedule hanya jika
`st === "upcoming" && !isFirstActive`. Karena tombol Start baru muncul saat status `ongoing`,
sesi `upcoming` yang berada di urutan pertama — termasuk **semua booking 1 sesi** — tidak
menampilkan tombol apa pun. Syarat `!isFirstActive` dihapus.

### #2 — TINGGI (diperbaiki): tombol Reschedule melempar trainer ke layar login

`doRescheduleSession` push ke `/customer/booking/calendarsessions`, sedangkan seluruh route
`/customer` dijaga `<Protected requiredRole="customer" redirectOnDeny="/login">`
(`app/customer/_layout.tsx`). Trainer selalu ditolak dan di-`replace` ke `/login` — layar login lama
yang sudah berstatus dead code. Efeknya trainer terlihat seperti "ter-logout" setiap menekan Reschedule.
Berlaku juga untuk jalur lama di `app/trainer/history/index.tsx`.

Perbaikan: route baru `app/trainer/reschedule-calendar.tsx` yang me-render ulang komponen yang sama
di bawah layout trainer; kedua pemanggil diarahkan ke sana.

### #3 — SEDANG (diperbaiki): draft reschedule tidak terbaca setelah kembali

`hooks/trainer/useRescheduleDraft` membaca AsyncStorage hanya lewat `useEffect` saat mount. Layar
booking-detail tidak di-mount ulang saat kembali dari layar pemilihan jadwal, jadi kartu
"Confirm Reschedule" tidak pernah muncul. Diganti `useFocusEffect`.

### Hasil uji setelah perbaikan

| Uji | Hasil |
|---|---|
| Tombol Reschedule pada sesi upcoming | ✅ |
| Layar "Reschedule Jadwal" terbuka (bukan login) | ✅ kalender + slot jam dari `trainer_availability` |
| Pilih 30 Jul 12:00 → Tambah Sesi → Simpan & Kembali | ✅ "Jadwal reschedule tersimpan. Lanjutkan 'Confirm Reschedule' di halaman sebelumnya." |
| Badge "Rescheduling Confirmation" + CTA Start disabled | ✅ |
| Kartu sesi: tanggal lama dicoret + tanggal baru + tombol Confirm | ✅ persis Figma "Reschedule Confirm" |
| Confirm → sesi pindah ke jadwal baru | ✅ "Reschedule berhasil dikonfirmasi", DB `2026-07-30 12:00` |

## Bagian 3 — S27 Cancelled

| Uji | Hasil |
|---|---|
| Tombol Batalkan + dialog konfirmasi | ✅ "Batalkan sesi 2026-07-30 pukul 12:00?" |
| Sesi jadi `cancelled` di DB | ✅ |
| Alert "Sesi Dibatalkan — Customer sudah diberitahu" | ✅ |
| Booking pindah ke tab **Cancelled** | ✅ |
| Layar `booking-cancelled/[bookingId]` | ✅ badge Cancelled, address, kategori + durasi 60 m, "Session 1 — July 30, 2026 12.00", Total |

## Temuan tersisa

### #4 — RENDAH: jumlah peserta tampil "-" di layar booking cancelled

Baris tipe booking menampilkan "Single · For - People" ketika `bookings.members` kosong; seharusnya
"For 1 People" untuk booking Single (layar booking-detail menampilkannya dengan benar).

### #5 — RENDAH: redbox saat menekan Batalkan

Muncul sekali: `Failed to construct 'Response': The status provided (0) is outside the range [200, 599]`
(`whatwg-fetch`). Pembatalan sesi tetap tersimpan dan alert sukses tetap muncul, jadi ini kemungkinan
kegagalan request sampingan (notifikasi) yang tidak ditangani — muncul setelah emulator baru reboot,
belum bisa direproduksi ulang.

### #6 — RENDAH: booking-detail tidak menyegarkan dirinya setelah sesi dibatalkan

Setelah alert "Sesi Dibatalkan", kartu sesi masih menampilkan tombol Batalkan/Reschedule sampai layar
ditinggalkan dan dibuka lagi.

## Catatan lingkungan

Emulator MuMu sempat freeze total di tengah sesi (screencap membeku di frame launcher walau
`dumpsys window` melaporkan app fokus). Butuh `adb reboot` + `adb reverse tcp:8081 tcp:8081` agar dev
client tersambung lagi ke Metro. Bukan bug aplikasi.
