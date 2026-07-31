# MyCoach Project Context

MyCoach is a mobile application built for personal trainers and gym customers to manage schedules, booking sessions, training reports, and payments.

## Tech Stack
- **Framework:** React Native / Expo (SDK 54)
- **Routing:** Expo Router (v6, file-based routing)
- **Styling:** Tailwind CSS using NativeWind (v4)
- **Backend:** Supabase (Auth, Database, Edge Functions, Storage, Realtime)
- **State Management:** Zustand, local React Hooks, and global `ThemeProvider` (`@lib/ThemeContext`) for instantaneous theme synchronization.
- **Styling Libraries:** `expo-linear-gradient`, `react-native-heroicons`
- **Theme Tokens:** `@lib/ThemeContext` exposes gradient, text, surface, border, input, placeholder, icon-surface, and shadow tokens for shared light/dark styling across trainer and shared UI screens.
- **Web bundling:** `metro.config.js` meng-alias `react-native-maps` ke `components/stubs/react-native-maps.web.tsx` (placeholder text) khusus platform `web` — package ini tidak punya renderer web, jadi tanpa alias ini `expo start --web` gagal bundling total. Native (Android/iOS) tidak terpengaruh. Catatan: `expo start --web` di SDK ini juga masih mentok error runtime terpisah (`import.meta` di Hermes web bundle) yang belum diselidiki lebih lanjut — di luar scope alias ini.

## Core Directory Structure
- [`/app`](app): Contains file-based route definitions.
  - `(auth)`: Splash (`app/index.tsx`) → Onboarding (3-slide, first-launch only) → `welcome.tsx` → Sign In / Select Sign Up → registration wizard → OTP → role dashboard. Semua layar `(auth)` (kecuali `login/`, `sign-up/` lama — lihat catatan dead-code di bawah) memakai token Figma dark-only dari `@components/auth/AuthTokens` (`C`/`F`), bukan `useTheme()`.
  - `customer`: Customer-specific pages (booking personal trainers, activity, history, profile, points, loc pickers).
  - `trainer`: Trainer-specific pages (calendar, specialty, certificates, trainer configuration, profile).
    - Trainer pages now consume the global theme tokens for route backgrounds, dashboard cards, chat surfaces, availability forms, specialization modals, verification, certificate, notification, calendar, withdrawal, and training-finish screen backgrounds.
  - `_layout.tsx`: Main layout bootstrapping styles, fonts, maintenance screen, and notifications permissions.
- [`/components`](components): Shared UI components and forms.
  - `ui/`: Standard widgets like buttons, text styling, back headers, profile view wrapper, and custom `GradientPage` background.
  - `forms/`: Authentication and details input fields.
  - `modal/`: Popups, including the maintenance gate.
- [`/hooks`](hooks): Custom React Hooks interfacing with local states or Supabase tables.
- [`/lib`](lib): Database models, authentication persistence, and Supabase client definitions.
- [`/supabase`](supabase): Supabase configurations and Edge Functions.

## Main Business Flow
1. **User Sign Up/Login**: Users register as either "Customer" or "Trainer".
2. **Trainer Profile Verification**: Trainers submit specialty qualifications and certifications.
3. **Booking**: Customers find active trainers based on their locations and select from their packages/schedules.
4. **Sessions & Reports**: Workouts are conducted, and trainers submit training session reports.
5. **Real-time Notifications**: Real-time listeners alert users to status updates, chat notifications, and payments.

## Intro & Login Flow (Figma rebuild)

Seluruh flow auth dirombak total mengikuti Figma "My Coach ID" (page Customer & Coach/Trainer, grup "Intro & Login"), dark-only, font Bebas Neue (heading) + Open Sauce One (body — **sementara pakai Inter** sampai file asli Open Sauce One tersedia, lihat catatan di `app/_layout.tsx`).

- **Shared shell** (dipakai kedua role): `app/index.tsx` (Splash, cek AsyncStorage `has_seen_onboarding_v1` → route ke `/onboarding` atau `/welcome`) → `app/(auth)/onboarding` (3 slide, foto placeholder Unsplash lisensi bebas di `assets/auth/`, ganti ke aset asli saat tersedia; **tanpa tombol Skip** — sesuai Figma, tidak ada slide yang punya Skip) → `welcome.tsx` (masih pakai `useTheme()` lama, di luar scope Figma group ini) → `app/(auth)/sign-in` (hero image + form, OAuth Google/Apple + biometric dipertahankan) → `app/(auth)/signup/role.tsx` ("Select Sign Up", card MEMBERS/COACH — kedua kartu neutral sampai dipilih user, tidak ada bias highlight statis ke salah satu role) → wizard registrasi → `app/(auth)/otp` (`supabase.auth.verifyOtp`, shared kedua role) → dashboard role.
- **Wizard customer** (`app/(auth)/signup/index.tsx`, 3 step): (1) Tell Us About Yourself — email, nama lengkap, birthdate, gender (pill dengan glyph ♂/♀), height/weight (field email+nama ditambahkan di luar Figma karena wajib untuk `supabase.auth.signUp`), (2) Personalize Your Experience — 7 kategori minat dengan icon+warna per grup (`components/auth/categoryGroupStyle.tsx`, dipakai bareng trainer wizard step4), seleksi via border-highlight tanpa checkbox, tulis ke `customer.fitness_interests`, (3) Create Password. "Skip" ada di step 2 (Personalize) — sesuai Figma, skip cuma untuk step opsional, bukan step identitas wajib (step 1).
- **Wizard trainer** (`app/(auth)/signup/trainer-quiz.tsx`, 5 step): (1) Let's Get To Know You — email, nama, birthdate, gender (pill ♂/♀), lokasi via `LocationHierarchyPicker` (negara terkunci "Indonesia", provinsi/kota/kecamatan/desa cascading-searchable + kode pos auto-detect, lihat poin lokasi di bawah) → `trainer.locations` jsonb, (2) **Add Your Profile Photo** — avatar picker dengan pilihan **kamera atau galeri** (`Alert.alert` action sheet → `ImagePicker.launchCameraAsync`/`launchImageLibraryAsync`) + `expo-image-manipulator` resize 800px (pola sama `EditProfileForm.tsx`), upload lewat `uploadAvatar()` (reuse `lib/profile.ts`, dipanggil saat finalize karena `user.id` baru ada setelah `signUp()`), preview lingkaran + hint "No Glasses/No Mask/No Face Mask", (3) Build Your Coaching Profile — bio (`profiles.bio`), pengalaman (`trainer.years_experience`), sertifikat Y/N + upload dengan nama file+ukuran ditampilkan (reuse `lib/trainer/certificateActions.ts`); tombol "Skip" di header step ini → lompat ke step 4, (4) What Do You Offer — kategori spesialisasi **data-driven** dari `useCategoriesRealtime()`, dikelompokkan per grup dengan header collapsible (chevron) + icon berwarna per grup (`categoryGroupStyle.tsx`) + `Switch` toggle aktif/nonaktif (bukan checkbox lingkaran) → insert `trainer_specializations` (reuse `lib/trainer/specializationActions.ts`); kategori aktif dapat tombol pill "Edit" yang membuka **Service Settings** sebagai overlay in-place (state `editingCategoryId` di komponen yang sama, bukan route/push terpisah — header berganti jadi nama kategori + tombol back yang menutup overlay, progress bar 5-segmen disembunyikan selama overlay terbuka) berisi session types/durasi/mode harga per kategori, ditulis ke `trainer_availability` (`booking_types`, `session_duration_minutes`, `session_packages`) dengan jadwal default 7 hari 06:00–21:00 (Figma tidak punya picker hari/jam — trainer sesuaikan lagi di layar Availability existing), (5) Create Password → sukses ke `app/(auth)/trainer-ready`. Total tetap 5 segmen progress (Service Settings tidak dihitung sebagai step tersendiri, sesuai Figma).
- **`components/auth/categoryGroupStyle.tsx`**: mapping lokal 7 nama grup kategori fixed (lihat "Taksonomi kategori" di bawah) → { icon `react-native-heroicons`, warna fg/bg accent sesuai token `design.md` }. DB tidak simpan icon/warna per grup — murni lookup UI lokal dengan fallback default untuk grup baru/tidak dikenal. Dipakai di wizard customer step2 (interest list) dan wizard trainer step4 (offer list).
- **Lokasi trainer wizard step1** (`components/auth/LocationHierarchyPicker.tsx`): picker hierarkis dark-only (negara/provinsi/kota-kabupaten/kecamatan/desa-kelurahan + kode pos), tiap level modal bottom-sheet dengan search box (cascading — pilih provinsi dulu baru kota termuat, dst). Kode pos di-auto-detect dari nama desa (`kodepos.vercel.app`), fallback input manual kalau tidak ketemu. **Tidak ada pin peta/lat-lng** di step ini (Figma juga tidak punya) — koordinat disimpan `0,0`, trainer atur pin presisi nanti di layar Lokasi/Alamat existing (`app/trainer/address`, sudah ada map picker). Data wilayah & cache fetch di-share lewat `lib/regionApi.ts` (province/city/district/village dari `api-regional-indonesia.vercel.app`) — modul yang sama dipakai `components/address-hierarchy-picker` (dulu py fetch logic sendiri, sekarang direfactor ke shared module ini supaya tidak dobel, styling/UI-nya tetap beda karena yang lama ikut `useTheme()` sedangkan wizard auth selalu dark).
- **Keyboard di iOS**: `signup/index.tsx` dan `signup/trainer-quiz.tsx` (termasuk overlay Service Settings) sekarang bungkus `ScrollView` dengan `KeyboardAvoidingView behavior="padding"` (khusus iOS) — sebelumnya keyboard menutupi input bawah (body profile customer, lokasi/harga trainer) karena tidak ada avoidance sama sekali, pola disamakan dengan `sign-in/index.tsx` yang sudah benar duluan.
- **Kolom Supabase baru** (migration manual `supabase/migrations/auth_wizard_columns.sql`): `profiles.birth_date`, `customer.fitness_interests text[]`, `trainer.years_experience text`, `trainer_availability.session_duration_minutes int`.
- **Taksonomi kategori** diselaraskan ke Figma (7 grup/22 kategori) via `supabase/migrations/seed_service_categories_figma.sql` — grup/kategori lama di-rename/reassign by name-match (bukan dihapus), supaya `trainer_specializations` existing tidak putus relasi. **Catatan penting (ditemukan saat QA G4, 29 Jul 2026)**: migration ini sempat tidak pernah benar-benar ter-apply ke project Supabase (DB cuma punya 1 grup/2 kategori lama meski file migration sudah ada di repo sejak lama) — **sudah di-apply ulang** sesi itu, sekarang 7 grup/22 kategori benar live. Efek: kategori lama "Gym" ikut ter-rename jadi "Fitness" (sesuai isi migration), `category_id` tidak berubah jadi relasi existing aman.
- **Prasyarat manual di Supabase Dashboard**: Authentication → Email Templates → "Confirm signup" ganti `{{ .ConfirmationURL }}` jadi `{{ .Token }}` supaya layar OTP berfungsi (6-digit code, bukan magic link). Tanpa ini, layar OTP menampilkan pesan error yang jelas, bukan crash.
- **Komponen shared baru**: `components/auth/` — `AuthTokens.ts` (C/F token), `icons.tsx` (wrapper `react-native-heroicons`, bukan SVG custom — aset icon asli Figma tidak bisa di-export user), `AuthStepShell.tsx` (header+progress bar), `OtpInput.tsx`, `DateField.tsx`, `LocationHierarchyPicker.tsx` (lihat poin lokasi trainer wizard di atas — menggantikan `LocationSearchSheet.tsx` lama yang sudah dihapus karena tidak dipakai lagi).
- **Sign In & Welcome**: background foto auto-cycle (`AutoRotatingBackground`) + gradient overlay gelap, logo `LogoMark` **besar & di tengah** (`wp("30%")`, `forceDark`) di atas form, form di-anchor ke bawah layar (bukan hero band + scroll panjang) supaya muat 1 layar tanpa scroll di device standar. `welcome.tsx` juga full dark-only sekarang — toggle light/dark (Sun/Moon + `useTheme()`) dihapus dari layar ini.
- **Gambar full-visible di semua rasio device (HP/tablet/iPad)**: foto sumber rasio potret tetap (3:4) tidak selalu cocok sama rasio layar device yang macam-macam. Solusi: teknik "blur backdrop + contain" (dipakai `AutoRotatingBackground` & slide `onboarding/index.tsx`) — layer belakang foto `resizeMode="cover"` + `blurRadius` (isi penuh container, tidak ada celah), layer depan foto sama tapi `resizeMode="contain"` (seluruh foto utuh, tidak terpotong). Bukan `cover` polos yang motong bagian foto di rasio ekstrem.
- `components/ui/AppLoader.tsx` — loading bermerek: cincin `react-native-svg` (arc gold berujung bulat, ~28% keliling, rotasi linear halus) + logo icon pulse + wordmark "MyCoach"/"INDONESIA" (gaya sama dengan `LogoMark`, tapi disusun manual supaya proporsional di ukuran kecil — `LogoMark`/`LogoMarkSmall` punya sizing bug lama: `imageSize` pakai `wp()` layar, bukan proporsional ke prop `size`, jadi tidak aman dipakai di container kecil seperti loader ring). Dipakai di boot splash (`app/index.tsx`, sekarang bg gradient gold-tint tipis, bukan flat hitam).
- **`LogoMark`/`LogoMarkSmall` prop `forceDark`**: fix bug — kedua komponen ini baca `useTheme()` sendiri untuk warna subtext "INDONESIA" (hitam di light mode). Karena layar Figma dark-only tidak mengubah `ThemeContext` global, kalau state theme app kebetulan "light", subtext jadi nyaris tak kelihatan di atas bg gelap. `forceDark` (dipakai di semua layar `(auth)` + `welcome.tsx`) memaksa subtext putih terlepas dari theme global.
- **Onboarding Skip**: dipindah ke header top-right (selalu visible di semua slide non-terakhir), bukan lagi tombol kecil di bawah CTA.
- **Popup icon**: `LocationSearchSheet` (tombol close → `XMarkIcon`) dan `OtpInput` (tombol hapus → `BackspaceIcon`) dipindah dari glyph/teks polos ke `react-native-heroicons`, selaras sama sistem icon layar auth lainnya. `LocationSearchSheet` juga sekarang tampilkan pesan error kalau fetch Nominatim gagal (sebelumnya gagal senyap, list kosong tanpa penjelasan) dan pesan "tidak ditemukan" saat hasil kosong. `DateField` sekarang punya icon `CalendarDaysIcon` prefix (selaras field lain yang berikon) + border gold saat picker terbuka (meniru state focus input lain) + default tanggal picker digeser ke ~20 tahun lalu (bukan hari ini) supaya user tidak tanpa sadar konfirmasi hari-ini sebagai tanggal lahir. OTP: kode di-reset otomatis setelah verifikasi gagal (sebelumnya nyangkut 6 digit salah, user harus hapus manual).
- **`components/auth/AutoRotatingBackground.tsx`**: background foto auto-cycle + crossfade (6 detik/foto) dari 4 foto stand-in "wanita berolahraga" (`assets/auth/hero-sign-in.jpg` + `onboarding-1/2/3.jpg`). Dipakai di `sign-in/index.tsx` (ganti `ImageBackground` statis) dan `welcome.tsx` (ganti `expo-image` statis) supaya kedua layar terasa hidup, bukan foto diam.
- **Dead code (dibiarkan, belum dihapus)**: `app/(auth)/sign-up/index.tsx` (versi Figma-token lama, orphan — tidak ke-route dari mana pun) dan `app/(auth)/login/index.tsx` (fallback lama, masih jadi target beberapa error-path). Jangan bingung dengan `app/(auth)/signup/` (tanpa strip, live) yang justru berisi wizard baru.
- Layar trainer existing (`app/trainer/specializations`, `certificate`, `availability`, `address`) **tetap hidup** sebagai layar edit pasca-onboarding — wizard menulis ke tabel yang sama lewat helper `lib/trainer/*Actions.ts` yang sama-sama dipakai kedua sisi.

## Sistem Lokasi Customer

- **Customer** menggunakan **koordinat AsyncStorage** (`customer_selected_workout_location_v1`, diset via Gym Hub / location-picker) untuk: pencarian trainer, detail trainer, dan checkout booking.
- **Trainer** tetap menggunakan `trainer.locations` (JSONB di DB) untuk manajemen lokasi pelayanan.
- `customer.locations` (DB JSONB): **tidak lagi ditulis** dari kode. Migration SQL tersedia untuk drop/clear kolom ini — user jalankan manual.
- Hook baru: `hooks/customer/useWorkoutLocation.ts` — membaca AsyncStorage dan expose `{ location, loading, reload }`.
- `bookings.address` diisi dari workout location: `{ name, phone: "", address, latitude, longitude }`.
- Screen `/customer/address` dan `/customer/address/updateAddress` **dihapus** dari navigasi customer (tidak relevan).

## Booking & Session Status Flow
- **Lead time**: minimal booking 1 jam dari sekarang (`MIN_LEAD_HOURS = 1`), konsisten antara daftar slot (`calendarsessions.tsx`) dan validasi checkout (`booking/index.tsx`). Aturan ini selaras dengan window notifikasi konfirmasi trainer (reminder T-31..90 menit, auto-cancel T-30 menit di `pending_confirmation_auto_cancel.sql`).
- **Status sesi awal**: semua sesi baru dibuat dengan `status: "pending_confirmation"` — baik flow online (insert langsung di `booking/index.tsx`) maupun flow paket (dikirim ke RPC `consume_package_session_and_create_booking`).
- **Webhook pembayaran** (`supabase/functions/pakasir-webhook`): hanya mengubah status di tabel `payments` & `customer_package_session`. TIDAK mengubah `sessions[].status`. Sesi tetap `pending_confirmation` setelah dibayar sampai trainer mengkonfirmasi.
- **Konfirmasi trainer**: `pending_confirmation → upcoming` dilakukan trainer lewat kalender (`useTrainerCalendarRealtime.confirmBooking`). Tanpa konfirmasi, auto-cancel berlaku di T-30 menit.
- **Tambah sesi (customer)**: `AddSessionModal` di `app/customer/activity/index.tsx` memilih tanggal via kalender dan jam via slot yang dihitung dari `trainer_availability` (filter kategori, exclude jadwal bentrok, lead-time 1 jam). Sesi tambahan masuk dengan `pending_confirmation`.
- **Sesi status campuran**: 1 booking bisa punya banyak sesi dengan status berbeda (mis. 2 `upcoming` + 1 `pending_confirmation`). Tetap ditampilkan sebagai 1 kartu booking, tapi `BookingCard` punya bagian **detail sesi expandable** yang menampilkan status per-sesi; kartu ditandai "status campuran".
- **Tambah sesi dari Gym Hub (TrainingDetailModal)**: tombol **Tambah Sesi** hanya muncul saat `statusGroup === "upcoming"`. Pilih tanggal+jam → navigate `/customer/booking` dengan param `skipTnc=true` → langsung ke pembayaran (lewati FAQ/TNC). Booking page auto-accept TNC dan menyembunyikan `TncAgreementCard` saat `skipTnc=true`.
- **Ajukan Kendala (TrainingDetailModal)**: tombol **Ajukan Kendala** muncul kecuali sesi `cancelled`/`completed`. Form: nama customer (auto dari `profile.full_name`), trainer+sesi (auto dari item), teks kendala (wajib), bukti foto (maks 3, `expo-image-picker` → upload ke storage bucket `training-session-photos/complaints/`). Insert ke tabel `booking_complaints` + notifikasi ke trainer. Tombol **Pesan Ulang** dihapus dari modal.

## Trainer Verification Gating
- Status verifikasi trainer dibaca via `useVerificationStatus()` (tabel `verifications`, nilai: `empty|pending|approved|rejected`).
- **Akses fitur trainer dikunci sampai `approved`**: menu History/Schedule/Availability di `app/trainer/index.tsx` tampil terkunci (ikon gembok + redup) dan mengarahkan ke `/trainer/profile/verify`. Layar `trainer/history`, `trainer/trainercalendar`, `trainer/timetrainer` juga punya **guard** (empty-state "Butuh Verifikasi") sebagai pertahanan kedua terhadap deep-link.
- **Customer hanya melihat trainer `approved`**: `hooks/trainer/useTrainerRealtime.ts` memfilter daftar trainer dengan query `verifications` (status=approved) sebelum menampilkan.

## Trainer Session Control (per-sesi)
- Aksi sesi di `hooks/trainer/useTrainerCalendarRealtime.ts` bersifat **per-sesi** (match `date`+`time`), bukan seluruh booking: `confirmSession`, `rejectSession`, `startSession`, `cancelWithin1Hour`, plus `finishSession` lewat layar TrainingFinish.
- **Satu in_progress per trainer**: `startSession` menolak bila ada sesi lain (lintas booking) berstatus `in_progress`.
- **Urut waktu**: `firstActionableSession()` menentukan sesi aktif paling awal; hanya sesi itu yang boleh `Mulai`. Sesi jam berikutnya terkunci sampai sesi sebelumnya selesai/batal.
- UI `app/trainer/trainercalendar/index.tsx`: daftar sesi di detail modal punya tombol aksi per-baris (Konfirmasi/Tolak/Mulai/Selesaikan/Batalkan) dengan state terkunci + alasan.
- **Training history trainer** (`app/trainer/history/index.tsx`): tiap sesi = 1 kartu (per-sesi), dikelompokkan ke section status (Pending Payment/Completed/Ongoing/Perlu Konfirmasi/Upcoming/Cancelled) agar sesi beda status tidak tergabung membingungkan; label "Sesi X/Y" ditampilkan.

## Customer Health Document (Health Assessment)
- Menu "Dokumen Kesehatan (PAR-Q)" di `components/ui/ProfileScreen.tsx` (khusus customer) → `app/customer/health-document/index.tsx`.
- Layar membaca `customer_health_profiles` (1 baris per customer: `goals_data`, `parq_data`, `lifestyle_data`, `body_measurement_data`, `physical_data`, `filled_by_trainer_name`, `updated_at`), menampilkan ringkasan 5 section (Goals/PAR-Q/Lifestyle/Body Measurement/Physical) + sorot section "Perlu Perhatian" (medical conditions, previous injury, medication=Yes, movement limitation=Yes). Selalu dapat diakses (saat pelatihan berjalan maupun setelah selesai).


## Riwayat Pengembangan Lanjutan (Detail per Role)

File ini di-split agar tidak melebihi batas ukuran. Arsitektur inti & aturan alur bisnis inti ada di atas. Riwayat detail per fase pengembangan (Figma rebuild, QA live testing, bug fix log) dipecah per role:

- [context-trainer.md](context-trainer.md) — Trainer Bookings Fase 1-5, Figma_Trainer Rebuild (Auth/Home/Chat/Calendar/Bookings/Profile/dst), semua QA Live Testing Trainer (S1-S31, G1-G7), bug fix log sisi trainer.
- [context-customer.md](context-customer.md) — Figma_Customer Rebuild Fase 1-2 (Sign In/Sign Up, Home), Loading bermerek & popup konsisten, Health Assessment PDF/email, i18n & penghapusan light/dark mode, Push Notification & device token.

---

## Documentation Sync Rule
Setiap kali ada perubahan pada script, tampilan, ataupun logika alur program, file dokumentasi ini ([context.md](context.md), [context-trainer.md](context-trainer.md), [context-customer.md](context-customer.md)), [design.md](design.md), dan [agents.md](agents.md) harus diperbarui agar selaras dengan perubahan tersebut.
