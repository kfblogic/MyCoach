-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Sprint 8 rombak panel admin: moderasi konten buatan pengguna.
--
-- Menyembunyikan, bukan menghapus. Ulasan dan komentar adalah bukti dalam
-- sengketa antara customer dan trainer; sekali dihapus, tidak ada cara
-- merekonstruksinya saat komplain naik. `hidden_at` menyimpan barisnya utuh
-- sambil menghentikan tampilannya, dan `hidden_by` mencatat siapa yang
-- memutuskan.

alter table public.training_feedbacks
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references auth.users(id);

-- CATATAN: diperiksa langsung ke database, `trainer_video_comments` TERNYATA
-- BELUM ADA — customer_video_feed.sql yang membuatnya belum pernah dijalankan.
-- Dibuat di sini supaya moderasi komentar tidak menunggu berkas lain, dan tetap
-- aman kalau berkas itu dijalankan belakangan.
create table if not exists public.trainer_video_comments (
  id         uuid primary key default gen_random_uuid(),
  video_id   uuid not null references public.trainer_videos(id) on delete cascade,
  author_id  uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.trainer_video_comments enable row level security;

create index if not exists trainer_video_comments_video_idx
  on public.trainer_video_comments (video_id, created_at desc);

drop policy if exists trainer_video_comments_public_read on public.trainer_video_comments;
create policy trainer_video_comments_public_read on public.trainer_video_comments
  for select to authenticated using (true);

drop policy if exists trainer_video_comments_own_write on public.trainer_video_comments;
create policy trainer_video_comments_own_write on public.trainer_video_comments
  for insert to authenticated with check (author_id = (select auth.uid()));

alter table public.trainer_video_comments
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references auth.users(id);

alter table public.trainer_videos
  add column if not exists moderation_status text not null default 'approved',
  add column if not exists moderation_note   text,
  add column if not exists moderated_by      uuid references auth.users(id),
  add column if not exists moderated_at      timestamptz;

-- Default 'approved', bukan 'pending': video yang sudah tayang tidak boleh
-- ikut hilang begitu migrasi ini dijalankan.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.trainer_videos'::regclass
      and conname  = 'trainer_videos_moderation_check'
  ) then
    alter table public.trainer_videos
      add constraint trainer_videos_moderation_check
      check (moderation_status in ('approved', 'pending', 'rejected'));
  end if;
end $$;

create index if not exists training_feedbacks_hidden_idx
  on public.training_feedbacks (hidden_at)
  where hidden_at is not null;

create index if not exists trainer_video_comments_hidden_idx
  on public.trainer_video_comments (hidden_at)
  where hidden_at is not null;

create index if not exists trainer_videos_moderation_idx
  on public.trainer_videos (moderation_status)
  where moderation_status <> 'approved';

comment on column public.training_feedbacks.hidden_at is
  'Disembunyikan admin. Baris tetap ada sebagai bukti; aplikasi menyaringnya di query.';

-- ── CATATAN PENTING: policy customer-facing sengaja TIDAK disentuh ───────────
--
-- Idealnya `and hidden_at is null` ditambahkan ke policy SELECT yang dipakai
-- customer pada training_feedbacks dan trainer_video_comments, supaya
-- penyembunyian ditegakkan di database.
--
-- Itu belum dilakukan karena policy-nya tidak ditulis di repo ini dan isinya
-- belum diketahui — mengubah policy yang belum pernah dibaca bisa memutus
-- akses baca customer yang sekarang berjalan normal. Snapshot pg_policies
-- diminta di README_live_state_2026-08.md; setelah ada, jalankan ALTER-nya
-- berdasarkan definisi asli, bukan tebakan.
--
-- Sampai saat itu, penyaringan dilakukan di query aplikasi (hooks yang membaca
-- kedua tabel sudah menambahkan `.is("hidden_at", null)`). Cukup untuk
-- pengguna aplikasi, tapi bukan penegakan tingkat database — pemegang anon key
-- yang membuat query sendiri masih bisa membaca baris tersembunyi.
