-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Sprint 3 rombak panel admin: lifecycle akun (verify/block/suspend/delete).
--
-- Sebelum ini tidak ada kolom status akun sama sekali di seluruh skema. Yang
-- terdekat cuma `trainer.is_active` (khusus trainer, dipakai untuk visibilitas
-- layanan, bukan penegakan akses) dan `verifications.status` (KYC trainer).
-- Tidak ada cara memblokir atau menangguhkan siapa pun.
--
-- text + CHECK, bukan enum Postgres: enum butuh `alter type` untuk diperluas,
-- dan skema ini sudah memakai text+CHECK di mana-mana (profiles.role,
-- verifications.status, notifications.type).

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
  'active | blocked | suspended | deleted. deleted = soft delete: baris profil tetap ada supaya booking, pembayaran, dan riwayat chat tidak putus relasi.';
comment on column public.profiles.suspended_until is
  'Hanya bermakna saat account_status = suspended. NULL = penangguhan tanpa batas waktu.';

-- Index parsial: mayoritas baris `active`, dan yang dicari admin justru yang bukan.
create index if not exists profiles_account_status_idx
  on public.profiles (account_status)
  where account_status <> 'active';

create index if not exists profiles_role_status_idx
  on public.profiles (role, account_status);

-- ── Helper untuk penegakan di sisi aplikasi ──────────────────────────────────
-- Dipakai gate boot aplikasi mobile, dan tersedia sebagai bahan policy INSERT
-- kalau nanti pemblokiran perlu berlaku seketika di level DB (lihat catatan
-- risiko soal JWT yang belum refresh).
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

comment on function public.is_active_user() is
  'True bila akun pemanggil boleh memakai aplikasi. Penangguhan yang sudah lewat suspended_until dianggap aktif kembali tanpa perlu job penjadwal.';
