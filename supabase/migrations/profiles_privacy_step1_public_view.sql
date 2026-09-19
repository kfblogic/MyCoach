-- supabase/migrations/profiles_privacy_step1_public_view.sql
-- TAHAP 1 pengamanan `profiles` (ADITIF — tidak mengubah perilaku yang sudah ada).
--
-- Masalah: policy `profiles_select_authenticated` (using true) membuat setiap user login bisa
-- membaca SELURUH baris profiles (email, phone, alamat, birth_date, tinggi/berat, is_admin, ...),
-- dan Realtime ikut mengirim seluruh kolom setiap ada update. Tahap 2
-- (profiles_privacy_step2_lockdown.sql) mencabut policy itu; tahap 1 menyiapkan jalur baca aman
-- supaya app tetap bisa menampilkan nama/avatar orang lain.

-- 1) View publik: hanya kolom non-sensitif. View ini SECURITY DEFINER (default) — berjalan
--    sebagai pemilik sehingga tetap terbaca setelah policy `true` dicabut. Sengaja demikian.
create or replace view public.profiles_public as
select id, full_name, avatar_url, role, bio, gender, created_at
from public.profiles;

comment on view public.profiles_public is
  'Info profil non-sensitif (nama, avatar, role, bio, gender, tanggal gabung). Pengganti baca lintas-user ke profiles.';

revoke all on public.profiles_public from public, anon;
grant select on public.profiles_public to authenticated;

-- 2) Kontak customer untuk trainer: hanya nomor HP, hanya bila trainer punya booking dengan
--    customer tsb (atau diri sendiri / admin). Selain itu mengembalikan 0 baris.
create or replace function public.get_customer_contact(p_customer_id uuid)
returns table (phone text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if auth.uid() = p_customer_id
     or public.is_admin()
     or exists (
       select 1 from public.bookings b
       where b.trainer_id = auth.uid() and b.customer_id = p_customer_id
     )
  then
    return query select p.phone from public.profiles p where p.id = p_customer_id;
  end if;
end;
$$;

revoke all on function public.get_customer_contact(uuid) from public, anon;
grant execute on function public.get_customer_contact(uuid) to authenticated;

-- 3) Cek duplikat email untuk akun yang sedang login (dipakai pemilihan role saat OAuth).
--    Tanpa parameter: hanya memeriksa email MILIK SENDIRI, jadi tidak bisa dipakai
--    menebak email orang lain (enumerasi).
create or replace function public.email_taken_by_other()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where auth.uid() is not null
      and p.id <> auth.uid()
      and lower(p.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.email_taken_by_other() from public, anon;
grant execute on function public.email_taken_by_other() to authenticated;
