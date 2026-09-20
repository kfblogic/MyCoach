-- supabase/migrations/training_session_photos_private.sql
-- Uji penetrasi QA 2026-09: bucket `training-session-photos` PUBLIK — foto laporan sesi latihan
-- (wajah/tubuh customer), foto lampiran trainer, dan foto bukti keluhan terbuka bagi siapa pun yang
-- memegang URL. Bucket dijadikan privat; akses lewat signed URL (klien memakai components/ui/SignedImage,
-- createSignedUrl di gym/activity/attachments).
--
-- Path yang dipakai app:
--   trainer-<trainerId>/...        foto laporan sesi (training-finish)
--   attachments/<trainerId>/...    lampiran manual trainer
--   complaints/<customerId>/...    foto bukti keluhan customer
--
-- Policy SELECT (authenticated): pemilik folder; customer pemilik laporan; trainer penerima keluhan;
-- admin (admin_read_training_session_photos sudah ada). Policy SELECT lama bucket ini (mis. yang dibuat
-- lewat dashboard, TO public) dihapus. Policy INSERT/DELETE TIDAK disentuh.
--
-- ROLLBACK: update storage.buckets set public = true where id = 'training-session-photos';

update storage.buckets set public = false where id = 'training-session-photos';

do $$
declare p record;
begin
  for p in
    select policyname, cmd from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') like '%training-session-photos%')
      and policyname <> 'admin_read_training_session_photos'
  loop
    if p.cmd = 'SELECT' then
      execute format('drop policy %I on storage.objects', p.policyname);
    else
      raise notice 'Policy % (cmd %) menyebut bucket ini — tidak disentuh, periksa manual', p.policyname, p.cmd;
    end if;
  end loop;
end $$;

drop policy if exists tsp_select_participants on storage.objects;
create policy tsp_select_participants on storage.objects
  for select to authenticated
  using (
    bucket_id = 'training-session-photos'
    and (
      -- pemilik folder
      name like 'trainer-' || (select auth.uid())::text || '/%'
      or name like 'attachments/' || (select auth.uid())::text || '/%'
      or name like 'complaints/' || (select auth.uid())::text || '/%'
      -- customer pemilik laporan sesi
      or exists (
        select 1 from public.training_session_reports r
        where r.customer_id = (select auth.uid())
          and to_jsonb(r.photo_path) ? storage.objects.name
      )
      -- trainer penerima keluhan
      or exists (
        select 1 from public.booking_complaints c
        where c.trainer_id = (select auth.uid())
          and coalesce(c.photo_paths, '[]'::jsonb) ? storage.objects.name
      )
    )
  );
