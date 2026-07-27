# HANDOFF — Lanjutan Trainer Bookings (untuk sesi berikutnya)

Prompt siap-pakai buat sesi Claude Code berikutnya. Paste seluruh isi file ini sebagai prompt awal.

## Konteks

Sedang mengerjakan rombak tampilan Bookings trainer (`plan/Bookings/`, referensi visual `Figma_Trainer/Bookings/`). Fase 1-5 + Reschedule + Coach Notes SUDAH SELESAI dan sudah live (kode + migration Supabase sudah di-apply, sudah di-commit & push ke `origin/main`). **Baca dulu semua section "Trainer Bookings — ..." di `context.md`** sebelum kerja apapun — semua keputusan arsitektur & gotcha ada di sana.

## PALING PENTING: nama file Figma sering TIDAK MATCH isi gambarnya

Ini bukan insiden sekali — sudah kejadian berulang di fase 1-3. **WAJIB buka gambar PNG aktual dengan Read tool sebelum baca ulang teks plan.md mana pun atau mulai coding.** Isi gambar Figma = source of truth, teks plan.md sering salah tebak dari nama file.

Contoh yang sudah ketahuan:
- "Booking Successful.png" → isinya form "Complete the Final Evaluation", bukan notifikasi sukses.
- "Cancelled.png" → detail booking couple/group lengkap, bukan simple cancel-screen.
- "Start Your First Session.png" → modal pilihan Start Training vs Complete Assessment, bukan empty-state.
- "Active Bookings/Detail.png", "Session Plan.png", "Attachments.png" → ternyata **1 shell yang sama** (progress bar "Session N/5" + address card + tab pill Detail/Session/Attachments + bottom bar Chat+aksi kontekstual), bukan 3 layar terpisah.
- "Attachments.png" (Active & Completed) → BUKAN photo-grid sama sekali. Active = empty-state "No Attachments". Completed = link Health Assessment + ringkasan evaluasi akhir read-only. (Fase 3 akhirnya dibangun sebagai photo-grid tetap, tapi itu KEPUTUSAN EKSPLISIT user mengabaikan Figma demi ikut teks plan.md — bukan default yang benar untuk kasus lain.)

**Pola kerja yang terbukti jalan**: cek gambar dulu → kalau mismatch, laporkan ke user pakai AskUserQuestion (tampilkan opsi: ikut Figma vs ikut teks plan.md vs skip) → baru eksekusi sesuai jawaban.

## Keputusan arsitektur penting yang sudah diambil

- **TIDAK membangun tab-shell baru** (Detail/Session/Attachments + progress bar) yang muncul di banyak gambar Figma "Active Bookings/*". Semua fitur baru (Session Plan, Attachments) di-reuse ke bottom-sheet detail booking existing di `app/trainer/schedule/index.tsx`. Kalau mau ambil fase yang menyentuh Confirm.png/Pending Confirm.png/Ready.png, cek dulu apakah itu juga bagian shell yang sama sebelum bikin layar baru — kemungkinan besar iya, dan keputusannya kemungkinan sama: reuse bottom-sheet, jangan bikin shell.
- **Migration Supabase**: pakai Supabase MCP (`mcp__claude_ai_Supabase__apply_migration`, project_id `udarzatkwekcxrzekbkn`, nama project "MyCoach"). `ALTER TABLE ADD COLUMN` biasanya lolos tanpa approval tambahan; `CREATE TABLE` baru kadang kena blokir auto-mode classifier — kalau itu terjadi, minta izin eksplisit ke user via AskUserQuestion, jangan coba workaround.
- Token warna modal dark-only trainer: `GOLD="#C79B44"`, `GOLD_LIGHT="#E7CA66"`, `CARD="#1A1812"`, `CARD2="#1F1E1A"`, `TEXT="#F3E8C9"`, `TEXT_SUB="#A89060"`, `BORDER="#2E2A1E"` (dipakai konsisten di `CustomerHealthModal.tsx`, `StartChoiceModal.tsx`, `AddSessionPlanModal.tsx`, `ShareNotesModal.tsx`).
- Resolusi peserta couple/group: `bookings.members.member_ids` (array kode customer) → tabel `customer` (kolom `customer_id` = kode) → tabel `profiles` (by `customer.id`). Pola ini dipakai berulang (`booking-cancelled/[bookingId].tsx`, `training-finish/index.tsx`) — reuse lagi kalau perlu resolve peserta lagi.
- Selalu jalankan `npx tsc --noEmit -p .` setelah edit, sebelum lapor selesai.

## Yang SUDAH dibangun (jangan dibangun ulang)

1. `app/trainer/schedule/StartChoiceModal.tsx` — pilihan Start Training/Complete Assessment sebelum health check.
2. `app/trainer/booking-cancelled/[bookingId].tsx` — detail booking cancelled full-screen.
3. `app/trainer/booking-evaluation/[bookingId].tsx` — form Complete Final Evaluation + tombol trigger di history (completed section).
4. `app/trainer/schedule/AddSessionPlanModal.tsx` + tabel `session_plans` — rencana sesi per-booking.
5. `components/trainer/SessionAttachmentsModal.tsx` + tabel `booking_attachments` — photo grid active/completed.
6. `app/trainer/training-finish/ShareNotesModal.tsx` + tabel `session_notes` — share catatan sesi single/group, auto-trigger setelah Finish Session submit.
7. `app/trainer/schedule/CustomerHealthModal.tsx` — **rebuild total** jadi wizard 5-step chip-based (Goals→PAR-Q→Lifestyle→Body Measurement→Physical) sesuai Figma, menggantikan modal 2-step lama. Kolom baru `goals_data`/`body_measurement_data`/`physical_data` + shape ulang `parq_data`/`lifestyle_data` di `customer_health_profiles`. `app/customer/health-document/index.tsx` ikut disesuaikan. Deviasi: tombol "Download PDF" di summary view tidak dibangun (butuh lib PDF, di luar scope).

Tabel Supabase yang sudah live: `bookings.training_recommendation`/`.nutrition_recommendation`/`.final_evaluation_submitted_at`, `session_plans`, `booking_attachments`, `session_notes`, `customer_health_profiles.goals_data`/`.body_measurement_data`/`.physical_data`.

## Status (2026-07-21): SEMUA kandidat dari daftar awal SELESAI

Kelima kandidat (diselesaikan urutan 5→1→2→3→4) sudah dikerjakan:

1. ~~Verifikasi Confirm/Pending Confirm/Ready.png~~ — konfirmasi shell existing sudah handle, gap kecil: rencana sesi tampil inline per-baris + ikon pensil (ganti tombol umum lama).
2. ~~Reschedule (trainer-initiated)~~ — sudah fungsional sebelumnya (`history/index.tsx`), ditambah entry point di bottom-sheet `schedule/index.tsx` (reuse flow existing, bukan modal Figma baru). Logic di-extract ke `hooks/trainer/useRescheduleDraft.ts`.
3. ~~Verifikasi Finish Session.png~~ — tidak ada perubahan (gambar cuma shell, bukan form; plan.md salah tebak field rating/checkbox).
4. ~~Verifikasi Completed Bookings/Session.png~~ — elemen baru "Coach Notes" ternyata cuma presentasi lain `training_session_reports.feedback` existing; ditambahkan sebagai blok collapsible di `history/index.tsx` + `schedule/index.tsx`.
5. ~~Health Assessment wizard~~ — rebuild total jadi 5-step chip-based sesuai Figma.

Detail lengkap tiap item ada di `context.md` (section "Trainer Bookings — ..."). Commit terkait: cek `git log` untuk hash commit fase-fase ini.

## Status (2026-07-22): 4 kandidat terakhir SELESAI juga

1. ~~`Completed Bookings/Attachments.png`~~ — dicek, bukan photo-grid (konsisten pola lama). Gap nyata ditemukan & ditutup: chip "Isi/Lihat Evaluasi Akhir" (selalu ada) + chip "Health Assessment" baru di section Completed `history/index.tsx`. Bonus: fix bug `app/trainer/customer-health/[customerId].tsx` yang masih baca shape data lama sebelum Fase 5 (crash untuk data baru) — sekarang pakai shared helper `lib/health/healthRows.ts`.
2. ~~`Bookings/Active.png`, `Cancelled.png`, `Completed.png`~~ — screen baru `app/trainer/bookings/index.tsx` (list per-booking, tab Active/Completed/Cancelled). App tidak punya bottom-tab bar seperti Figma → entry point dipasang sebagai menu card baru di dashboard (`app/trainer/index.tsx`), bukan bottom-nav baru. Detail lengkap keputusan/simplifikasi di `context.md` section "Trainer Bookings — Bookings tab baru".

Semua 29 file PNG di `Figma_Trainer/Bookings/` sudah dibuka & dibandingkan. **Belum ada kandidat baru yang diketahui** — kalau user minta lanjut lagi, tanya dulu apa scope-nya (tidak ada lagi gambar Figma tersisa untuk di-cross-check otomatis).

`npx tsc --noEmit -p .` bersih setelah semua perubahan di atas. Belum di-commit — tanya user dulu sebelum commit/push (aturan CLAUDE.md project).

## Cara mulai sesi berikutnya (kalau ada scope baru)

1. Baca semua section "Trainer Bookings — ..." di `context.md` (banyak gotcha & keputusan tersimpan di sana).
2. Kalau user minta fitur/perbaikan baru di area Bookings, cek dulu apakah sudah ke-cover oleh salah satu dari: `history/index.tsx` (per-sesi), `schedule/index.tsx` (bottom-sheet detail aktif), `bookings/index.tsx` (list per-booking, baru), `booking-cancelled/[bookingId].tsx`, `booking-evaluation/[bookingId].tsx` — sebelum bikin layar baru.
3. Kalau ada mismatch Figma vs plan.md atau konten ambigu → AskUserQuestion, jangan menebak sendiri untuk keputusan yang menyentuh data booking live.
4. `npx tsc --noEmit -p .` sebelum lapor selesai, update `context.md` + `CLAUDE.md` + file HANDOFF ini.
5. Migration Supabase baru (kalau perlu) → Supabase MCP, project_id `udarzatkwekcxrzekbkn`, nama project "MyCoach".
6. Jangan commit ataupun push tanpa tanya user dulu.
