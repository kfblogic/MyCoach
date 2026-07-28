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

## Status ringkas (per 29 Jul 2026)

Semua section selesai **kecuali S31**. S1/S2 sudah lolos (S1 sempat 2 bug tinggi, sudah diperbaiki +
diverifikasi 2× sukses berturut-turut). Total 25 commit lokal belum di-push ke origin.

## Rencana langkah selanjutnya — S31 Sign Up wizard (trainer, akun Google baru)

Satu-satunya section QA trainer yang tersisa. Wajib akun Google **yang belum pernah daftar di MyCoach**
(existing account akan gagal — sistem akan mendeteksinya sebagai user lama, bukan alur sign-up).

**Kenapa sekarang lebih aman dari sebelumnya**: perbaikan S1 (`callback.tsx` no-op di native) berlaku untuk
SEMUA layar OAuth, termasuk `app/(auth)/signup/trainer-quiz.tsx` — race dua-handler yang bikin Sign In macet
seharusnya juga tidak muncul lagi di wizard ini. Tetap perlu diverifikasi karena belum pernah dicoba langsung.

**Device**: `127.0.0.1:16384` (MuMu, trainer) — perlu logout dulu dari akun VEXORA (data VEXORA aman, tidak
terhapus, tinggal login lagi nanti kalau perlu lanjut QA trainer yang lain).

**Alur yang diuji** (`app/(auth)/signup/trainer-quiz.tsx`, acuan `Figma_Trainer/Sign Up/*.png`):
1. Select Sign Up (`signup/role.tsx`) → tap kartu **COACH**.
2. OAuth-gate → "Sign Up with Google" → pilih **akun Google baru** kamu.
3. Wizard 4 step: (1) Let's Get To Know You — nama/tanggal lahir/gender/lokasi (tanpa email), (2) Add Your
   Profile Photo — kamera/galeri, (3) Build Your Coaching Profile — bio/pengalaman, (4) Showcase Your
   Certifications — Yes/No + upload sertifikat.
4. Create PIN (2 layar: buat + konfirmasi).
5. "Coach Profile Ready" (screen sukses, belum pernah diverifikasi live).

**Yang perlu dicek eksplisit**: tidak ada hang di layar manapun setelah OAuth selesai (fix S1), wizard step
demi step sesuai Figma, PIN baru bisa dipakai buat login berikutnya, akun baru muncul dengan role=trainer +
status verifikasi `empty`/`pending` yang benar di DB setelah selesai.

## Template prompt sesi berikutnya (salin-tempel)

```
Live testing S31: Sign Up wizard trainer (akun Google baru).

Device: 127.0.0.1:16384 (MuMu, 900x1600) — logout dulu dari akun VEXORA (data aman, tinggal login lagi nanti).
Akun uji: Google baru milik user (belum pernah daftar di MyCoach) — user pegang device untuk tap OAuth,
Sign In Google sebelumnya terbukti bisa full diotomasi lewat adb tanpa biometric/2FA, jadi coba tap otomatis
dulu sebelum minta user tap manual.
Laporan sebelumnya: plan/QA_RESULTS/S01-Sign-In-Google-OAuth.md (2 bug macet/salah-arah yang sudah diperbaiki
di sini — perbaikannya berlaku juga untuk wizard ini karena sama-sama lewat callback.tsx yang sudah di-fix).

Alur: Select Sign Up -> tap kartu COACH -> Sign Up with Google -> pilih akun baru -> wizard 4 step
(Tell Us About Yourself -> Add Profile Photo -> Build Coaching Profile -> Showcase Certifications)
-> Create PIN (buat + konfirmasi) -> layar "Coach Profile Ready".

Cek eksplisit: tidak ada hang setelah OAuth (verifikasi fix S1 berlaku di jalur ini juga), tiap step
step cocok Figma_Trainer/Sign Up/*.png, PIN baru bisa dipakai login ulang, dan setelah selesai query DB
untuk pastikan profiles.role='trainer' + baris verifications status empty/pending kebuat benar.

Output: tabel perbandingan Figma, tabel uji fungsional, daftar temuan (severity + reproduksi + screenshot),
daftar yang tidak bisa dites (mis. WhatsApp OTP — BLOCKED, provider belum ada, sudah didokumentasikan).

Catatan lingkungan (jangan diulang sebagai bug):
- `adb shell input text` yang mengandung dua huruf "r" memicu reload dev-menu RN di MuMu; pakai `%s` untuk spasi.
- `keyevent 111` (ESC) menutup layar, bukan keyboard.
- Deep link manual: `adb shell am start -a android.intent.action.VIEW -d "my-coach://trainer/<route>"`.
- Trainer approved di DB semuanya >15 km dari lokasi gym customer test — tidak relevan untuk S31.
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
