-- Figma_Customer/Profile/Health Assesment.png menampilkan "Active Assesment"
-- + daftar "History" (assessment lama beserta coach & masa berlakunya).
-- customer_health_profiles hanya menyimpan 1 baris per customer (upsert
-- onConflict customer_id), jadi versi lamanya selama ini hilang begitu trainer
-- mengisi ulang.
--
-- Solusi: arsip otomatis di sisi DB. Tidak ada perubahan di kode penulis
-- (CustomerHealthModal tetap upsert seperti biasa) — trigger yang menyalin
-- baris lama ke tabel history setiap kali datanya berubah.

create table if not exists public.customer_health_history (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  goals_data jsonb,
  parq_data jsonb,
  lifestyle_data jsonb,
  body_measurement_data jsonb,
  physical_data jsonb,
  filled_by_trainer_id uuid,
  filled_by_trainer_name text,
  -- kapan assessment itu diisi (updated_at baris lama)
  assessed_at timestamptz not null,
  archived_at timestamptz not null default now()
);

create index if not exists customer_health_history_customer_idx
  on public.customer_health_history (customer_id, assessed_at desc);

alter table public.customer_health_history enable row level security;

-- Baca: pemilik data, atau trainer yang punya booking dengan customer tsb —
-- aturan yang sama dengan customer_health_profiles (rls_hardening_customer_data.sql).
drop policy if exists customer_health_history_select on public.customer_health_history;
create policy customer_health_history_select
  on public.customer_health_history for select to authenticated
  using (
    customer_id = (select auth.uid())
    or exists (
      select 1 from public.bookings b
      where b.customer_id = customer_health_history.customer_id
        and b.trainer_id = (select auth.uid())
    )
  );

-- Tidak ada policy INSERT/UPDATE/DELETE: isinya hanya boleh datang dari trigger
-- di bawah (SECURITY DEFINER), bukan dari client.

create or replace function public.archive_customer_health_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Hanya arsipkan kalau isi assessment-nya benar-benar berubah.
  if old.goals_data is distinct from new.goals_data
     or old.parq_data is distinct from new.parq_data
     or old.lifestyle_data is distinct from new.lifestyle_data
     or old.body_measurement_data is distinct from new.body_measurement_data
     or old.physical_data is distinct from new.physical_data
  then
    insert into public.customer_health_history (
      customer_id, goals_data, parq_data, lifestyle_data,
      body_measurement_data, physical_data,
      filled_by_trainer_id, filled_by_trainer_name, assessed_at
    )
    values (
      old.customer_id, old.goals_data, old.parq_data, old.lifestyle_data,
      old.body_measurement_data, old.physical_data,
      old.filled_by_trainer_id, old.filled_by_trainer_name,
      coalesce(old.updated_at, now())
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_archive_customer_health_profile on public.customer_health_profiles;
create trigger trg_archive_customer_health_profile
  before update on public.customer_health_profiles
  for each row execute function public.archive_customer_health_profile();
