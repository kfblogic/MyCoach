-- supabase/migrations/security_hardening_rpc_views.sql
-- Hardening hasil advisor keamanan + audit (QA 2026-09). Idempoten.
--
-- 1) ensure_referral_code(p_user_id) tidak memeriksa pemilik: siapa pun — bahkan anon — bisa
--    membaca/membuat kode referral user lain (memudahkan fraud poin). Kini hanya pemilik/admin.
-- 2) Fungsi SECURITY DEFINER dapat dieksekusi `anon` (via PUBLIC). Dicabut; hanya yang memang
--    dipanggil client login yang diberi ke `authenticated`. Fungsi internal (dipanggil edge function
--    service role / trigger / fungsi definer lain) hanya untuk service_role.
--    `is_admin()` & `is_active_user()` SENGAJA tidak disentuh: dievaluasi di dalam policy RLS
--    atas nama pemanggil (termasuk anon).
-- 3) v_customer_package_usage_history berjalan sebagai owner tanpa filter (terbaca anon, semua
--    customer). Jadi security_invoker + baca nama coach via profiles_public.
-- 4) Cabut akses anon ke view internal (status verifikasi trainer, blok jadwal, riwayat paket).
-- 5) touch_site_section: kunci search_path.
--
-- ROLLBACK cepat (fungsi): grant execute on function <sig> to anon, public;

-- 1) -------------------------------------------------------------------------------------------
create or replace function public.ensure_referral_code(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if auth.uid() is null or (auth.uid() <> p_user_id and not public.is_admin()) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select referral_code into v_code from public.customer where id = p_user_id;
  if v_code is not null then
    return v_code;
  end if;

  loop
    v_code := 'MC' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.customer where referral_code = v_code);
  end loop;

  update public.customer set referral_code = v_code, updated_at = now() where id = p_user_id;
  return v_code;
end;
$$;

-- 2) -------------------------------------------------------------------------------------------
do $$
declare
  r record;
  client_fns   constant text[] := array[
    'admin_broadcast_notification','admin_dashboard_stats','claim_referral',
    'consume_package_session_and_create_booking','customer_has_pin','customer_refund_for_booking',
    'customer_reset_pin','customer_set_pin','customer_verify_pin','ensure_referral_code',
    'reschedule_booking_session','trainer_has_pin','trainer_reset_pin','trainer_set_pin',
    'trainer_submit_withdraw','trainer_verify_pin','cancel_booking_session','increment_video_view',
    'save_location_correction','notify_customer_training_done','get_customer_contact',
    'email_taken_by_other','send_notification'
  ];
  internal_fns constant text[] := array[
    'notify_trainer_new_booking_for','notify_chat_push','notify_trainer_on_payment_success',
    'handle_new_user_profile','trainer_video_likes_sync_count','conversations_admin_flag_only',
    'update_trainer_rating'
  ];
begin
  for r in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (client_fns)
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;

  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (internal_fns)
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;

  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'touch_site_section'
  loop
    execute format('alter function %s set search_path = public', r.sig);
  end loop;
end $$;

-- 3) -------------------------------------------------------------------------------------------
create or replace view public.v_customer_package_usage_history
with (security_invoker = true) as
select
  u.id                 as usage_id,
  u.customer_id,
  u.package_session_id,
  u.booking_id,
  u.service_category_id,
  sc.name              as service_category_name,
  u.sessions_used,
  b.created_at         as booking_created_at,
  u.created_at         as used_at,
  p.full_name          as coach_name
from public.customer_package_usage u
join public.service_categories sc on sc.id = u.service_category_id
join public.bookings b            on b.id  = u.booking_id
join public.profiles_public p     on p.id  = b.trainer_id;

-- 4) -------------------------------------------------------------------------------------------
revoke all on public.v_customer_package_usage_history from anon;
revoke all on public.trainer_verification_status       from anon;
revoke all on public.trainer_schedule_blocks_public    from anon;
grant select on public.v_customer_package_usage_history to authenticated;
grant select on public.trainer_verification_status       to authenticated;
grant select on public.trainer_schedule_blocks_public    to authenticated;
