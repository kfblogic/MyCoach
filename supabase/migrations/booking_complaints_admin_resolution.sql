-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Sprint 5 rombak panel admin: jalur penyelesaian komplain sesi.
--
-- Ini bukan sekadar "belum ada UI admin". `booking_complaints` hanya punya
-- policy INSERT dan SELECT (lihat booking_complaints.sql) — tidak ada policy
-- UPDATE untuk peran mana pun, jadi kolom `status` yang default 'open' secara
-- harfiah TIDAK BISA diubah oleh client apa pun sejak tabel ini dibuat. Setiap
-- komplain yang pernah masuk masih berstatus open sampai sekarang.

alter table public.booking_complaints
  add column if not exists resolution_note text,
  add column if not exists resolved_by     uuid references auth.users(id),
  add column if not exists resolved_at     timestamptz;

comment on column public.booking_complaints.resolution_note is
  'Penjelasan penyelesaian dari admin. Terbaca customer lewat policy customer_read_own_complaints yang sudah ada.';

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

-- Antrean admin: yang belum selesai, terlama dulu.
create index if not exists booking_complaints_status_idx
  on public.booking_complaints (status, created_at)
  where status <> 'resolved';

create index if not exists booking_complaints_booking_idx
  on public.booking_complaints (booking_id);

drop policy if exists admin_manage_complaints on public.booking_complaints;
create policy admin_manage_complaints on public.booking_complaints
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- `updated_at` di tabel ini punya default tapi tidak pernah diperbarui otomatis.
-- Trigger dipasang di sini supaya jejak waktu penyelesaian benar tanpa
-- bergantung pada client mengirim kolomnya.
create or replace function public.touch_booking_complaint()
returns trigger
language plpgsql
set search_path = 'public'
as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tg_touch_booking_complaint on public.booking_complaints;
create trigger tg_touch_booking_complaint
  before update on public.booking_complaints
  for each row execute function public.touch_booking_complaint();
