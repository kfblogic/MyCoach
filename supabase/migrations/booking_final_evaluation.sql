-- ============================================================
-- Final Evaluation (trainer) — kolom baru di bookings
-- Jalankan manual di Supabase SQL editor.
--
-- Dipakai screen app/trainer/booking-evaluation/[bookingId].tsx
-- (Figma "Booking Successful.png" — isi sebenarnya "Complete the Final
-- Evaluation", ditampilkan setelah semua sesi booking selesai).
-- "Coach Notes" di screen itu read-only, dirakit dari
-- training_session_reports.feedback (tabel sudah ada) — bukan kolom baru.
-- ============================================================

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS training_recommendation TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS nutrition_recommendation TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS final_evaluation_submitted_at TIMESTAMPTZ;
