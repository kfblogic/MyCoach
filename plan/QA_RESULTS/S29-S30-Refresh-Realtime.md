# S29 Pull-to-refresh sweep + S30 Realtime 2 device

Tanggal uji: 28 Jul 2026, 07:38–08:02 WIB
Device trainer: `127.0.0.1:16384` (MuMu) — akun VEXORA
Device customer: `192.168.18.159:34653` (SM-A217F) — akun 4IA07_Kevin Febrian

## Metodologi S29

1. **Audit statis**: `grep -rL RefreshControl` di semua file route `app/trainer/**` dan `app/customer/**`, dibandingkan dengan daftar pengecualian yang sudah didokumentasikan di `context.md` ("Pull-to-Refresh — rollout ke SEMUA halaman").
2. **Spot-check live**: pull-gesture di beberapa layar untuk memastikan `RefreshControl` benar-benar terpasang ke fungsi reload yang nyata (bukan cuma prop dekoratif), termasuk layar yang baru disentuh sesi-sesi sebelumnya hari ini (Balance, Bank Account, Ratings, booking-detail).

## Hasil audit statis

Semua file yang **tidak** punya `RefreshControl` cocok dengan salah satu pengecualian yang sudah didokumentasikan: form checkout/wizard, layar PIN/password, chatroom (bukan chat list), Verify hub, form upload/edit, layar toggle tunggal (Language), atau route wrapper yang men-delegate ke komponen shared yang sudah punya `RefreshControl` sendiri (`app/trainer/profile/index.tsx` → `ProfileScreen.tsx`, `app/trainer/message/TrainerChatList.tsx` → `ChatListScreen.tsx`, `app/trainer/FAQ/index.tsx` → `FAQScreen.tsx`). Tidak ditemukan layar list/detail yang seharusnya punya pull-to-refresh tapi tidak punya.

Sisi customer sama — semua yang tidak punya `RefreshControl` cocok pengecualian yang sudah tercatat (form checkout `booking/index.tsx`/`index2.tsx`, `health-questionnaire.tsx`, `invite-members.tsx`, `package-session/index.tsx`; form `feedback/index.tsx`; PIN/password; verify; chatroom; `laungage/index.tsx` toggle tunggal; `profile/edit.tsx` form edit; `location-picker` peta live).

## Hasil spot-check live

| Layar | Hasil |
|---|---|
| Certificate (trainer) | ✅ spinner tertangkap mid-refresh, daftar sertifikat ("screen", "QA Cert") tetap benar setelah reload |
| Balance/Withdraw (trainer) | ✅ sudah diverifikasi di sesi Blok B — saldo Rp0→Rp75.000 lewat pull-to-refresh setelah `total_points` diubah manual |
| Home (customer) | ✅ spinner tertangkap mid-refresh |
| Members, Bookings, Calendar, Ratings (trainer) | ✅ diverifikasi via kode — `refreshing`/`onRefresh` terhubung ke `reload()` hook yang sama dengan yang dipanggil `useEffect` awal |

**Kesimpulan S29**: rollout pull-to-refresh dari sesi-sesi sebelumnya masih utuh, dan seluruh layar baru yang disentuh hari ini (Balance, Bank Account, Ratings, booking-detail, Certificate) sudah ikut pola yang sama. Tidak ada temuan baru.

## S30 — Realtime 2 device

### Booking confirm (trainer → customer)

Booking baru di-seed (`6588ecd8…`, sesi 31 Jul 10:00, `pending_confirmation`, **tanpa** baris `payments` supaya tidak kena reklasifikasi status pending-payment). Customer membuka Activity Gym → badge **"Menunggu Konfirmasi Trainer"** tampil. Tanpa menyentuh device customer sama sekali, trainer membuka booking lewat deep link dan menekan **Konfirmasi**.

**Hasil: badge di device customer berubah jadi "Dikonfirmasi — Terjadwal" tanpa pull-to-refresh maupun reopen aplikasi** — realtime Postgres changes untuk tabel `bookings` sampai ke customer dengan benar.

### Chat dua arah

Sudah diverifikasi penuh di sesi S16 hari ini (`plan/QA_RESULTS/S16-S17-S28-Chat-Calendar-i18n.md`): pesan trainer→customer dan customer→trainer masuk realtime ke chatroom dan chat list (badge unread ikut naik) tanpa refresh, plus push notification terkirim. Tidak diulang di sini.

## Temuan

### #1 — SEDANG: booking dengan pembayaran macet ditampilkan "Dibatalkan" ke CUSTOMER, padahal sesinya masih aktif

Ditemukan saat menavigasi Activity Gym customer untuk mencari sesi `pending_confirmation` yang sudah ada sejak awal sesi QA (booking `a56a3ef4`, sesi 29 & 30 Jul). Kartu rollup booking menampilkan badge **"Dibatalkan"** (merah), padahal:
- Sesi individual di dalamnya benar: "1. 29 Jul • Terjadwal" (hijau), "2. 30 Jul • Menunggu Konfirmasi" (oranye) — **tidak ada satupun sesi yang benar-benar batal**.
- Trainer masih bisa mengonfirmasi/memulai sesi ini seperti biasa dari sisi trainer (tidak ada indikasi cancelled di `bookings.sessions`).

Root cause: `hooks/useBookingsRealtime.ts` (dipakai `app/customer/activity/index.tsx`) mereklasifikasi booking `upcoming` menjadi `cancelled` bila ada baris `payments` dengan status pending yang sudah lebih dari 1 jam (`isExpired`). Booking ini punya baris payment `pending_payment` sejak `2026-07-28 02:15` (percobaan checkout asli yang gagal karena Cloudflare — lihat `NEXT_STEPS.md` poin #2), jadi >1 jam lalu → direklasifikasi.

**Ini pola yang sama dengan temuan #3 di `S20-S24-Start-Finish-ShareNotes.md`** (versi trainer, `useTrainerBookingsRealtime.ts`), tapi dampaknya **lebih parah di sisi customer**: seorang customer yang melihat badge "Dibatalkan" pada booking yang sesinya justru aktif dan bisa dikonfirmasi trainer akan mengira bookingnya hilang/gagal, padahal tidak. Kedua hook (`hooks/useBookingsRealtime.ts` untuk customer, `hooks/trainer/useTrainerBookingsRealtime.ts` untuk trainer) punya logic reklasifikasi yang identik dan perlu diperbaiki bersamaan — reklasifikasi UI-only ini tidak pernah mengubah `bookings.sessions` di database.

## Data seed tambahan

Booking `6588ecd8-3384-4609-b345-af2b650c16d5` (QA seed S30 realtime, 31 Jul 10:00, kini `upcoming` setelah dikonfirmasi) dibiarkan di DB.

## Catatan lingkungan

Device customer sempat menunjukkan panggilan telepon aktif + layar Settings saat mulai sesi ini (bukan aplikasi) — dikonfirmasi ke user sebelum melanjutkan interaksi, user menyatakan device aman disentuh.
