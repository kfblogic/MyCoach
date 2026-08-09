-- supabase/migrations/customer_video_feed.sql
-- Feed video coach untuk customer (Figma_Customer/Home/Videos.png & Videos Player.png).
--
-- SELECT `trainer_videos` sudah publik lewat policy "anyone can view videos"
-- (trainer_videos_and_reviews.sql), jadi tidak ada perubahan izin baca di sini.
-- Yang ditambahkan: penghitung view anti-spam + komentar.

-- =============================================================
-- 1) VIEW COUNTER
-- =============================================================
-- UPDATE trainer_videos hanya untuk pemilik (trainer_videos_reviews_blocks_hardening.sql),
-- jadi customer tidak bisa menaikkan `views` langsung. Tabel dedupe di bawah
-- membatasi 1 view per user per video per hari (WIB).
create table if not exists public.trainer_video_views (
  video_id  uuid not null references public.trainer_videos(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_on date not null default ((now() at time zone 'Asia/Jakarta')::date),
  primary key (video_id, viewer_id, viewed_on)
);

alter table public.trainer_video_views enable row level security;
-- Sengaja tanpa policy: hanya bisa disentuh lewat fungsi security definer di bawah.

create or replace function public.increment_video_view(p_video_id uuid)
returns void
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
declare
  v_inserted uuid;
begin
  if auth.uid() is null or p_video_id is null then
    return;
  end if;

  insert into public.trainer_video_views (video_id, viewer_id)
  values (p_video_id, auth.uid())
  on conflict do nothing
  returning video_id into v_inserted;

  if v_inserted is not null then
    update public.trainer_videos
       set views = coalesce(views, 0) + 1
     where id = p_video_id;
  end if;
end;
$$;

revoke execute on function public.increment_video_view(uuid) from public;
revoke execute on function public.increment_video_view(uuid) from anon;
grant execute on function public.increment_video_view(uuid) to authenticated;

-- =============================================================
-- 2) KOMENTAR
-- =============================================================
create table if not exists public.trainer_video_comments (
  id         uuid primary key default gen_random_uuid(),
  video_id   uuid not null references public.trainer_videos(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists trainer_video_comments_video_idx
  on public.trainer_video_comments (video_id, created_at desc);
create index if not exists trainer_video_comments_author_idx
  on public.trainer_video_comments (author_id);

alter table public.trainer_video_comments enable row level security;

-- `(select auth.uid())` (bukan auth.uid() telanjang) supaya tidak kena lint
-- auth_rls_initplan; policy dipisah per-command supaya tidak kena
-- multiple_permissive_policies — pola sama trainer_videos_reviews_blocks_hardening.sql.
drop policy if exists trainer_video_comments_read on public.trainer_video_comments;
create policy trainer_video_comments_read on public.trainer_video_comments
  for select to anon, authenticated using (true);

drop policy if exists trainer_video_comments_insert_own on public.trainer_video_comments;
create policy trainer_video_comments_insert_own on public.trainer_video_comments
  for insert to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists trainer_video_comments_update_own on public.trainer_video_comments;
create policy trainer_video_comments_update_own on public.trainer_video_comments
  for update to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

drop policy if exists trainer_video_comments_delete_own_or_owner on public.trainer_video_comments;
create policy trainer_video_comments_delete_own_or_owner on public.trainer_video_comments
  for delete to authenticated
  using (
    (select auth.uid()) = author_id
    or exists (
      select 1 from public.trainer_videos v
       where v.id = trainer_video_comments.video_id
         and v.trainer_id = (select auth.uid())
    )
  );

-- Realtime untuk komentar (player memantau perubahan per video_id).
do $$
begin
  begin
    alter publication supabase_realtime add table public.trainer_video_comments;
  exception when duplicate_object then
    null;
  end;
end $$;

-- =============================================================
-- 3) INDEX "Popular"
-- =============================================================
create index if not exists trainer_videos_views_idx
  on public.trainer_videos (views desc, created_at desc);
