-- supabase/migrations/customer_trainer_privacy_step1.sql
-- TAHAP 1 pengamanan tabel `customer` & `trainer` (ADITIF).
--
-- Masalah (uji penetrasi QA 2026-09, simulasi role customer):
--  * policy "customers can read all customers": setiap customer bisa membaca SELURUH baris
--    `customer` — `locations` (alamat tersimpan), `points`, `referral_code` milik customer lain.
--  * policy "Customers can view active trainers": customer bisa membaca `trainer.total_income`,
--    `total_points`, `certificates_draft` semua trainer.
-- Tahap 1 menyiapkan jalur baca aman; tahap 2 (customer_trainer_privacy_step2_lockdown.sql)
-- mencabut policy terbuka setelah app dipindah.

-- 1) Info trainer non-sensitif untuk semua user login (hanya trainer aktif).
create or replace view public.trainer_public as
select id, is_active, rating, experience_years, years_experience, created_at, locations,
       instagram_handle, tiktok_handle, youtube_handle
from public.trainer
where is_active = true;

comment on view public.trainer_public is
  'Info trainer aktif yang non-sensitif (tanpa total_income/total_points/certificates_draft). Pengganti baca lintas-user ke trainer.';

revoke all on public.trainer_public from public, anon;
grant select on public.trainer_public to authenticated;

-- 2) Kode customer (4 digit, dipakai undang anggota) -> id. Hanya id yang dikembalikan; nama/avatar
--    lewat profiles_public. Pengganti membaca tabel `customer` milik orang lain.
create or replace function public.resolve_customer_code(p_code text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.customer c
  where auth.uid() is not null
    and p_code is not null
    and c.customer_id = btrim(p_code)
  limit 1;
$$;

revoke all on function public.resolve_customer_code(text) from public, anon;
grant execute on function public.resolve_customer_code(text) to authenticated;
