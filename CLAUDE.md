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
- **Trainer Bookings — Gap Completed Attachments (eval + Health Assessment link)**: chip "Isi/Lihat Evaluasi Akhir" (selalu tampil, reuse form existing) + chip baru "Health Assessment" ditambahkan di section Completed `app/trainer/history/index.tsx`. Ditemukan & diperbaiki bug: `app/trainer/customer-health/[customerId].tsx` masih baca shape lama sebelum Fase 5 (crash untuk data baru) — di-rebuild pakai shared helper `lib/health/healthRows.ts` (dipakai bareng `customer/health-document/index.tsx`). Detail di [context.md](context.md#trainer-bookings--verifikasi-completed-bookingsattachmentspng-gap-eval--health-assessment-link).
- **Trainer Bookings — Screen baru "Bookings"**: `app/trainer/bookings/index.tsx` (list per-booking, tab Active/Completed/Cancelled, entry point menu card baru di dashboard `app/trainer/index.tsx`) — app tidak punya bottom-tab bar seperti Figma, jadi TIDAK dibangun sebagai bottom-nav. Beda granularity dari History (per-booking vs per-sesi), bukan duplikat. Routing tap kartu beda per tab (Active→schedule, Completed→history, Cancelled→booking-cancelled) karena masing-masing hook sumber datanya beda cakupan. Detail & daftar simplifikasi di [context.md](context.md#trainer-bookings--bookings-tab-baru-figma_trainerbookingsbookingsactivecancelledcompletedpng).

> Catatan: bila perubahan menyentuh alur program di atas, **perbarui juga CLAUDE.md** agar tetap selaras.

## Dokumentasi Project

File berikut harus selalu sinkron dengan kode — update jika ada perubahan:

@agents.md
@context.md
@design.md
