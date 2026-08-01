# CLAUDE.md — MyCoach Project Instructions

## Bahasa

Gunakan **Bahasa Indonesia** untuk semua komunikasi dengan user.  
Kode, nama variabel, nama fungsi, dan komentar teknis tetap dalam Bahasa Inggris.

## Aturan Commit

Setiap perubahan selesai → **wajib commit** ke branch yang diinginkan user (default: `main`).  
Tanya user sebelum push ke remote.

### Format Conventional Commits

```
<type>(<scope>): <deskripsi singkat>
```

**Tipe:** `feat` / `fix` / `refactor` / `style` / `chore` / `docs` / `test` / `perf`

**Aturan subject:** ≤50 karakter, huruf kecil, tanpa titik, imperatif.

**Scope:** nama modul — `auth`, `booking`, `trainer`, `customer`, `payment`, `notification`, dll.

**Contoh:**
```
feat(booking): tambah status pending_confirmation
fix(auth): perbaiki token expiry check
style(trainer): update warna card ke dark mode
```

### Alur Commit

1. Selesai perubahan
2. **Tanya user dulu** — "Mau di-commit sekarang? Ke branch mana?"
3. Jika iya: stage file spesifik (bukan `git add -A`) → commit
4. Tanya user jika perlu push ke remote

### Larangan

- **JANGAN** auto-commit tanpa konfirmasi user
- **JANGAN** tambahkan `Co-Authored-By` atau trailer apapun di commit message
- Commit message hanya berisi: subject line + body opsional (jika perlu jelaskan KENAPA)

## Aturan Alur Domain (ringkas)

Aturan inti yang harus dijaga saat mengubah kode (detail di [context.md](context.md)):

- **Verifikasi trainer**: fitur trainer (History, Schedule, Availability) hanya bisa diakses bila status `verifications` = `approved`. Customer hanya melihat trainer yang `approved`.
- **Status sesi awal** = `pending_confirmation`; webhook pembayaran TIDAK mengubah status sesi; trainer mengkonfirmasi → `upcoming`.
- **Kontrol sesi per-sesi**: konfirmasi/tolak/mulai/selesai bekerja per-sesi. Hanya **1 sesi `in_progress` per trainer** dan sesi dijalankan **berurutan waktu** (sesi paling awal dulu).
- **Lead time booking** = 1 jam (`MIN_LEAD_HOURS`), konsisten antara daftar slot & validasi checkout.
- **Sistem lokasi customer**: Customer TIDAK lagi pakai saved address dari DB (`customer.locations`). Semua fitur customer (pencarian trainer, detail trainer, checkout booking) menggunakan **koordinat dari AsyncStorage** (`customer_selected_workout_location_v1`) yang diset via Gym Hub. Trainer tetap pakai `trainer.locations` (DB JSONB).
- **`customer.locations` DB column**: Tidak lagi ditulis dari kode. Migration SQL tersedia untuk membersihkan/drop kolom ini — user jalankan manual.
- **Checkout booking**: `bookings.address` diisi dari workout location (koordinat + nama lokasi gym). Tidak ada address picker di checkout; jika belum set → Alert "Atur lokasi gym dulu".
- **Activity Gym**: Halaman `/customer/activity?gymOnly=true` menampilkan hanya booking dengan category mengandung "gym"/"fitness"/"personal training".
- **Tambah sesi (Gym Hub)**: dari TrainingDetailModal, tombol **Tambah Sesi** hanya saat sesi `upcoming` → `/customer/booking?skipTnc=true` → langsung pembayaran (lewati TNC/FAQ).
- **Ajukan Kendala**: tombol di TrainingDetailModal (kecuali `cancelled`/`completed`) → form (nama auto, trainer auto, kendala wajib, foto maks 3) → insert tabel `booking_complaints` + notif trainer. Menggantikan tombol "Pesan Ulang" yang dihapus.
- **Intro & Login (Figma rebuild)**: flow Splash→Onboarding (tanpa Skip)→SignIn→SelectSignUp (kartu neutral, tanpa bias highlight)→wizard registrasi→OTP dark-only, token di `components/auth/AuthTokens.ts`. Wizard live ada di `app/(auth)/signup/index.tsx` (customer, 3 step) & `app/(auth)/signup/trainer-quiz.tsx` (trainer, 5 step: Know You→Add Profile Photo→Build Coaching Profile→What Do You Offer→Create Password; Service Settings = overlay in-place per kategori, bukan step tersendiri). File `app/(auth)/sign-up/index.tsx` (pakai strip) & `login/index.tsx` = dead code lama, JANGAN dipakai/diedit sebagai live flow. Detail lengkap di [context.md](context.md#intro--login-flow-figma-rebuild).
- **Trainer Bookings Fase 1** (`plan/Bookings`): start-choice modal sebelum health assessment (`StartChoiceModal.tsx`), cancelled booking full-screen detail (`app/trainer/booking-cancelled/[bookingId].tsx`), final evaluation booking (`app/trainer/booking-evaluation/[bookingId].tsx`, kolom baru di `bookings` — migration `booking_final_evaluation.sql`, sudah di-apply ke Supabase). Nama file Figma di folder ini kadang tidak match isinya — isi gambar Figma jadi acuan. Detail di [context.md](context.md#trainer-bookings--fase-1-planbookings-referensi-figma_trainerbookings).
- **Trainer Bookings Fase 2 — Session Plan**: `AddSessionPlanModal.tsx` (catatan teks bebas per sesi, tabel `session_plans`), diintegrasikan ke bottom-sheet detail booking existing (`app/trainer/schedule/index.tsx`), BUKAN tab-shell baru (Detail/Session/Attachments di Figma ternyata 1 shell yang sama — belum dibangun). Detail di [context.md](context.md#trainer-bookings--fase-2-session-plan).
- **Trainer Bookings Fase 3 — Attachments**: `components/trainer/SessionAttachmentsModal.tsx` (photo grid + full-screen viewer, mode active/completed), tabel baru `booking_attachments` utk foto manual (selain `training_session_reports.photo_path` yang sudah ada). **Dibangun sesuai teks plan.md, BUKAN isi Figma** (Figma "Attachments.png" ternyata bukan photo-grid — cuma empty-state/link evaluasi, lihat context.md). Detail di [context.md](context.md#trainer-bookings--fase-3-attachments-photo-grid).
- **Trainer Bookings Fase 4 — Share Notes**: `app/trainer/training-finish/ShareNotesModal.tsx` (single textarea / accordion per-peserta group), tabel baru `session_notes`. Muncul otomatis setelah submit Finish Session, sebelum alert "Laporan Terkirim". Figma cocok dengan plan.md kali ini (beda dari fase 1-3). Detail di [context.md](context.md#trainer-bookings--fase-4-share-notes-single--couplegroup).
- **Trainer Bookings — Finish Session & Completed/Session**: Finish Session.png ternyata shell biasa (bukan form, tidak ada perubahan). Completed/Session.png punya elemen baru "Coach Notes" (= `training_session_reports.feedback` existing, bukan data baru) — ditambahkan sebagai blok collapsible di kartu Completed `history/index.tsx` + bottom-sheet `schedule/index.tsx`. Detail di [context.md](context.md#trainer-bookings--verifikasi-finish-session--completedsession-tidak-ada-shell-baru-1-gap-kecil-ditutup).
- **Trainer Bookings — Reschedule di Schedule**: reschedule trainer-initiated sudah ada sebelumnya (lewat `app/trainer/history/index.tsx`), sekarang entry point-nya juga muncul di bottom-sheet `app/trainer/schedule/index.tsx` (tombol "Reschedule" per sesi upcoming). Reuse flow existing (`/customer/booking/calendarsessions?mode=reschedule`), logic draft+confirm di-extract ke `hooks/trainer/useRescheduleDraft.ts`. Modal calendar Figma-exact ("Reschedule Bookings.png") sengaja TIDAK dibangun ulang. Detail di [context.md](context.md#trainer-bookings--reschedule-trainer-initiated-muncul-di-bottom-sheet-schedule).
- **Trainer Bookings Fase 5 — Health Assessment**: `app/trainer/schedule/CustomerHealthModal.tsx` di-**rebuild total** jadi wizard 5-step chip-based (Goals→PAR-Q→Lifestyle→Body Measurement→Physical) mengikuti Figma, menggantikan modal 2-step lama (PAR-Q 7 yes/no + 18 lifestyle free-text). Kolom baru `goals_data`/`body_measurement_data`/`physical_data` di `customer_health_profiles`; shape `parq_data`/`lifestyle_data` lama ikut berubah total. `app/customer/health-document/index.tsx` ikut disesuaikan. Deviasi: tombol "Download PDF" di Figma tidak dibangun. Detail di [context.md](context.md#trainer-bookings--fase-5-health-assessment-rebuild-total).
- **Figma_Trainer Rebuild (in progress)**: rombak total tampilan trainer ikut folder `Figma_Trainer/` (gambar = acuan utama, `plan/` cuma bantu & sering meleset). **Sign In jadi OAuth-only (Google/Apple) untuk SEMUA user** (customer & trainer) — email/password, biometric, resend-verifikasi dihapus dari `app/(auth)/sign-in`. **Trainer PIN (6 digit, transaksi)** direstyle: keypad custom dihapus, native keyboard via `components/trainer/PinBoxInput.tsx`; fitur baru **Forgot PIN** (email OTP + RPC `trainer_reset_pin`). **Sign Up trainer** (`trainer-quiz.tsx`) jadi OAuth-gate + wizard 4-step (tanpa email, tanpa step kategori/harga — pindah ke Profile>Service Setting nanti) + **Create PIN** sebagai step terakhir. BLOCKED: WhatsApp Number + OTP di Sign Up butuh provider Twilio/WhatsApp Business dari user. **Home**: bottom tab bar Home/Chat/Calendar/Bookings/Profile (`components/trainer/TrainerTabBar.tsx`, hand-rolled overlay, bukan expo-router Tabs — lihat context.md kenapa), Home disederhanakan (chart/New Customers/profile-card/copilot-tour dihapus), fitur baru Block Time/Vacation Mode/Pause New Bookings (tabel `trainer_schedule_blocks` — **tersimpan tapi belum enforced** di slot booking customer), Members (list+detail, baru), Balance/Withdraw dapat step Payment Details+Service Fee & layar sukses. **Chat**: list jadi tab-root (judul "CHAT", filter All/Unread/Active), chatroom dapat search-in-chat (highlight) + shortcut ke Member Detail. **Calendar**: tab dapat screen asli (month grid + sesi per hari + menu More), "Set Availability" diarahkan ke sistem per-kategori existing (bukan bikin sistem jadwal global baru). **Bookings**: tab dapat screen asli (pill Active/Completed/Cancelled, reuse `BookingProgressCard` shared dgn Members Detail); sisa folder Bookings (Session Plan/Attachments/Share Notes/Health Assessment/dst) sudah selesai fase 1-5 sebelumnya. **Profile** (folder terbesar, 34 gambar — sebagian besar dikerjakan, sebagian dideferred): restyle list utama (User ID+copy, See Profile, Verify banner, My Videos preview, menu section Service/Personal/App) di `ProfileScreen.tsx` (role-conditional, customer tidak berubah); fitur baru **My Videos** (tabel+bucket `trainer-videos`, dependency baru `expo-video`+`expo-video-thumbnails` — **butuh native rebuild**) dan **My Ratings** (read-only, tabel `trainer_reviews`, kosong sampai fitur submit-review customer dibangun); Privacy Policy baru (legal text, bukan lagi security settings); Earnings diarahkan ke Balance existing. BELUM dikerjakan: Verify Your ID restyle, Profile Setting tabbed consolidation, Coach Profile preview exact, Add/Edit Service restyle, FAQ/Contact Us verifikasi. Detail lengkap tiap folder ada di context.md (cari header "Figma_Trainer Rebuild").

- **Trainer Akun (rename Profile) + Video Coming Soon + Banner Verifikasi Home**: tab "Profile" → "Akun" (label saja, route tetap). "My Videos" di Akun jadi kartu statis "Coming Soon" (fetch video dihapus dari `ProfileScreen.tsx`, layar `app/trainer/videos/*` tetap ada di kode). Banner "Verify your ID" sekarang juga tampil di Home (`app/trainer/index.tsx`, bukan cuma Akun). Menu "Verifikasi Akun" persisten ditambahkan lagi ke section Personal di Akun (selalu terlihat terlepas status, beda dari banner gold yang hilang saat approved). Detail di [context.md](context.md#trainer--akun-rename-profile-video-coming-soon-verification-banner-home--menu-persisten).

- **Trainer Verify Your ID — field parity Figma**: form `VerifyDataBase.tsx` (shared customer/trainer) dapat field baru khusus trainer (Place of Birth, Gender, RT/RW, Village, City, Province, Postal Code — kolom baru di `verifications`), field Age dihapus dari UI (dihitung otomatis dari Date of Birth). Customer tidak berubah. Live-camera-overlay custom & progress-bar 3-step Figma sengaja tidak dibangun (native camera app + hub status existing dipertahankan). Detail di [context.md](context.md#trainer--verify-your-id-field-parity-dengan-figma).

- **Trainer Service Setting — field parity Figma + fix gap durasi**: kolom `trainer_availability.session_duration_minutes` ternyata tidak pernah ditulis/dibaca UI manapun sejak dibuat — ditutup dengan chip 30/60/90 min di form Availability. Kartu Service Setting dapat search bar, badge durasi+tag tipe booking, tombol Edit baru (deep-link ke Availability dengan prefill), toggle Aktif/Nonaktif (`trainer_specializations.is_active`, belum di-enforce di query booking customer). Detail di [context.md](context.md#trainer--service-setting-field-parity-dengan-figma--fix-gap-session_duration_minutes).

- **Trainer Profile Setting (tabbed) & Coach Profile Preview — rebuild total**: `app/trainer/profile/edit.tsx` jadi shell 5-tab (General/Profile ID/Coaching/Certification/Social Media) sesuai Figma, terpisah total dari `EditProfileForm` customer (tidak disentuh). Tabel baru `trainer_photos` (+bucket) dan kolom `trainer.instagram_handle/tiktok_handle/youtube_handle`. `app/trainer/profile-preview/index.tsx` (Coach Profile) dirombak total mengikuti Figma persis (avatar+badge verified, years+rating, Certification chip, Review, N Services, N Videos, Photos, Social Media) — layar lama (stat card, About Trainer, cert preview modal) dihapus karena sama sekali tidak match Figma. Detail di [context.md](context.md#trainer--profile-setting-tabbed-rebuild-total--coach-profile-preview-rebuild-total).

- **Help & Support — FAQ/Contact Us pill tabs**: `FAQScreen.tsx` (shared) dapat tab Contact Us baru (Email/WhatsApp/Instagram tap-to-open + Chat with Customer Service), FAQ tab existing dipertahankan (lebih lengkap dari Figma). Nomor WA/Instagram masih placeholder, perlu diganti nomor asli. Detail di [context.md](context.md#trainer--help--support-faqcontact-us-pill-tabs).

- **Pull-to-refresh — lanjutan layar trainer lama**: Schedule, History, Bank Configuration, Service Setting, Certificate, Availability, Help & Support (shared) dapat `RefreshControl` gold. `ListAddress.tsx` (shared, dipakai Address) dapat prop opsional `refreshing`/`onRefresh`. 2 hook baru dapat `reload` (`useTrainingSessionReportsRealtime`, `useFaqRealtime`). Verify Your ID hub sengaja dilewati (tidak ada list panjang). Sisi customer masih belum disentuh sama sekali. Detail di [context.md](context.md#figma_trainer-rebuild--pull-to-refresh-semua-layar-barutersentuh-sesi-ini).

- **Sign In folder — pass detail ulang vs Figma**: Onboarding CTA jadi outline (bukan solid), ikon Apple diganti `Ionicons logo-apple` (glyph lama tidak render di Android), PIN screen (`pin.tsx`/`forgot-pin.tsx`) jadi flat tanpa card + dapat screen sukses dedicated ("PIN Changed/Created Successfully", ikon lock+check gold) menggantikan `Alert.alert`. Detail di [context.md](context.md#figma_trainer-rebuild--sign-in-folder-ulang-pass-detail-pixel-akurat-vs-figma).
- **Trainer Bookings — Gap Completed Attachments (eval + Health Assessment link)**: chip "Isi/Lihat Evaluasi Akhir" (selalu tampil, reuse form existing) + chip baru "Health Assessment" ditambahkan di section Completed `app/trainer/history/index.tsx`. Ditemukan & diperbaiki bug: `app/trainer/customer-health/[customerId].tsx` masih baca shape lama sebelum Fase 5 (crash untuk data baru) — di-rebuild pakai shared helper `lib/health/healthRows.ts` (dipakai bareng `customer/health-document/index.tsx`). Detail di [context.md](context.md#trainer-bookings--verifikasi-completed-bookingsattachmentspng-gap-eval--health-assessment-link).
- **Trainer Bookings — Screen baru "Bookings"**: `app/trainer/bookings/index.tsx` (list per-booking, tab Active/Completed/Cancelled, entry point menu card baru di dashboard `app/trainer/index.tsx`) — app tidak punya bottom-tab bar seperti Figma, jadi TIDAK dibangun sebagai bottom-nav. Beda granularity dari History (per-booking vs per-sesi), bukan duplikat. Routing tap kartu beda per tab (Active→schedule, Completed→history, Cancelled→booking-cancelled) karena masing-masing hook sumber datanya beda cakupan. Detail & daftar simplifikasi di [context.md](context.md#trainer-bookings--bookings-tab-baru-figma_trainerbookingsbookingsactivecancelledcompletedpng).

- **QA Live Testing trainer (batch 1) + perbaikan**: laporan per-section di `plan/QA_RESULTS/*.md` (rencana di `plan/QA_LIVE_TESTING_TRAINER.md`). Perbaikan yang sudah masuk: channel realtime `useSpecializationsRealtime` disuffix `instanceId` (dulu bikin redbox + layar blank), notifikasi in-app diarahkan ke `booking-detail` lewat `goToBookingDetail` (bukan `/trainer/history` lama), kartu **Active Schedule Blocks** + tombol "End" di Home (Block Time/Pause/Vacation dulu tersimpan tanpa jejak UI dan tak bisa dibatalkan — enforcement ke slot booking customer TETAP belum ada), ikon menu di Akun, header + tab row Profile Setting (row `flexWrap`, bukan ScrollView horizontal). Detail di [context.md](context.md#qa-live-testing-trainer--batch-1-planqa_live_testing_trainermd--perbaikan-temuan-tinggisedang).

- **Chat notifikasi & realtime**: Edge Function `push-chat-notification` sekarang dipanggil langsung dari `components/ui/ChatScreen.tsx` (fire-and-forget setelah pesan tersimpan) — sebelumnya tidak pernah dipanggil siapa pun sehingga chat tidak punya notifikasi sama sekali. Channel Android `chat` didaftarkan di `app/_layout.tsx`. Berlaku dua arah (trainer↔customer) karena penerima ditentukan Edge Function dari `last_sender_id`. Detail & hasil uji 2 device di [context.md](context.md#chat--push-notification-akhirnya-benar-benar-terkirim--fix-realtime-chat-list).
- **QA Live Testing S31 Sign Up Wizard Trainer** (2 bug SUDAH DIPERBAIKI + diverifikasi live ulang): layar `/callback` nyangkut permanen setelah OAuth Sign Up sukses di native — fix: native langsung `router.back()`/`replace()` begitu mount, bukan cuma no-op; retest Sign In Google langsung ke Home ~3-4 detik. `birth_date` tersimpan mundur 1 hari untuk semua user Indonesia — fix: helper `lib/toLocalDateString.ts` gantikan `toISOString().slice(0,10)` di `trainer-quiz.tsx` & `signup/index.tsx`; retest DB match persis tanggal yang dipilih. Detail di [context.md](context.md#qa-live-testing--s31-sign-up-wizard-trainer-2-bug-sudah-diperbaiki-diverifikasi-live-ulang).

- **Figma_Customer Rebuild — Fase 1 (fondasi + Sign In/Sign Up)**: panel customer dirombak mengikuti `Figma_Customer/` (5 folder, 103 PNG) dalam 5 fase. **Gym Hub tetap dipertahankan** (host PAR-Q, direstyle di Fase 5); selain itu semua ikut Figma. Fase 1 selesai & terverifikasi di device: pipeline SVG baru (`react-native-svg-transformer`, alias `@icons/*`, 113 ikon Figma di `assets/icons/`, `lib/icons/categoryIcon.tsx` memetakan 22 kategori), foto Figma asli menggantikan stand-in Unsplash (44 MB -> 892 KB), **bottom tab bar customer** (`components/ui/AppTabBar.tsx` shared + `CustomerTabBar`; `components/ui/Navbar.tsx` DIHAPUS) yang berpindah pakai `router.dismissTo()` supaya stack tidak menumpuk, i18n dipecah (`lib/i18n/dict/{shared,trainer,customer}.ts`) + `t()` dapat interpolasi `{n}`, `lib/responsive.ts` (`cw()`), flow auth Splash->Onboarding->Sign In (`welcome.tsx` tidak lagi dirujuk, `/login` lama diganti `/sign-in` di 4 tempat), wizard sign up customer 3 step -> **2 step OAuth-only** lalu Create PIN lalu `member-ready`, dan **PIN customer 4 digit** (`app/customer/pin`, tabel `customer_security` + 4 RPC, lockout 5x/15 menit) untuk otorisasi pembayaran & Top Up. Detail + 5 bug yang ditemukan saat uji perangkat di [context.md](context.md#figma_customer-rebuild--fase-1-fondasi--folder-sigin--signup).

- **Figma_Customer Rebuild — Fase 2 (folder Home)**: Home ditulis ulang sesuai Figma (hero+greeting, Points/Package Sessions, search, 10 lingkaran kategori dgn badge SVG asli & urutan dikunci ke Figma, Upcoming Sessions, promo, Best Coach, Popular Coach Videos) — desain lama (Menu Cepat/Jenis Latihan/TRAINING_LIBRARY/copilot tour) dihapus. Layar baru: `CategoriesSheet`, `customer/notifications`, `customer/videos` (Coming Soon + Try Preview demo lokal). `customer/trainer/detail` jadi **Coach Profile** (pintu masuk booking pindah ke kartu Services) di atas hook baru `useCoachProfile`; `customer/trainer/index` jadi **Search Result** (pill Coach/Videos, filter lama disembunyikan di balik ikon filter). **Checkout** dapat bar sticky (Total→Payment Details, metode→Choose Payment Method, Book Now) + Session Type yang bisa dipilih + hapus sesi per baris; **Set Schedule** direstyle dan slot gagal lead-time kini tampil redup, bukan hilang; **Booking Successful** tampil saat pembayaran sukses. Temuan: `canUseLoyalty` di checkout masih hardcode `false` (Points mati total, diaktifkan di Fase 4), dan `BackChatHeader` dapat backdrop opaque karena konten scroll terlihat menembus header (berdampak 25+ layar dua role). Detail di [context.md](context.md#figma_customer-rebuild--fase-2-folder-home-discovery--transaksi).

> Catatan: bila perubahan menyentuh alur program di atas, **perbarui juga CLAUDE.md** agar tetap selaras.

## Dokumentasi Project

File berikut harus selalu sinkron dengan kode — update jika ada perubahan:

@agents.md
@context.md
@context-trainer.md
@context-customer.md
@design.md
