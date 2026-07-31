-- Menutup kebocoran data yang terkonfirmasi lewat pengujian langsung.
--
-- Temuan (diuji dengan `set role anon` / `authenticated`, bukan sekadar advisor):
--  1. customer_health_profiles: policy "all" FOR ALL TO public USING(true) WITH CHECK(true).
--     Peran `public` mencakup `anon`, jadi SIAPA PUN tanpa login bisa membaca dan
--     mengubah data kesehatan (kondisi medis, cedera, obat) milik semua customer.
--  2. profiles: policy "Authenticated can view all profiles" dibuat FOR ALL, bukan
--     FOR SELECT. Karena policy permissive di-OR, siapa pun yang login bisa
--     MENGUBAH profil orang lain. Terbukti: akun customer berhasil menimpa bio
--     seorang trainer, lalu dikembalikan.
--  3. session_plans / session_notes / booking_attachments: FOR ALL USING(true)
--     WITH CHECK(true) TO public -> terbaca & tertulis anonim.
--
-- Prinsip perbaikan: baca dibatasi ke pihak yang terlibat pada booking itu
-- (customer pemilik atau trainer yang menangani); tulis hanya oleh pihak yang
-- memang berhak.

-- ── 1. customer_health_profiles ──────────────────────────────────────────────
drop policy if exists "all" on public.customer_health_profiles;

create policy customer_health_select_own
  on public.customer_health_profiles for select to authenticated
  using (
    customer_id = (select auth.uid())
    -- trainer yang punya booking dengan customer ini boleh membaca (dipakai saat
    -- mengisi/melihat Health Assessment sebelum sesi)
    or exists (
      select 1 from public.bookings b
      where b.customer_id = customer_health_profiles.customer_id
        and b.trainer_id = (select auth.uid())
    )
  );

create policy customer_health_write_own
  on public.customer_health_profiles for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    or exists (
      select 1 from public.bookings b
      where b.customer_id = customer_health_profiles.customer_id
        and b.trainer_id = (select auth.uid())
    )
  );

create policy customer_health_update_own
  on public.customer_health_profiles for update to authenticated
  using (
    customer_id = (select auth.uid())
    or exists (
      select 1 from public.bookings b
      where b.customer_id = customer_health_profiles.customer_id
        and b.trainer_id = (select auth.uid())
    )
  )
  with check (
    customer_id = (select auth.uid())
    or exists (
      select 1 from public.bookings b
      where b.customer_id = customer_health_profiles.customer_id
        and b.trainer_id = (select auth.uid())
    )
  );

-- ── 2. profiles ──────────────────────────────────────────────────────────────
-- Melihat profil orang lain memang dibutuhkan (daftar coach, nama di chat),
-- tapi itu harus SELECT saja.
drop policy if exists "Authenticated can view all profiles" on public.profiles;
drop policy if exists "Users can insert their profile" on public.profiles;

create policy profiles_select_authenticated
  on public.profiles for select to authenticated
  using (true);

-- ── 3. session_plans / session_notes / booking_attachments ───────────────────
drop policy if exists "Everyone can read session_plans" on public.session_plans;
drop policy if exists "Trainer can insert/update session_plans" on public.session_plans;

create policy session_plans_select_participants
  on public.session_plans for select to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = session_plans.booking_id
      and ((select auth.uid()) in (b.customer_id, b.trainer_id))
  ));

create policy session_plans_write_trainer
  on public.session_plans for all to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = session_plans.booking_id and b.trainer_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.bookings b
    where b.id = session_plans.booking_id and b.trainer_id = (select auth.uid())
  ));

drop policy if exists "Everyone can read session_notes" on public.session_notes;
drop policy if exists "Trainer can insert/update session_notes" on public.session_notes;

create policy session_notes_select_participants
  on public.session_notes for select to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = session_notes.booking_id
      and ((select auth.uid()) in (b.customer_id, b.trainer_id))
  ));

create policy session_notes_write_trainer
  on public.session_notes for all to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = session_notes.booking_id and b.trainer_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.bookings b
    where b.id = session_notes.booking_id and b.trainer_id = (select auth.uid())
  ));

drop policy if exists "Everyone can read booking_attachments" on public.booking_attachments;
drop policy if exists "Trainer can insert/delete booking_attachments" on public.booking_attachments;

create policy booking_attachments_select_participants
  on public.booking_attachments for select to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = booking_attachments.booking_id
      and ((select auth.uid()) in (b.customer_id, b.trainer_id))
  ));

create policy booking_attachments_write_trainer
  on public.booking_attachments for all to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = booking_attachments.booking_id and b.trainer_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.bookings b
    where b.id = booking_attachments.booking_id and b.trainer_id = (select auth.uid())
  ));

-- ── 4. faqs ──────────────────────────────────────────────────────────────────
-- Isinya memang publik, tapi RLS mati berarti tulis juga terbuka.
alter table public.faqs enable row level security;

drop policy if exists faqs_public_read on public.faqs;
create policy faqs_public_read on public.faqs for select to anon, authenticated using (true);
