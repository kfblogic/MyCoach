-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 2 DARI 7: STATUS AKUN DAN AUDIT
-- =============================================================================
-- Isi: kolom status akun + tabel log audit.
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
-- 5. STATUS AKUN — blokir, tangguh, hapus
-- =============================================================================
-- Sebelum ini tidak ada kolom status akun sama sekali di seluruh skema. Yang
-- terdekat hanya trainer.is_active (khusus trainer, untuk visibilitas layanan,
-- bukan penegakan akses) dan verifications.status. Tidak ada cara memblokir
-- atau menangguhkan siapa pun.
--
-- text + CHECK, bukan enum Postgres: enum butuh `alter type` untuk diperluas,
-- dan skema ini sudah memakai pola yang sama di profiles.role,
-- verifications.status, dan notifications.type.

alter table public.profiles
  add column if not exists account_status    text not null default 'active',
  add column if not exists status_reason     text,
  add column if not exists status_changed_at timestamptz,
  add column if not exists status_changed_by uuid references auth.users(id),
  add column if not exists suspended_until   timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname  = 'profiles_account_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_account_status_check
      check (account_status in ('active', 'blocked', 'suspended', 'deleted'));
  end if;
end $$;

comment on column public.profiles.account_status is
  'active | blocked | suspended | deleted. deleted = soft delete: barisnya tetap ada supaya booking, pembayaran, dan riwayat chat tidak putus relasi.';
comment on column public.profiles.suspended_until is
  'Hanya bermakna saat account_status = suspended. NULL = penangguhan tanpa batas waktu.';

-- Index parsial: mayoritas baris `active`, yang dicari admin justru yang bukan.
create index if not exists profiles_account_status_idx
  on public.profiles (account_status) where account_status <> 'active';

create index if not exists profiles_role_status_idx
  on public.profiles (role, account_status);

-- Dipakai gerbang boot aplikasi mobile. Penangguhan berakhir sendiri begitu
-- suspended_until lewat, tanpa perlu job penjadwal.
create or replace function public.is_active_user()
returns boolean
language sql
security definer
stable
set search_path = 'public', 'extensions'
as $$
  select coalesce((
    select p.account_status = 'active'
        or (p.account_status = 'suspended'
            and p.suspended_until is not null
            and p.suspended_until <= now())
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;


-- =============================================================================
-- 6. LOG AUDIT
-- =============================================================================

create table if not exists public.admin_audit_log (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid not null references auth.users(id),
  action       text not null,
  target_table text,
  target_id    uuid,
  before       jsonb,
  after        jsonb,
  note         text,
  created_at   timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
create index if not exists admin_audit_log_target_idx  on public.admin_audit_log (target_table, target_id);
create index if not exists admin_audit_log_actor_idx   on public.admin_audit_log (actor_id, created_at desc);

alter table public.admin_audit_log enable row level security;

drop policy if exists admin_read_audit on public.admin_audit_log;
create policy admin_read_audit on public.admin_audit_log
  for select to authenticated using ((select public.is_admin()));

drop policy if exists admin_insert_audit on public.admin_audit_log;
create policy admin_insert_audit on public.admin_audit_log
  for insert to authenticated
  with check ((select public.is_admin()) and actor_id = (select auth.uid()));

-- Tidak ada policy UPDATE maupun DELETE, dan itu disengaja: tabel ini
-- append-only karena omission, bukan karena konvensi UI. Admin tidak bisa
-- merapikan jejaknya sendiri.

create or replace function public.log_admin_action(
  p_action       text,
  p_target_table text default null,
  p_target_id    uuid default null,
  p_before       jsonb default null,
  p_after        jsonb default null,
  p_note         text default null
)
returns uuid
language plpgsql
security invoker
set search_path = 'public', 'extensions'
as $$
declare
  v_id uuid;
begin
  insert into public.admin_audit_log (actor_id, action, target_table, target_id, before, after, note)
  values (auth.uid(), p_action, p_target_table, p_target_id, p_before, p_after, p_note)
  returning id into v_id;
  return v_id;
end $$;

grant execute on function public.log_admin_action(text, text, uuid, jsonb, jsonb, text) to authenticated;
