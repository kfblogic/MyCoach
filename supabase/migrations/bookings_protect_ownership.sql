-- supabase/migrations/bookings_protect_ownership.sql
-- Uji penetrasi QA 2026-09: policy UPDATE `bookings` hanya memeriksa satu sisi
-- (customer: customer_id = auth.uid(); trainer: trainer_id = auth.uid()), sehingga customer bisa
-- mengganti `trainer_id` dan trainer bisa mengganti `customer_id` booking miliknya — mengalihkan
-- booking (dan notifikasi/akses data) ke pihak mana pun. Kolom kepemilikan dikunci di trigger:
-- hanya admin / service role / proses server (auth.uid() null) yang boleh mengubahnya.
-- Perubahan status sesi (JSON `sessions`) sengaja TIDAK dibatasi di sini (dipakai alur trainer/customer).
--
-- ROLLBACK: drop trigger bookings_protect_ownership on public.bookings;

create or replace function public.bookings_protect_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.customer_id is distinct from old.customer_id
     or new.trainer_id is distinct from old.trainer_id then
    raise exception 'booking ownership cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.bookings_protect_ownership() from public, anon, authenticated;

drop trigger if exists bookings_protect_ownership on public.bookings;
create trigger bookings_protect_ownership
  before update on public.bookings
  for each row execute function public.bookings_protect_ownership();
