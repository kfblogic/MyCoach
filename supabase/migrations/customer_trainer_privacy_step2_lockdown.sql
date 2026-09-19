-- supabase/migrations/customer_trainer_privacy_step2_lockdown.sql
-- TAHAP 2 pengamanan `customer` / `trainer` / `trainer_video_likes`.
-- PRASYARAT: customer_trainer_privacy_step1.sql sudah di-apply DAN app memakai `trainer_public`,
-- RPC `resolve_customer_code` (commit "fix(security): customer & trainer tidak terbaca lintas-user").
--
-- Efek:
--  * `customer`: user hanya membaca barisnya sendiri (+ admin). Tidak ada lagi bocor `locations`,
--    `points`, `referral_code` antar customer.
--  * `trainer`: customer tidak lagi membaca baris `trainer` mentah (total_income/total_points/
--    certificates_draft); data publik lewat view `trainer_public`.
--  * policy `read availability for active trainers (public)` ditulis ulang memakai `trainer_public`
--    (kalau tidak, jadwal trainer hilang untuk customer).
--  * `trainer_video_likes`: hanya like milik sendiri atau video milik trainer (sebelumnya terbaca
--    anon: siapa menyukai apa).
--
-- ROLLBACK:
--   create policy "customers can read all customers" on public.customer for select to authenticated
--     using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'customer'::role));
--   create policy "Customers can view active trainers" on public.trainer for select to authenticated
--     using ((exists (select 1 from public.customer c where c.id = auth.uid())) and is_active = true);
--   create policy trainer_video_likes_read on public.trainer_video_likes for select to anon, authenticated using (true);

-- customer -------------------------------------------------------------------------------------
drop policy if exists "customers can read all customers" on public.customer;
drop policy if exists customer_select_own on public.customer;
create policy customer_select_own on public.customer
  for select to authenticated using (id = auth.uid());

-- trainer --------------------------------------------------------------------------------------
drop policy if exists "Customers can view active trainers" on public.trainer;

drop policy if exists "read availability for active trainers (public)" on public.trainer_availability;
create policy "read availability for active trainers (public)" on public.trainer_availability
  for select to authenticated
  using (exists (select 1 from public.trainer_public tp where tp.id = trainer_availability.trainer_id));

-- likes ----------------------------------------------------------------------------------------
drop policy if exists trainer_video_likes_read on public.trainer_video_likes;
create policy trainer_video_likes_read on public.trainer_video_likes
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.trainer_videos v where v.id = trainer_video_likes.video_id and v.trainer_id = auth.uid())
  );
