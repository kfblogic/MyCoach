-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 7 DARI 7: POPUP EVENT
-- =============================================================================
-- Isi: tabel app_events + bucket event-images.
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
-- 17. POP-UP EVENT
-- =============================================================================
-- Pengumuman bergambar yang muncul sekali saat pengguna masuk aplikasi.
-- Berbeda dari broadcast notifikasi: broadcast masuk ke daftar notifikasi dan
-- push, event ini tampil sebagai dialog di depan layar begitu aplikasi dibuka.

create table if not exists public.app_events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  image_path  text,
  form_url    text,
  -- customer | trainer | all
  target_role text not null default 'all',
  is_active   boolean not null default false,
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

do $mig$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.app_events'::regclass
      and conname  = 'app_events_target_role_check'
  ) then
    alter table public.app_events
      add constraint app_events_target_role_check
      check (target_role in ('customer', 'trainer', 'all'));
  end if;
end $mig$;

comment on table public.app_events is
  'Pop-up event yang tampil saat pengguna membuka aplikasi. Hanya baris is_active dan berada dalam rentang waktunya yang terlihat.';

create index if not exists app_events_active_idx
  on public.app_events (is_active, target_role, starts_at, ends_at)
  where is_active = true;

alter table public.app_events enable row level security;

-- Pengguna aplikasi hanya melihat event yang aktif DAN sedang berlaku. Draf
-- serta event yang sudah lewat tidak pernah keluar dari database.
drop policy if exists app_events_read_active on public.app_events;
create policy app_events_read_active on public.app_events
  for select to authenticated
  using (
    is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at   is null or ends_at   >= now())
  );

drop policy if exists admin_read_app_events on public.app_events;
create policy admin_read_app_events on public.app_events
  for select to authenticated using ((select public.is_admin()));

drop policy if exists admin_write_app_events on public.app_events;
create policy admin_write_app_events on public.app_events
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.touch_app_event()
returns trigger language plpgsql set search_path = 'public' as $fn$
begin
  new.updated_at := now();
  return new;
end $fn$;

drop trigger if exists tg_touch_app_event on public.app_events;
create trigger tg_touch_app_event
  before update on public.app_events
  for each row execute function public.touch_app_event();

-- Gambar event tampil sebelum apa pun di-render, jadi bucket-nya publik:
-- signed URL hanya menambah round-trip tanpa melindungi apa pun.
do $mig$
begin
  insert into storage.buckets (id, name, public)
  values ('event-images', 'event-images', true)
  on conflict (id) do nothing;

  execute 'drop policy if exists event_images_public_read on storage.objects';
  execute 'create policy event_images_public_read on storage.objects '
       || 'for select to anon, authenticated using (bucket_id = ''event-images'')';

  execute 'drop policy if exists event_images_admin_write on storage.objects';
  execute 'create policy event_images_admin_write on storage.objects '
       || 'for all to authenticated '
       || 'using (bucket_id = ''event-images'' and (select public.is_admin())) '
       || 'with check (bucket_id = ''event-images'' and (select public.is_admin()))';

  raise notice 'Bucket event-images siap.';
exception when others then
  raise notice 'LEWAT: bucket event-images tidak bisa disiapkan (%). Event tanpa gambar tetap berfungsi.', sqlerrm;
end $mig$;


-- =============================================================================
-- SELESAI — verifikasi hasilnya
-- =============================================================================

do $$
declare
  v_read  integer;
  v_write integer;
begin
  select count(*) into v_read  from pg_policies where schemaname = 'public' and policyname like 'admin\_read\_%';
  select count(*) into v_write from pg_policies where schemaname = 'public' and policyname like 'admin\_write\_%';
  raise notice 'Selesai. Policy baca admin: %, policy tulis admin: %', v_read, v_write;
end $$;

-- Periksa manual setelahnya:
--
--   select proname, prosecdef, provolatile
--   from pg_proc
--   where proname in ('is_admin','is_active_user','admin_dashboard_stats',
--                     'admin_broadcast_notification','log_admin_action')
--     and pronamespace = 'public'::regnamespace;
--
--   select pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'public.notifications'::regclass
--     and conname = 'notifications_type_check';
