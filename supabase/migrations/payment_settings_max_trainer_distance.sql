-- supabase/migrations/payment_settings_max_trainer_distance.sql
-- Batas jarak customer <-> trainer (km), diatur admin lewat web (halaman Pengaturan).
-- Satu nilai global: dipakai pencarian trainer, Home, dan rebook "Coach Sebelumnya" di Gym Hub.
-- Policy sudah ada: "Allow read payment settings" (authenticated, baca) + admin_write_payment_settings.
alter table public.payment_settings
  add column if not exists max_trainer_distance_km numeric not null default 8
  check (max_trainer_distance_km > 0 and max_trainer_distance_km <= 200);
