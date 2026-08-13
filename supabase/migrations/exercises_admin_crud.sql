-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Tabel `exercises` dibuat dengan catatan eksplisit "managed manually via SQL
-- (admin), not CRUD from app" — tidak ada satu pun policy tulis, jadi pustaka
-- gerakan hanya bisa diubah lewat SQL editor. Panel admin sekarang mengelolanya.

drop policy if exists admin_manage_exercises on public.exercises;
create policy admin_manage_exercises on public.exercises
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Pustaka gerakan dipakai kedua panel aplikasi dan isinya bukan data pribadi.
drop policy if exists exercises_read_authenticated on public.exercises;
create policy exercises_read_authenticated on public.exercises
  for select to authenticated
  using (true);

create index if not exists exercises_name_idx on public.exercises (name);
