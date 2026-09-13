-- Block Time / Vacation Mode / Pause New Bookings tersimpan di
-- `trainer_schedule_blocks` sejak Figma_Trainer Home rebuild, tapi TIDAK
-- PERNAH di-enforce di sisi customer (RLS tabel itu cuma `auth.uid() =
-- trainer_id`, jadi customer selalu dapat 0 baris kalau query langsung).
-- Trainer bisa pasang Block Time/Vacation/Pause dan customer tetap bebas
-- mencari & booking dia seperti biasa.
--
-- Sama seperti trainer_verification_status_public_view.sql: view ini
-- mengekspos kolom non-sensitif (trainer_id, kind, start_at, end_at — bukan
-- reason/notes) dan berjalan dengan privilege owner (security_invoker
-- default off) supaya customer bisa membaca tanpa perlu policy SELECT publik
-- di tabel aslinya.
create or replace view public.trainer_schedule_blocks_public as
  select trainer_id, kind, start_at, end_at
  from public.trainer_schedule_blocks
  where end_at > now();

grant select on public.trainer_schedule_blocks_public to authenticated, anon;
