# HANDOFF — Lanjutan Trainer Bookings (untuk sesi berikutnya)

Prompt siap-pakai buat sesi Claude Code berikutnya. Paste seluruh isi file ini sebagai prompt awal.

## Konteks

Sedang mengerjakan rombak tampilan Bookings trainer (`plan/Bookings/`, referensi visual `Figma_Trainer/Bookings/`). Fase 1-4 SUDAH SELESAI dan sudah live (kode + migration Supabase sudah di-apply). **Baca dulu section "Trainer Bookings — Fase 1/2/3/4" di `context.md`** sebelum kerja apapun — semua keputusan arsitektur & gotcha ada di sana.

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

## Yang BELUM dikerjakan (kandidat fase berikutnya)

Urut sesuai prioritas user (2026-07-21): 1 → 2 → 3.

~~1. Verifikasi Confirm/Pending Confirm/Ready.png~~ — **SELESAI**. Konfirmasi dugaan: cuma state lain dari shell Detail/Session/Attachments, sudah dihandle bottom-sheet existing. Gap kecil ditutup: rencana sesi kini tampil inline per-baris + ikon pensil (ganti tombol umum lama). Detail di context.md section "Verifikasi Confirm/Pending Confirm/Ready". **Pending Confirm.png ternyata state reschedule** — jadi cek ulang saat kerjakan item 2.
~~2. Reschedule (trainer-initiated)~~ — **SELESAI**. Ternyata reschedule sudah fungsional sebelumnya (lewat `history/index.tsx`), cuma belum ada entry point di bottom-sheet `schedule/index.tsx`. Ditambah tombol Reschedule per-sesi upcoming + reuse flow existing (bukan bangun modal calendar Figma baru — keputusan eksplisit user). Logic di-extract ke `hooks/trainer/useRescheduleDraft.ts`. Detail di context.md section "Reschedule (trainer-initiated...)". `Active Bookings/Reschedule Bookings.png` ternyata bukan reschedule — isinya fitur baru "Coach Notes" expandable per-sesi (belum dibangun, kandidat masa depan).
3. **Verifikasi Finish Session.png** (`Active Bookings/Finish Session.png`) vs implementasi existing `app/trainer/training-finish/index.tsx` — **BELUM PERNAH dibandingkan langsung ke gambar**, cuma dieksplorasi lewat kode. Ada kemungkinan mismatch juga (rating bintang 1-5 disebut di teks plan.md tapi tidak ada di kode existing).
4. **Verifikasi Completed Bookings/Session.png** vs `SessionDetailModal.tsx` yang direuse dari customer side — juga belum pernah dibandingkan visual langsung.

~~5. Health Assessment wizard~~ — **SELESAI** (lihat item 7 di "Yang SUDAH dibangun" + context.md section Fase 5).

## Cara mulai sesi berikutnya

1. Baca `context.md` section Fase 1-4 (biar tau konvensi & keputusan yang sudah diambil).
2. Tanya user mau ambil kandidat mana dari daftar di atas (pakai AskUserQuestion, seperti pola di sesi sebelumnya).
3. Buka gambar Figma yang relevan pakai Read tool SEBELUM assume apa pun dari teks plan.md.
4. Kalau ada mismatch Figma vs plan.md → lapor ke user, minta arahan (ikut Figma / ikut teks plan.md / skip).
5. Bangun, `tsc --noEmit`, update `context.md` + `CLAUDE.md` (aturan project: WAJIB sinkron dokumentasi tiap ada perubahan alur/UI).
6. Migration baru (kalau perlu) → Supabase MCP, project_id `udarzatkwekcxrzekbkn`.
7. Jangan commit tanpa tanya user dulu (aturan CLAUDE.md project — commit hanya setelah izin eksplisit, tanpa Co-Authored-By/trailer).
