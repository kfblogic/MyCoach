-- Perf/security cleanup for trainer_schedule_blocks / trainer_videos / trainer_reviews
-- (flagged by Supabase advisors after initial creation this session).

-- 1) Missing FK indexes
create index if not exists trainer_reviews_booking_id_idx on public.trainer_reviews (booking_id);
create index if not exists trainer_reviews_category_id_idx on public.trainer_reviews (category_id);
create index if not exists trainer_reviews_customer_id_idx on public.trainer_reviews (customer_id);
create index if not exists trainer_videos_category_id_idx on public.trainer_videos (category_id);

-- 2) RLS policies: wrap auth.uid() in (select ...) so it's evaluated once per
-- query instead of per row (Supabase perf lint: auth_rls_initplan).
drop policy if exists "trainer manages own schedule blocks" on public.trainer_schedule_blocks;
create policy "trainer manages own schedule blocks"
  on public.trainer_schedule_blocks
  for all
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id);

drop policy if exists "trainer views own reviews" on public.trainer_reviews;
create policy "trainer views own reviews"
  on public.trainer_reviews for select
  using ((select auth.uid()) = trainer_id or (select auth.uid()) = customer_id);

drop policy if exists "customer inserts own review" on public.trainer_reviews;
create policy "customer inserts own review"
  on public.trainer_reviews for insert
  with check ((select auth.uid()) = customer_id);

-- 3) trainer_videos: "manages own" was FOR ALL, overlapping with the public
-- SELECT policy (multiple_permissive_policies lint). Scope it to write-only.
drop policy if exists "trainer manages own videos" on public.trainer_videos;
create policy "trainer manages own videos writes"
  on public.trainer_videos
  for insert
  with check ((select auth.uid()) = trainer_id);

create policy "trainer manages own videos updates"
  on public.trainer_videos
  for update
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id);

create policy "trainer manages own videos deletes"
  on public.trainer_videos
  for delete
  using ((select auth.uid()) = trainer_id);

-- 4) Fix mutable search_path warning on the new PIN reset function.
alter function public.trainer_reset_pin(text) set search_path = public;
