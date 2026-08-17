-- supabase/migrations/video_views_no_dedupe.sql
-- customer_video_feed.sql membatasi views ke 1x/user/hari lewat tabel dedupe
-- trainer_video_views. Keputusan user: views harus naik SETIAP kali video
-- dibuka/ditonton, termasuk berulang oleh user yang sama di hari yang sama.
-- Ganti fungsinya jadi increment polos, tanpa cek dedupe. Tabel dedupe lama
-- dibiarkan ada (tidak dipakai lagi) — bukan sesuatu yang perlu di-drop.

create or replace function public.increment_video_view(p_video_id uuid)
returns void
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
begin
  if auth.uid() is null or p_video_id is null then
    return;
  end if;

  update public.trainer_videos
     set views = coalesce(views, 0) + 1
   where id = p_video_id;
end;
$$;

revoke execute on function public.increment_video_view(uuid) from public;
revoke execute on function public.increment_video_view(uuid) from anon;
grant execute on function public.increment_video_view(uuid) to authenticated;
