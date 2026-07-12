-- ============================================================
-- Auth wizard (Intro & Login rebuild) — kolom baru
-- Jalankan manual di Supabase SQL editor.
--
-- Catatan lokasi kolom (dikonfirmasi dari lib/profile.ts):
-- bio/gender/weight/height sudah ada di `profiles` (shared customer+trainer),
-- jadi birth_date ikut ditaruh di sana juga, bukan di `customer`/`trainer`.
-- ============================================================

-- Shared: dipakai wizard customer & trainer step 1 (birthdate)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS birth_date DATE;

-- Customer: step "Personalize Your Experience" (7 kategori minat, multi-select)
ALTER TABLE customer ADD COLUMN IF NOT EXISTS fitness_interests TEXT[] DEFAULT '{}';

-- Trainer: step "Build Your Coaching Profile" (pill +1/1-3/4-7/8+ years)
ALTER TABLE trainer ADD COLUMN IF NOT EXISTS years_experience TEXT;

-- Trainer: Service Settings sub-flow (pill 30/60/90 menit)
ALTER TABLE trainer_availability ADD COLUMN IF NOT EXISTS session_duration_minutes INT;
