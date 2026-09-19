-- supabase/migrations/customer_video_views_dedupe.sql
-- Bagian 1 (view counter) dari customer_video_feed.sql yang ternyata BELUM ter-apply di produksi:
-- RPC lama menaikkan views tanpa batas, jadi siapa pun bisa menggelembungkan views (QA 2026-09).
-- Idempoten. Jalankan: npx -y supabase@latest db query --linked --project-ref <ref> -f <file ini>
-- ROLLBACK: kembalikan fungsi lama (update trainer_videos set views = coalesce(views,0)+1 where id = p_video_id).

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
