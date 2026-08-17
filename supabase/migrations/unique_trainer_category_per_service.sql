-- supabase/migrations/unique_trainer_category_per_service.sql
-- Satu trainer cuma boleh punya 1 layanan per kategori (app-level guard sudah ada
-- di lib/trainer/specializationActions.ts, ini penutup di level DB supaya race
-- condition / jalur lain tidak bisa lagi bikin data dobel seperti yang ditemukan
-- & dibersihkan manual pada trainer bc6b6cb0-a43a-4224-bb65-8e989c0cfa60).
alter table public.trainer_specializations
  add constraint trainer_specializations_trainer_category_unique
  unique (trainer_id, category_id);

alter table public.trainer_availability
  add constraint trainer_availability_trainer_category_unique
  unique (trainer_id, service_category_id);
