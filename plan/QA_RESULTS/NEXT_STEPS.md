# Rencana lanjutan QA Live Testing Trainer (setelah batch 1)

Status batch 1: S03, S04, S05, S06, S07 (parsial), S09 (parsial), S18, S19, S20 (parsial), S22 selesai dites.
Semua temuan tinggi, sedang, dan rendah dari batch 1 **sudah diperbaiki** + chat push notification diperbaiki (lihat context.md).

## Data yang sudah tersedia sekarang
| Data | Status |
|---|---|
| Booking Active 2 sesi (29 & 30 Jul 2026 10:00), Gym, Single | ada — sesi 1 `upcoming`, sesi 2 `pending_confirmation` |
| Session plan sesi 1 | ada ("Latihan-dada-bahu") |
| Percakapan chat trainer↔customer berisi pesan | ada |
| Booking completed / cancelled / in_progress | **belum** |
| Saldo trainer > 0 | **belum** (Rp0) |
| Rating trainer | tidak mungkin (UI submit review customer belum dibangun) |

## Urutan sesi berikutnya (1 section per sesi, laporan ke `plan/QA_RESULTS/S{nn}-*.md`)

### ~~S20 lanjutan + S24~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S20-S24-Start-Finish-ShareNotes.md`.
Confirm/Start/Finish/Share Notes semua lolos. 2 temuan tinggi terbuka: notifikasi `session_note_shared` ditolak CHECK constraint,
dan customer bisa melihat trainer belum terverifikasi (RLS `verifications` menutup filter). Reject sesi baru diuji sampai dialog konfirmasi.

### ~~S21 Health Assessment~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S21-Health-Assessment.md`. Wizard 5 step, penyimpanan 5 section, dan summary read-only semua lolos.
Aturan **1 `in_progress` per trainer** akhirnya terbukti di sini (ditolak saat mencoba memulai sesi booking lain).
Sisa temuan hanya rendah (Secondary Goal boleh sama dengan Primary, klaim "pre-filled" tidak terbukti, tidak ada validasi wajib-isi).

### ~~S23 Attachments + S26 Completed/Final Evaluation~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S23-S26-Attachments-Final-Evaluation.md`.
Upload foto, viewer full-screen, rollup Attachments, dan form Final Evaluation semua berfungsi.
**2 temuan tinggi baru**: (a) customer tidak bisa mengonfirmasi sesi ke-2 booking multi-sesi
(feedback di-dedupe per booking) sehingga booking tidak pernah selesai penuh; (b) layar History trainer
tidak punya entry point sama sekali, sehingga Final Evaluation & grid foto sesi selesai tidak terjangkau
(uji dilakukan lewat deep link).

### ~~S25 Reschedule dan S27 Cancelled~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S25-S27-Reschedule-Cancelled.md`. Reschedule ternyata **tidak bisa dipakai sama sekali**
(3 bug: sesi pertama tanpa tombol aksi, tombol Reschedule melempar trainer ke layar login karena guard route customer,
draft tidak terbaca saat kembali) — ketiganya diperbaiki dan alurnya sekarang lolos penuh sampai Confirm Reschedule.
S27 Cancelled lolos tanpa perbaikan. Sisa temuan rendah: "For - People", redbox fetch sekali saat cancel,
booking-detail tidak auto-refresh setelah cancel.

### ~~Blok B: S10 Availability, S11 Certificate, S13 Bank Account, S14 Balance/Withdraw, S15 Help/Privacy/Ratings/Videos~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S10-S15-Blok-B.md`. Semua alur utama lolos (durasi sesi tersimpan, sertifikat ter-upload,
bank tersimpan lewat PIN, withdraw sampai layar sukses + tercatat di DB).
**PIN akun uji direset ke `123456`** — hash lama tercatat di laporan kalau mau dikembalikan.
Temuan sedang: My Ratings baca tabel yang tidak pernah diisi (rating asli ada di `training_feedbacks`),
dialog PIN Bank Account masih keypad custom, saldo tidak ikut pull-to-refresh, Service Fee cuma kosmetik.

### ~~S16/S17 (Chat & Calendar re-verify) + S28 i18n sweep~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S16-S17-S28-Chat-Calendar-i18n.md`. Chat & Calendar lolos tanpa perbaikan.
4 temuan i18n **sudah diperbaiki** (sesi yang sama): Service Setting & Balance/Withdraw penuh diterjemahkan
(termasuk seluruh alur Payment Details/PIN/success), badge notifikasi tidak lagi menampilkan enum mentah
(`PENDING_CONFIRM_REMINDER` → "PERLU KONFIRMASI"), "For 1 People" → "Untuk 1 Orang" (jamak benar),
"Deactivate Account"/"Logout" ikut kamus. Bonus: `BackHeader` dapat `flexShrink`+`numberOfLines` pada judul
karena string Indonesia yang lebih panjang sempat menimpa tombol kanan header (ditemukan & diperbaiki saat verifikasi).

### ~~S29 pull-to-refresh sweep + S30 realtime 2 device~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S29-S30-Refresh-Realtime.md`. S29: tidak ada temuan baru, rollout sebelumnya masih utuh
dan layar-layar baru hari ini (Balance, Bank Account, Ratings, booking-detail, Certificate) sudah ikut pola yang sama.
S30: booking confirm trainer→customer sampai **realtime tanpa refresh** (diverifikasi live); chat dua arah sudah
diverifikasi di S16. **1 temuan sedang baru**: booking dengan payment macet ditampilkan "Dibatalkan" ke CUSTOMER
padahal sesinya masih aktif/bisa dikonfirmasi trainer — pola sama dengan temuan reklasifikasi status di sisi trainer
(`useTrainerBookingsRealtime.ts`), sekarang terkonfirmasi juga ada di `hooks/useBookingsRealtime.ts` (customer).

### ~~S2 PIN success screen~~ — SELESAI 28 Jul 2026
Laporan: `plan/QA_RESULTS/S02-PIN-Success-Screen.md`. Karena PIN VEXORA sudah diketahui (`123456`, direset sesi Blok B),
S2 ternyata **tidak butuh OAuth/tap manual** — layar "PIN CHANGED SUCCESSFULLY" yang belum pernah diverifikasi live
sekarang terbukti benar persis Figma. Tidak ada temuan.

### ~~S1 Sign In (Google OAuth)~~ — SELESAI 28 Jul 2026, **2 temuan TINGGI ditemukan, belum diperbaiki**
Laporan: `plan/QA_RESULTS/S01-Sign-In-Google-OAuth.md`. Diuji live (user pegang device fisik, dipandu tap
Google OAuth) dengan akun customer aktif (`arukakyuza@gmail.com`).
1. Percobaan pertama **macet permanen** 4+ menit di "Menyelesaikan sesi login…" — dikonfirmasi lewat Supabase
   Auth logs bahwa hang terjadi di sisi client (kemungkinan besar race 2 handler OAuth-completion independen:
   `sign-in/index.tsx` inline vs `app/(auth)/callback.tsx` deep-link listener global, keduanya memproses URL
   callback yang sama). Tidak ada tombol Cancel/Retry — satu-satunya jalan keluar force-close app.
2. Percobaan kedua **berhasil login tapi salah arah**: existing customer aktif dilempar ke wizard registrasi
   ("TELL US ABOUT YOURSELF") karena `routeByRole()` di `sign-in/index.tsx` mensyaratkan `profiles.birth_date`
   terisi — kolom itu `null` untuk akun ini (walau akun sudah dipakai aktif sepanjang hari), sehingga **setiap**
   sign in akan selalu ke wizard, bukan dashboard.

Belum diperbaiki — laporan berisi rekomendasi perbaikan, menunggu keputusan user.

### Sisa: S31 (Sign Up wizard, akun Google baru)

## Rencana setelah S23/S26 (urutan yang disarankan)

**Langkah 1 — perbaiki 2 temuan tinggi dulu** (keduanya memblokir alur, bukan sekadar kosmetik):
1. Feedback/konfirmasi selesai per-sesi (`app/customer/feedback/index.tsx`) — kunci `training_feedbacks` per
   (booking, tanggal, jam) atau pisahkan aksi "konfirmasi selesai" dari "beri feedback". Tanpa ini booking
   multi-sesi tidak akan pernah `completed`, dan S25/S27 berikutnya juga akan terhambat.
2. Entry point evaluasi akhir & foto sesi selesai — paling murah: taruh chip "Isi/Lihat Evaluasi Akhir" dan
   "Lihat Foto Sesi" di tab Attachments `app/trainer/booking-detail/[bookingId].tsx` (rollup-nya sudah di sana),
   sekalian perbaiki Coach Notes supaya menggabungkan semua sesi. Setelah itu putuskan nasib
   `app/trainer/history/index.tsx`: dihidupkan lagi entry point-nya, atau di-pensiun seperti `schedule/index.tsx`.

**Langkah 2 — lanjut QA**: S25 Reschedule → S27 Cancelled → Blok B (S10 Availability, S11 Certificate,
S13 Bank Account, S14 Balance/Withdraw, S15 Help/Privacy/Ratings/Videos) → S28 i18n sweep → S29 pull-to-refresh
sweep → S30 realtime 2 device → S01/S02/S31 (OAuth manual, hati-hati lockout PIN).

## Template prompt sesi berikutnya (salin-tempel)

```
Perbaiki 2 temuan tinggi dari S23/S26, lalu lanjut live testing S25 (Reschedule) + S27 (Cancelled).

Device trainer: 127.0.0.1:16384 (MuMu, 900x1600) — akun VEXORA
Device customer: 192.168.18.159:34653 (SM-A217F, 720x1600) — akun 4IA07_Kevin Febrian
Laporan sebelumnya: plan/QA_RESULTS/S23-S26-Attachments-Final-Evaluation.md

Perbaikan dulu:
1. app/customer/feedback/index.tsx — cek feedback existing per (booking_id, date, time), bukan per booking.
   Verifikasi: booking 2 sesi, customer konfirmasi kedua sesi sampai booking benar-benar completed.
2. app/trainer/booking-detail/[bookingId].tsx tab Attachments — tambah chip "Isi/Lihat Evaluasi Akhir"
   (-> booking-evaluation/[bookingId]) dan "Lihat Foto Sesi" (SessionAttachmentsModal mode completed),
   plus perbaiki Coach Notes supaya menggabungkan feedback SEMUA sesi (sekarang cuma sesi pertama).

Lalu QA:
S25 Reschedule — sesi upcoming >=1 jam dari sekarang -> tombol Reschedule -> calendarsessions?mode=reschedule
                 -> kembali -> kartu strikethrough + Confirm Reschedule.
S27 Cancelled  — tolak/batalkan satu booking -> cek tab Cancelled + layar booking-cancelled/[bookingId].

Output: tabel perbandingan Figma, tabel uji fungsional, daftar temuan (severity + reproduksi + screenshot),
daftar yang tidak bisa dites.

Catatan lingkungan (jangan diulang sebagai bug):
- `adb shell input text` yang mengandung dua huruf "r" memicu reload dev-menu RN di MuMu; pakai `%s` untuk spasi.
- `keyevent 111` (ESC) menutup layar, bukan keyboard — jangan dipakai untuk menutup keyboard di atas modal.
- Deep link manual: `adb shell am start -a android.intent.action.VIEW -d "my-coach://trainer/<route>"`.
- Data seed QA yang masih ada: 3 booking bertanda "QA seed ..." milik trainer VEXORA (28 Jul 05:00/07:00, 09:00, 11:00).
- Trainer approved di DB semuanya >15 km dari lokasi gym customer, jadi daftar coach customer memang kosong.
```

## Hal yang perlu keputusan user sebelum lanjut
1. ~~Notifikasi aplikasi di device customer OFF~~ — dicek ulang 28 Jul: "Show notifications" sudah ON di device customer.
2. **Slug Pakasir sudah diganti ke `vex-technology`** — `create-pakasir-payment` (sudah dari sebelumnya) dan `pakasir-webhook` (deploy v5, 28 Jul).
   `create-pakasir-package-payment` sudah diubah di repo tapi **belum di-deploy**. Alur bayar sampai lunas masih belum diuji end-to-end.
3. **Saldo trainer** perlu di-seed manual lewat Supabase untuk menguji Balance/Withdraw (S14).
4. ~~Bug input chat tertimpa navigation bar~~ — sudah diperbaiki 28 Jul (`ChatInput` tidak memakai prop `insetsBottom`).
5. ~~2 temuan tinggi dari S20/S24~~ — **sudah diperbaiki 28 Jul**:
   - `notifications_type_check` sekarang mengizinkan `session_note_shared` (migration `notifications_allow_session_note_shared`), dan error insert notifikasi tidak lagi ditelan.
   - View baru `trainer_verification_status` (user_id + status saja) dipakai `useTrainerRealtime`, dan filternya jadi **fail-closed**. Diverifikasi di device: trainer tanpa verifikasi tidak lagi muncul di daftar coach customer.
6. **Data seed QA masih ada di DB** — 3 booking bertanda `QA seed …` milik trainer VEXORA (sesi 28 Jul 05:00/07:00, 09:00, 11:00). Sengaja dibiarkan untuk S23/S25/S26; hapus kalau mengganggu.
