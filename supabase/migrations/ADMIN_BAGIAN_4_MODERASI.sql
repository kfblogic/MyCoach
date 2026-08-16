-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 4 DARI 7: MODERASI
-- =============================================================================
-- Isi: komplain, penandaan chat, sembunyikan konten, pustaka gerakan.
--
-- Jalankan berkas ini SENDIRI di Supabase SQL Editor, lalu lanjut ke bagian
-- berikutnya. Satu run = satu transaksi, jadi memecahnya begini membuat satu
-- pernyataan yang ditolak hanya membatalkan bagian ini — bukan seluruh migrasi.
--
-- Urutannya penting: bagian 1 mendefinisikan is_admin() yang dipakai policy di
-- semua bagian sesudahnya. Selain itu tiap bagian berdiri sendiri.
--
-- Aman diulang. Baca panel Results/Logs setelah Run: bagian yang dilewati
-- menulis baris berawalan "LEWAT:".
-- =============================================================================

-- =============================================================================
-- 8. KOMPLAIN SESI — jalur penyelesaian
-- =============================================================================
-- Ini bukan sekadar "belum ada UI admin". booking_complaints hanya punya policy
-- INSERT dan SELECT sejak dibuat — TIDAK ADA policy UPDATE untuk peran mana
-- pun, jadi kolom status yang default 'open' secara harfiah tidak bisa diubah
-- oleh client apa pun. Setiap komplain yang pernah masuk masih menggantung.

create table if not exists public.booking_complaints (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references public.bookings(id),
  customer_id   uuid not null references auth.users(id),
  trainer_id    uuid not null references auth.users(id),
  customer_name text not null,
  trainer_name  text not null,
  session_date  date,
  session_time  time without time zone,
  description   text not null,
  photo_paths   jsonb default '[]'::jsonb,
  status        text not null default 'open',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.booking_complaints enable row level security;

alter table public.booking_complaints
  add column if not exists resolution_note text,
  add column if not exists resolved_by     uuid references auth.users(id),
  add column if not exists resolved_at     timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.booking_complaints'::regclass
      and conname  = 'booking_complaints_status_check'
  ) then
    alter table public.booking_complaints
      add constraint booking_complaints_status_check
      check (status in ('open', 'investigating', 'resolved', 'rejected'));
  end if;
end $$;

create index if not exists booking_complaints_status_idx
  on public.booking_complaints (status, created_at) where status <> 'resolved';
create index if not exists booking_complaints_booking_idx
  on public.booking_complaints (booking_id);

drop policy if exists admin_manage_complaints on public.booking_complaints;
create policy admin_manage_complaints on public.booking_complaints
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- updated_at punya default tapi tidak pernah diperbarui otomatis.
create or replace function public.touch_booking_complaint()
returns trigger language plpgsql set search_path = 'public' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tg_touch_booking_complaint on public.booking_complaints;
create trigger tg_touch_booking_complaint
  before update on public.booking_complaints
  for each row execute function public.touch_booking_complaint();


-- =============================================================================
-- 9. MONITORING CHAT — penandaan dan penegakan read-only
-- =============================================================================
-- Batasan read-only ditegakkan trigger, bukan sekadar dengan tidak menyediakan
-- tombolnya di panel — UI bisa berubah, trigger tidak. Bentuk tabelnya membuat
-- ini penting: SELURUH thread satu pasangan tersimpan di satu kolom jsonb, jadi
-- satu UPDATE yang salah menghapus seluruh riwayat percakapan sekaligus tanpa
-- jejak.

alter table public.conversations
  add column if not exists flagged_at  timestamptz,
  add column if not exists flagged_by  uuid references auth.users(id),
  add column if not exists flag_reason text;

create index if not exists conversations_flagged_idx
  on public.conversations (flagged_at desc) where flagged_at is not null;
create index if not exists conversations_last_msg_idx
  on public.conversations (last_message_at desc);

drop policy if exists admin_flag_conversations on public.conversations;
create policy admin_flag_conversations on public.conversations
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.conversations_admin_flag_only()
returns trigger
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
begin
  -- Hanya berlaku untuk admin. Trainer dan customer menulis messages seperti
  -- biasa, dan service_role punya auth.uid() null sehingga is_admin() false.
  if (select public.is_admin()) then
    if new.messages is distinct from old.messages then
      raise exception 'Admin tidak boleh mengubah isi percakapan'
        using errcode = 'insufficient_privilege';
    end if;

    -- Membuka percakapan di panel tidak boleh menandainya sudah dibaca bagi
    -- pihak yang sebenarnya belum membaca.
    if new.unread_for_trainer is distinct from old.unread_for_trainer
       or new.unread_for_customer is distinct from old.unread_for_customer then
      raise exception 'Admin tidak boleh mengubah penanda belum dibaca'
        using errcode = 'insufficient_privilege';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists tg_conversations_admin_flag_only on public.conversations;
create trigger tg_conversations_admin_flag_only
  before update on public.conversations
  for each row execute function public.conversations_admin_flag_only();


-- =============================================================================
-- 10. MODERASI — sembunyikan, bukan hapus
-- =============================================================================
-- Ulasan dan komentar adalah BUKTI dalam sengketa antara customer dan trainer.
-- Sekali dihapus tidak ada cara merekonstruksinya saat komplain naik. hidden_at
-- menyimpan barisnya utuh sambil menghentikan tampilannya, hidden_by mencatat
-- siapa yang memutuskan.

alter table public.training_feedbacks
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references auth.users(id);

-- Diperiksa langsung ke database: trainer_video_comments BELUM ADA —
-- customer_video_feed.sql yang membuatnya belum pernah dijalankan. Dibuat di
-- sini supaya moderasi komentar tidak menunggu berkas lain, dan tetap aman
-- kalau berkas itu dijalankan belakangan.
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

alter table public.trainer_video_comments
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references auth.users(id);

drop policy if exists trainer_video_comments_public_read on public.trainer_video_comments;
create policy trainer_video_comments_public_read on public.trainer_video_comments
  for select to authenticated using (true);

drop policy if exists trainer_video_comments_own_write on public.trainer_video_comments;
create policy trainer_video_comments_own_write on public.trainer_video_comments
  for insert to authenticated with check (author_id = (select auth.uid()));

drop policy if exists admin_read_trainer_video_comments on public.trainer_video_comments;
create policy admin_read_trainer_video_comments on public.trainer_video_comments
  for select to authenticated using ((select public.is_admin()));

drop policy if exists admin_write_trainer_video_comments on public.trainer_video_comments;
create policy admin_write_trainer_video_comments on public.trainer_video_comments
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Default 'approved', bukan 'pending': video yang sudah tayang tidak boleh ikut
-- hilang begitu berkas ini dijalankan.
alter table public.trainer_videos
  add column if not exists moderation_status text not null default 'approved',
  add column if not exists moderation_note   text,
  add column if not exists moderated_by      uuid references auth.users(id),
  add column if not exists moderated_at      timestamptz;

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
  on public.training_feedbacks (hidden_at) where hidden_at is not null;
create index if not exists trainer_video_comments_hidden_idx
  on public.trainer_video_comments (hidden_at) where hidden_at is not null;
create index if not exists trainer_videos_moderation_idx
  on public.trainer_videos (moderation_status) where moderation_status <> 'approved';

-- CATATAN PENTING: policy SELECT milik customer pada training_feedbacks dan
-- trainer_video_comments SENGAJA TIDAK DISENTUH. Idealnya keduanya mendapat
-- `and hidden_at is null` supaya penyembunyian ditegakkan database. Itu belum
-- dilakukan karena isi policy-nya tidak ada di repo ini, dan mengubah policy
-- yang belum pernah dibaca bisa memutus akses baca customer yang sekarang
-- berjalan normal. Untuk sementara penyaringan dilakukan di query aplikasi
-- (lima hook sudah menambahkan .is("hidden_at", null)). Cukup untuk pengguna
-- aplikasi, tapi bukan penegakan tingkat database.


-- =============================================================================
-- 11. PUSTAKA GERAKAN
-- =============================================================================
-- Diperiksa langsung ke database: tabel exercises BELUM ADA sama sekali —
-- exercise_library.sql memang ditandai belum di-apply. Dibuat lebih dulu di
-- sini, bukan sekadar diberi policy.

create table if not exists public.exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_groups text[] not null default '{}',
  steps         jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);

alter table public.exercises enable row level security;

create index if not exists exercises_name_idx on public.exercises (name);

drop policy if exists exercises_read_authenticated on public.exercises;
create policy exercises_read_authenticated on public.exercises
  for select to authenticated using (true);

drop policy if exists admin_manage_exercises on public.exercises;
create policy admin_manage_exercises on public.exercises
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
