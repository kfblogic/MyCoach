# QA Live Testing — Trainer Area (rancangan prompt per-section)

Dokumen ini **bukan** hasil testing. Ini rencana + template prompt untuk menjalankan live testing sisi trainer **satu section per sesi**, membandingkan aplikasi berjalan (device fisik via adb) dengan `Figma_Trainer/` (acuan utama) dan `plan/` (pendukung).

Aturan dasar:
- **Gambar Figma = acuan utama.** `plan/*.md` sering meleset dari gambar (sudah terbukti berkali-kali di folder Bookings) — dipakai hanya untuk memahami maksud field/aksi, bukan sebagai spek final.
- **Satu section per sesi.** Jangan gabung. Selesai satu section → laporkan → tunggu instruksi lanjut.
- **Deviasi yang sudah disengaja bukan bug.** Tiap section di bawah punya kolom "Deviasi diketahui" — jangan dilaporkan sebagai temuan baru.
- Temuan yang dilaporkan harus punya bukti screenshot + langkah reproduksi.

---

## 0. Prasyarat (dikerjakan sekali sebelum section manapun)

### 0.1 Device & build
| Item | Nilai |
|---|---|
| Device trainer | `127.0.0.1:16384` (MuMu emulator, ALT-AL10, **900×1600**) — akun VEXORA |
| Device customer | `192.168.18.159:34653` (SM-A217F, 720×1600) — akun 4IA07_Kevin Febrian |
| Build | dev-client hasil `npx expo run:android` — **bukan Expo Go** (ada native module: `@react-native-ml-kit/face-detection`, `expo-video`, `expo-video-thumbnails`) |
| Resolusi | trainer 900×1600, customer 720×1600 → koordinat screenshot = koordinat `input tap` 1:1 per device (jangan tukar) |

⚠️ Emulator MuMu: `adb shell input text` yang mengandung **dua huruf "r"** memicu shortcut dev-menu React Native (reload JS) → layar blank sesaat, dan tombol back saat itu keluar dari aplikasi. Pakai teks tanpa "r" ganda saat mengisi field lewat adb. Juga jangan pakai `keyevent 111` (ESC) untuk menutup keyboard — ESC menutup layar.

Cheat sheet:
```bash
adb -s <serial> exec-out screencap -p > shot.png
adb -s <serial> shell input tap X Y
adb -s <serial> shell input swipe X1 Y1 X2 Y2 300
adb -s <serial> shell input text "teks"
adb -s <serial> logcat -c            # clear sebelum tes
adb -s <serial> logcat -d ReactNativeJS:V *:E   # ambil error setelah tes
```
Cek layar aktif (pipe di sisi PowerShell, **bukan** `^|` yang lolos ke shell device):
```powershell
adb -s <serial> shell dumpsys window | Select-String "mCurrentFocus"
```

### 0.2 Akun & data test
Trainer test saat ini: **VEXORA**, status verifikasi `approved`, 0 member, saldo Rp0, tanpa sesi mendatang.

Konsekuensi: banyak section butuh data yang **belum ada**. Sebelum mulai, tentukan cara seed:

| Data dibutuhkan | Section terdampak | Cara seed |
|---|---|---|
| Booking `pending_confirmation` | S9, S10, S11 | Booking dari device customer (Kevin) ke VEXORA |
| Booking `upcoming` | S10, S11, S13 | Konfirmasi booking di atas dari trainer |
| Booking `in_progress` | S12 | Start session dari trainer |
| Booking `completed` (semua sesi) | S12, S14 | Selesaikan sesi + isi Finish Session |
| Booking `cancelled` | S14 | Reject/cancel booking |
| Booking couple/group | S10, S12 | Booking customer dengan invite members |
| Saldo > 0 | S4 | Insert manual `payments`/transaksi via Supabase, atau selesaikan booking berbayar |
| Chat berisi pesan | S7 | Kirim pesan dari device customer |
| Rating trainer | S21 | **Tidak bisa** — UI submit-review customer belum dibangun. Layar My Ratings dipastikan kosong by design |
| Video trainer | S21 | Upload lewat `/trainer/videos` (belum pernah diverifikasi end-to-end) |

**Keputusan yang dibutuhkan sebelum S9 ke atas:** seed lewat UI customer di device kedua (realistis, lambat) atau insert langsung ke Supabase (cepat, tapi bisa melewati constraint aplikasi). Rekomendasi: **lewat UI customer** untuk booking (karena alur status booking adalah yang sedang diuji), **lewat Supabase** untuk saldo.

### 0.3 Bug lama yang sudah diketahui (jangan dilaporkan ulang)
- Tab pill Profile Setting kadang ter-render terpotong saat discroll — dugaan bug Fabric/New Arch, sudah dimitigasi (border dihapus), belum tuntas. Kalau muncul lagi: catat sebagai konfirmasi ulang, bukan temuan baru.
- Tombol "+" (Add Chat) di Chat list menampilkan "Tidak ada customer baru" walau ada booking aktif — bug logic `isNew` di `useTrainerChatList`, sudah tercatat, belum diperbaiki.
- `trainer_schedule_blocks` (Block Time/Vacation/Pause) **tersimpan tapi belum di-enforce** di slot booking customer.
- `trainer_specializations.is_active` **tersimpan tapi belum di-enforce** di query booking customer.

---

## 1. Template prompt per-section

Salin, isi `{...}`, kirim sebagai satu prompt per sesi:

```
Live testing section: {NAMA SECTION}

Device: adb -s adb-RR8R800A66R-RqynGV._adb-tls-connect._tcp (trainer)
Acuan Figma: {daftar file Figma_Trainer/...}
Acuan plan: {daftar file plan/...}
File kode: {daftar path kode}
Prasyarat data: {kondisi data yang harus ada}

Langkah:
1. Baca file Figma di atas (semua, satu per satu) + plan pendukung. Kalau plan bertentangan
   dengan gambar Figma, ikut gambar.
2. Baca file kode terkait untuk paham state/kondisi apa saja yang bisa muncul di layar ini.
3. Navigasi ke layar tsb di device, screenshot tiap state.
4. Bandingkan 1-1 dengan Figma: layout, urutan elemen, teks, ikon, warna, spacing, state
   kosong/terisi/loading/error.
5. Uji fungsional tiap elemen interaktif: tap tiap tombol, isi tiap field, cek hasilnya
   (navigasi benar? data tersimpan? realtime update? validasi jalan?).
6. Cek juga: pull-to-refresh, i18n switch EN↔ID, scroll sampai bawah (ada elemen tersembunyi?),
   rotasi tidak perlu (app portrait-only).
7. Ambil logcat error setelah selesai.

Output yang saya mau:
- Tabel: elemen | sesuai Figma? | fungsional OK? | catatan
- Daftar temuan (bug/mismatch) dengan severity + langkah reproduksi + screenshot
- Daftar hal yang TIDAK bisa dites di sesi ini + alasannya
- JANGAN perbaiki apapun dulu. Laporan saja. Saya yang putuskan mana yang diperbaiki.

Deviasi yang sudah disengaja (jangan dilaporkan sebagai bug):
{salin dari kolom "Deviasi diketahui" section terkait}
```

Catatan: bagian **"JANGAN perbaiki apapun dulu"** penting — kalau testing dan fixing dicampur dalam satu sesi, cakupan testing selalu jadi korban.

---

## 2. Urutan section

Diurutkan berdasarkan ketergantungan data: layar yang tidak butuh data dulu, layar yang butuh booking di state tertentu belakangan.

### Blok A — Tanpa prasyarat data

| # | Section | Figma | Plan | Kode | Deviasi diketahui |
|---|---|---|---|---|---|
| S1 | Splash, Onboarding, Sign In | `Sign In/Splash Screen.png`, `Onboarding.png`, `-1`, `-2`, `Sign In.png` | `plan/Sign In/*` | `app/index.tsx`, `app/(auth)/onboarding/`, `app/(auth)/sign-in/` | OAuth-only (email/password & biometric dihapus). Foto hero pakai stand-in Unsplash, bukan foto Figma. **OAuth tidak bisa diotomasi adb** — perlu tap manual user |
| S2 | PIN: Input/Change/Forgot/Success | `Sign In/Input PIN.png`, `Forgot PIN.png`, `-1`, `OTP.png`, `PIN Changed Successfully.png`, `Profile/Input PIN*.png`, `Change PIN*.png` | `plan/Sign In/*`, `plan/Profile/Input PIN.md`, `Change PIN.md` | `app/trainer/profile/privacy/pin.tsx`, `forgot-pin.tsx`, `components/trainer/PinBoxInput.tsx` | Keypad custom sengaja dihapus → keyboard native. Layar sukses `pin.tsx` belum pernah diverifikasi live (butuh PIN existing; hati-hati lockout 3× percobaan) |
| S3 | Home | `Home/Home.png` | `plan/Home/Home.md` | `app/trainer/index.tsx`, `components/trainer/TrainerTabBar.tsx` | Chart Weekly Income, New Customers, profile card, copilot tour sengaja dihapus. Tab bar hand-rolled (bukan expo-router Tabs) |
| S4 | Block Time / Pause / Vacation | `Home/Block Time.png`, `Pause New Bookings.png`, `Vacation Mode.png` | `plan/Home/*` | `components/trainer/ScheduleBlockModal.tsx` | Tersimpan tapi **belum enforced** di booking customer — uji hanya sampai "row masuk DB" |
| S5 | Notification | `Home/Notification.png` | `plan/Home/Notification.md` | `app/trainer/notification/index.tsx` | Filter chip + ikon per-tipe adalah superset dari Figma, bukan mismatch |
| S6 | Akun (Profile root) | `Profile/Profile.png` | `plan/Profile/Profile.md` | `components/ui/ProfileScreen.tsx` (branch trainer) | Tab label "Akun" bukan "Profile". My Videos = kartu "Coming Soon" + demo lokal, bukan fetch `trainer_videos` |
| S7 | Profile Setting (5 tab) | `Profile/Frame 1171276198.png` | `plan/Profile/Frame 1171276198.md` | `app/trainer/profile/edit.tsx` | Tab Certification = push ke `/trainer/certificate`, bukan tab inline. Social Media = input handle manual, tanpa OAuth Connect. Bug rendering pill sudah diketahui |
| S8 | Coach Profile preview | `Profile/Coach Profile.png` | `plan/Profile/Coach Profile.md` | `app/trainer/profile-preview/index.tsx` | Section Review & Videos akan kosong (fitur submit-review customer belum ada, video Coming Soon). Preview file sertifikat sengaja dihapus |

### Blok B — Butuh data ringan (kategori/sertifikat/bank)

| # | Section | Figma | Plan | Kode | Deviasi diketahui |
|---|---|---|---|---|---|
| S9 | Service Setting + Add/Edit Service | `Profile/Service Setting.png`, `Add Service.png`, `Edit Service.png` | `plan/Profile/*` | `app/trainer/specializations/index.tsx`, `components/trainer/specialist/TrainerServiceCard.tsx`, `AddServiceModal` | "Add Service" full-screen Figma tidak dibangun → tetap modal 4-step. Toggle `is_active` belum enforced |
| S10 | Availability (Edit Service target) | — (turunan Edit Service) | `plan/Calendar/Set Availability.md` | `app/trainer/availability/index.tsx` | Layar per-kategori ini sengaja dipakai menggantikan "Set Availability" 7-toggle global di Figma |
| S11 | Certificate | (di dalam `Sign Up/Add Certifications.png`) | `plan/Sign Up/Add Certifications.md` | `app/trainer/certificate/` | — |
| S12 | Verify Your ID | `Profile/Verify Your ID.png` … `-6.png` | `plan/Profile/Verify Your ID.md` | `app/trainer/profile/verify/`, `components/verify/VerifyDataBase.tsx`, `CaptureScreen.tsx` | Kamera native OS (bukan overlay in-app custom). Progress bar 3-step & layar Upload Guidelines tidak dibangun. **Akun test sudah `approved` → form terkunci by design**, butuh akun trainer lain untuk tes alur penuh |
| S13 | Bank Account | `Profile/Saved Bank Account.png`, `Add Bank Account.png`, `Edit Bank Account.png` | `plan/Profile/*` | `app/trainer/bankconfig/index.tsx` | 1 screen (bukan 3 screen terpisah seperti Figma) |
| S14 | Balance / Withdraw | `Home/Balance.png`, `Withdraw Balance.png`, `-1`, `Withdraw Succesful.png`, `Profile/Earnings*.png` | `plan/Home/Balance.md`, `Withdraw Balance.md`, `plan/Profile/Earnings.md` | `app/trainer/withdraw/index.tsx` | Menu Earnings = alias ke Balance, bukan layar terpisah. Service fee Rp10.000 nilai placeholder. Numpad custom di step nominal disengaja. **Butuh saldo > 0** |
| S15 | Help & Support, Privacy Policy, My Ratings, Videos | `Profile/Help & Support/FAQ.png`, `Contact Us.png`, `Privacy Policy.png`, `My Ratings.png`, `Manage Video.png`, `Upload Video*.png`, `Edit Video.png` | `plan/Profile/*` | `components/ui/FAQScreen.tsx`, `app/trainer/privacy-policy/`, `ratings/`, `videos/` | Nomor WA & Instagram masih placeholder. My Ratings pasti kosong. Videos tidak dipromosikan dari Akun (Coming Soon) tapi layarnya masih ada — upload end-to-end belum pernah diverifikasi |

### Blok C — Butuh booking (seed dulu, lihat 0.2)

| # | Section | Figma | Plan | Kode | Prasyarat |
|---|---|---|---|---|---|
| S16 | Chat list + Chatroom | `Chat/Chat.png`, `Chatroom.png`, `Chatroom/Search.png`, `Bookings.png` | `plan/Chat/*` | `components/ui/ChatListScreen.tsx`, `ChatScreen.tsx`, `app/trainer/message/index.tsx` | Minimal 1 percakapan berisi pesan |
| S17 | Calendar (month + week collapse + More) | `Calendar/Calendar.png`, `Calendar-1.png`, `More.png` | `plan/Calendar/*` | `app/trainer/calendar/index.tsx` | Minimal 1 sesi di bulan berjalan |
| S18 | Bookings list (Active/Completed/Cancelled) | `Bookings/Bookings/Active.png`, `Completed.png`, `Cancelled.png` | `plan/Bookings/Bookings/*` | `app/trainer/bookings/index.tsx`, `components/trainer/BookingProgressCard.tsx` | Booking di ketiga state |
| S19 | Booking Detail — 3 tab | `Bookings/Active Bookings/Detail.png`, `Session Plan.png`, `Attachments.png`, `Completed Bookings/Session.png`, `Attachments.png` | `plan/Bookings/Active Bookings/*`, `Completed Bookings/*` | `app/trainer/booking-detail/[bookingId].tsx` | Booking upcoming + booking completed |
| S20 | Aksi sesi: Confirm/Reject/Ready/Start | `Bookings/Active Bookings/Confirm.png`, `Ready.png`, `Pending Confirm.png`, `Start Your First Session.png` | `plan/Bookings/Active Bookings/*`, `Start Your First Session.md` | `booking-detail/[bookingId].tsx`, `hooks/trainer/useTrainerCalendarRealtime.ts`, `app/trainer/schedule/StartChoiceModal.tsx` | Booking `pending_confirmation` + booking siap mulai. **Uji juga aturan 1 in_progress per trainer & urut waktu** |
| S21 | Health Assessment (5 step) | `Bookings/Health Assesment.png` … `-5.png`, `Health Assesment Succesful.png` | `plan/Bookings/Health Assessment.md` | `app/trainer/schedule/CustomerHealthModal.tsx` | Customer tanpa profil kesehatan (untuk wizard) **dan** customer yang sudah punya (untuk summary view). Tombol "Download PDF" Figma tidak dibangun |
| S22 | Session Plan | `Bookings/Add Session Plan.png`, `Active Bookings/Session Plan.png` | `plan/Bookings/Add Session Plan.md` | `app/trainer/schedule/AddSessionPlanModal.tsx` | Booking multi-sesi |
| S23 | Attachments | `Bookings/Active Bookings/Attachments.png`, `Completed Bookings/Attachments.png` | `plan/Bookings/*/Attachments.md` | `components/trainer/SessionAttachmentsModal.tsx` | Booking dengan foto laporan sesi. Figma = empty-state saja; grid foto dibangun dari teks plan.md atas keputusan eksplisit — **uji sesuai plan.md, bukan Figma** |
| S24 | Finish Session + Share Notes | `Bookings/Active Bookings/Finish Session.png`, `Share a Notes Single.png`, `-1`, `Share a Notes Couple/Group.png` | `plan/Bookings/*` | `app/trainer/training-finish/index.tsx`, `ShareNotesModal.tsx` | Sesi `in_progress`. Group butuh booking couple/group |
| S25 | Reschedule | `Bookings/Reschedule Bookings.png`, `Active Bookings/Reschedule Bookings.png`, `Reschedule Confirm.png` | `plan/Bookings/*` | `hooks/trainer/useRescheduleDraft.ts`, `booking-detail/[bookingId].tsx` | Sesi upcoming ≥1 jam dari sekarang. Modal calendar Figma-exact sengaja tidak dibangun (reuse `calendarsessions`) |
| S26 | Completed + Final Evaluation | `Bookings/Booking Successful.png`, `Completed Bookings/Session.png` | `plan/Bookings/Booking Successful.md` | `app/trainer/booking-evaluation/[bookingId].tsx` | Booking semua sesi `completed`. Catatan: nama file "Booking Successful" isinya form evaluasi akhir |
| S27 | Cancelled booking detail | `Bookings/Cancelled.png`, `Bookings/Bookings/Cancelled.png` | `plan/Bookings/Cancelled.md` | `app/trainer/booking-cancelled/[bookingId].tsx` | Booking cancelled |

### Blok D — Lintas-layar (paling akhir)

| # | Section | Cakupan |
|---|---|---|
| S28 | i18n sweep | Switch EN↔ID, telusuri **semua** layar trainer, daftar teks yang belum ikut berubah. Sudah diketahui belum di-i18n: Profile Setting, Coach Profile, Service Setting, Availability, Certificate, Address, Bank, Withdraw, Members, Notification, FAQ, Privacy Policy, Videos, Ratings, booking-cancelled, booking-evaluation, Deactivate/Logout. Konvensi: `Alert.alert()` **sengaja** tetap Bahasa Indonesia |
| S29 | Pull-to-refresh sweep | Konfirmasi RefreshControl gold ada & benar-benar reload di tiap layar list/detail. Sengaja tidak ada di: chatroom, modal, form PIN, form Finish Session, Verify hub |
| S30 | Realtime 2 device | Customer (device 1) ↔ trainer (device 2) simultan: booking baru muncul tanpa refresh, konfirmasi trainer terlihat di customer, chat dua arah, notif. **Catatan: push notif hanya masuk ke device yang login terakhir** untuk akun yang sama — pastikan pakai 2 akun berbeda |
| S31 | Sign Up wizard | `Sign Up/*.png` — hanya bisa dites dengan akun Google baru. `Input WhatsApp Number.png` + `OTP.png` **BLOCKED**: butuh provider Twilio/WhatsApp Business yang belum ada |

---

## 3. Format laporan per-section

Simpan tiap laporan ke `plan/QA_RESULTS/S{nn}-{nama}.md` supaya tidak hilang antar-sesi:

```markdown
# QA S{nn} — {Nama Section}
Tanggal: {YYYY-MM-DD} · Device: {serial} · Build: {commit hash}

## Ringkasan
{lolos / lolos dengan catatan / gagal} — {n} temuan ({n} tinggi, {n} sedang, {n} rendah)

## Perbandingan Figma
| Elemen | Figma | Aplikasi | Sesuai? | Catatan |

## Uji fungsional
| Aksi | Hasil diharapkan | Hasil aktual | OK? |

## Temuan
### T1 — {judul} [tinggi/sedang/rendah]
Reproduksi: 1. … 2. …
Diharapkan: … · Aktual: … · Screenshot: …
Dugaan lokasi: `path/file.tsx:line`

## Tidak bisa dites
| Item | Alasan |
```

Severity: **tinggi** = fungsi rusak/data salah/crash · **sedang** = mismatch Figma yang terlihat jelas atau UX menyesatkan · **rendah** = spacing/warna/copy minor.

---

## 4. Catatan pelaksanaan

- Testing dan perbaikan **dipisah**. Section dites → laporan → user pilih mana yang diperbaiki → sesi perbaikan terpisah.
- Kalau satu section ternyata terlalu besar (misal S19 Booking Detail dengan 3 tab × 2 mode), pecah jadi sub-sesi, jangan dipaksa selesai dalam satu putaran.
- Setiap kali menemukan gap yang diperbaiki nanti, `CLAUDE.md` + `context.md` + `design.md` wajib ikut diperbarui (aturan dokumentasi project).
- Update dokumen ini kalau urutan/section berubah.
