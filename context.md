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

## Core Directory Structure
- [`/app`](app): Contains file-based route definitions.
  - `(auth)`: Login, signup, role selection, password recovery. Supported with seamless floating switches for dynamic theme toggling.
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

## Customer Health Document (PAR-Q)
- Menu "Dokumen Kesehatan (PAR-Q)" di `components/ui/ProfileScreen.tsx` (khusus customer) → `app/customer/health-document/index.tsx`.
- Layar membaca `customer_health_profiles` (1 baris per customer: `parq_data`, `lifestyle_data`, `filled_by_trainer_name`, `updated_at`), menampilkan ringkasan PAR-Q (sorot jawaban "Ya"/risiko) & gaya hidup. Selalu dapat diakses (saat pelatihan berjalan maupun setelah selesai).

## Push Notifications & Device Token
- Token Expo disimpan di tabel `push_tokens(user_id, token, platform)` dengan unique `(user_id, token)`; lookup pengiriman by `user_id` saja (tanpa kolom role).
- `lib/auth/registerPushToken.ts`: saat registrasi (dipanggil tiap login), token device **dilepas dari user lain** (`DELETE WHERE token = ? AND user_id <> current`) sebelum upsert ke user aktif. Ini mencegah notifikasi akun lama (mis. trainer) masuk ke device setelah ganti ke akun customer di device yang sama.
- `lib/profile.ts` `handleLogout()`: memanggil `unregisterPushToken()` sebelum `signOut` pada logout normal (saat sesi masih aktif), kecuali `afterDelete`.

---

## Documentation Sync Rule
Setiap kali ada perubahan pada script, tampilan, ataupun logika alur program, file dokumentasi ini ([context.md](context.md)), [design.md](design.md), dan [agents.md](agents.md) harus diperbarui agar selaras dengan perubahan tersebut.
