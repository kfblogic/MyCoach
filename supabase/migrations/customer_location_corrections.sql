-- supabase/migrations/customer_location_corrections.sql
-- Trainer koreksi titik lokasi customer (drag pin ke posisi sebenarnya saat
-- kunjungan pertama). Koreksi disimpan per-customer & di-key ke grid ~111m
-- (round 3 desimal) supaya booking berikutnya di lokasi yang sama otomatis
-- pakai titik yang sudah dikoreksi trainer, tanpa perlu geocoder berbayar.
create table if not exists public.customer_location_corrections (
  customer_id         uuid not null references public.profiles(id) on delete cascade,
  original_lat_key    numeric(9,3) not null,
  original_lng_key    numeric(9,3) not null,
  corrected_latitude  double precision not null,
  corrected_longitude double precision not null,
  note                text,
  corrected_by        uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  primary key (customer_id, original_lat_key, original_lng_key)
);

alter table public.customer_location_corrections enable row level security;

drop policy if exists customer_location_corrections_read_own on public.customer_location_corrections;
create policy customer_location_corrections_read_own on public.customer_location_corrections
  for select to authenticated
  using ((select auth.uid()) = customer_id or (select auth.uid()) = corrected_by);

-- Insert/update HANYA lewat RPC security-definer di bawah (verifikasi trainer
-- benar-benar pernah booking dengan customer itu) — tidak ada policy
-- insert/update langsung ke tabel ini.

create or replace function public.save_location_correction(
  p_customer_id uuid,
  p_original_lat double precision,
  p_original_lng double precision,
  p_corrected_lat double precision,
  p_corrected_lng double precision,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_trainer_id uuid := auth.uid();
  v_has_booking boolean;
begin
  if v_trainer_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select exists (
    select 1 from public.bookings
     where trainer_id = v_trainer_id and customer_id = p_customer_id
  ) into v_has_booking;

  if not v_has_booking then
    raise exception 'NOT_TRAINER_OF_CUSTOMER';
  end if;

  insert into public.customer_location_corrections (
    customer_id, original_lat_key, original_lng_key,
    corrected_latitude, corrected_longitude, note, corrected_by, updated_at
  ) values (
    p_customer_id, round(p_original_lat::numeric, 3), round(p_original_lng::numeric, 3),
    p_corrected_lat, p_corrected_lng, p_note, v_trainer_id, now()
  )
  on conflict (customer_id, original_lat_key, original_lng_key)
  do update set
    corrected_latitude = excluded.corrected_latitude,
    corrected_longitude = excluded.corrected_longitude,
    note = coalesce(excluded.note, public.customer_location_corrections.note),
    corrected_by = excluded.corrected_by,
    updated_at = now();
end;
$$;

revoke execute on function public.save_location_correction(uuid, double precision, double precision, double precision, double precision, text) from public;
revoke execute on function public.save_location_correction(uuid, double precision, double precision, double precision, double precision, text) from anon;
grant execute on function public.save_location_correction(uuid, double precision, double precision, double precision, double precision, text) to authenticated;

create index if not exists customer_location_corrections_customer_idx
  on public.customer_location_corrections (customer_id);
