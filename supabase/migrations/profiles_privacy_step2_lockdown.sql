-- supabase/migrations/profiles_privacy_step2_lockdown.sql
-- TAHAP 2 pengamanan `profiles` — PRASYARAT: profiles_privacy_step1_public_view.sql sudah
-- di-apply DAN app sudah memakai `profiles_public` / RPC (commit "fix(security): profiles ...").
--
-- Efek: user login hanya bisa membaca baris `profiles` MILIKNYA SENDIRI (policy
-- profiles_select_own), admin tetap semua (admin_read_profiles). Realtime `profiles` juga
-- hanya mengirim baris yang boleh dibaca pemilihnya, jadi PII tidak lagi ikut ter-broadcast.
--
-- ROLLBACK (mengembalikan perilaku lama):
--   create policy profiles_select_authenticated on public.profiles
--     for select to authenticated using (true);

-- Trigger ini dijalankan sebagai pemanggil (invoker) dan membaca nama customer dari
-- profiles; jadikan definer supaya tidak bergantung pada hak baca pemanggil.
alter function public.notify_trainer_on_payment_success() security definer;
alter function public.notify_trainer_on_payment_success() set search_path = public;

drop policy if exists profiles_select_authenticated on public.profiles;
