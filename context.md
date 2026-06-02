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

## Booking & Session Status Flow
- **Lead time**: minimal booking 1 jam dari sekarang (`MIN_LEAD_HOURS = 1`), konsisten antara daftar slot (`calendarsessions.tsx`) dan validasi checkout (`booking/index.tsx`). Aturan ini selaras dengan window notifikasi konfirmasi trainer (reminder T-31..90 menit, auto-cancel T-30 menit di `pending_confirmation_auto_cancel.sql`).
- **Status sesi awal**: semua sesi baru dibuat dengan `status: "pending_confirmation"` — baik flow online (insert langsung di `booking/index.tsx`) maupun flow paket (dikirim ke RPC `consume_package_session_and_create_booking`).
- **Webhook pembayaran** (`supabase/functions/pakasir-webhook`): hanya mengubah status di tabel `payments` & `customer_package_session`. TIDAK mengubah `sessions[].status`. Sesi tetap `pending_confirmation` setelah dibayar sampai trainer mengkonfirmasi.
- **Konfirmasi trainer**: `pending_confirmation → upcoming` dilakukan trainer lewat kalender (`useTrainerCalendarRealtime.confirmBooking`). Tanpa konfirmasi, auto-cancel berlaku di T-30 menit.
- **Tambah sesi (customer)**: `AddSessionModal` di `app/customer/activity/index.tsx` memilih tanggal via kalender dan jam via slot yang dihitung dari `trainer_availability` (filter kategori, exclude jadwal bentrok, lead-time 1 jam). Sesi tambahan masuk dengan `pending_confirmation`.
- **Sesi status campuran**: 1 booking bisa punya banyak sesi dengan status berbeda (mis. 2 `upcoming` + 1 `pending_confirmation`). Tetap ditampilkan sebagai 1 kartu booking, tapi `BookingCard` punya bagian **detail sesi expandable** yang menampilkan status per-sesi; kartu ditandai "status campuran".

## Push Notifications & Device Token
- Token Expo disimpan di tabel `push_tokens(user_id, token, platform)` dengan unique `(user_id, token)`; lookup pengiriman by `user_id` saja (tanpa kolom role).
- `lib/auth/registerPushToken.ts`: saat registrasi (dipanggil tiap login), token device **dilepas dari user lain** (`DELETE WHERE token = ? AND user_id <> current`) sebelum upsert ke user aktif. Ini mencegah notifikasi akun lama (mis. trainer) masuk ke device setelah ganti ke akun customer di device yang sama.
- `lib/profile.ts` `handleLogout()`: memanggil `unregisterPushToken()` sebelum `signOut` pada logout normal (saat sesi masih aktif), kecuali `afterDelete`.

---

## Documentation Sync Rule
Setiap kali ada perubahan pada script, tampilan, ataupun logika alur program, file dokumentasi ini ([context.md](context.md)), [design.md](design.md), dan [agents.md](agents.md) harus diperbarui agar selaras dengan perubahan tersebut.
