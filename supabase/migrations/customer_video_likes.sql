-- supabase/migrations/customer_video_likes.sql
-- Like/unlike video coach (customer). Pola sama trainer_video_views/comments
-- (customer_video_feed.sql): tabel dedupe + counter denormalized di trainer_videos,
-- tapi like togglable (bukan insert-only) jadi pakai trigger, bukan RPC increment.

alter table public.trainer_videos add column if not exists likes int not null default 0;

create table if not exists public.trainer_video_likes (
  video_id   uuid not null references public.trainer_videos(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);

create index if not exists trainer_video_likes_video_idx on public.trainer_video_likes (video_id);

alter table public.trainer_video_likes enable row level security;

drop policy if exists trainer_video_likes_read on public.trainer_video_likes;
create policy trainer_video_likes_read on public.trainer_video_likes
  for select to anon, authenticated using (true);

drop policy if exists trainer_video_likes_insert_own on public.trainer_video_likes;
create policy trainer_video_likes_insert_own on public.trainer_video_likes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists trainer_video_likes_delete_own on public.trainer_video_likes;
create policy trainer_video_likes_delete_own on public.trainer_video_likes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.trainer_video_likes_sync_count()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  if tg_op = 'INSERT' then
    update public.trainer_videos set likes = coalesce(likes, 0) + 1 where id = new.video_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.trainer_videos set likes = greatest(coalesce(likes, 0) - 1, 0) where id = old.video_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trainer_video_likes_sync_count_trg on public.trainer_video_likes;
create trigger trainer_video_likes_sync_count_trg
  after insert or delete on public.trainer_video_likes
  for each row execute function public.trainer_video_likes_sync_count();

-- Realtime ringan: hanya baris like per video (player memfilter by video_id),
-- bukan listener global tanpa filter.
do $$
begin
  begin
    alter publication supabase_realtime add table public.trainer_video_likes;
  exception when duplicate_object then
    null;
  end;
end $$;
