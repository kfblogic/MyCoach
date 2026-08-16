-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Tabel `exercises` dibuat dengan catatan eksplisit "managed manually via SQL
-- (admin), not CRUD from app" — tidak ada satu pun policy tulis, jadi pustaka
-- gerakan hanya bisa diubah lewat SQL editor. Panel admin sekarang mengelolanya.
--
-- CATATAN: diperiksa langsung ke database, tabel ini TERNYATA BELUM ADA sama
-- sekali — exercise_library.sql memang ditandai belum di-apply di CLAUDE.md.
-- Jadi berkas ini membuatnya lebih dulu, bukan sekadar menambahkan policy ke
-- tabel yang diasumsikan sudah ada.

create table if not exists public.exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_groups text[] not null default '{}',
  steps         jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);

alter table public.exercises enable row level security;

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
