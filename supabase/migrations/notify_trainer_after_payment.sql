-- Notifikasi "Booking Baru" ke trainer sebelumnya jalan lewat trigger
-- AFTER INSERT ON bookings (notify_trainer_new_booking.sql) — jadi trainer
-- dapat notifikasi begitu row `bookings` dibuat, PADAHAL untuk jalur pembayaran
-- online booking itu baru dibuat lalu customer diarahkan ke halaman bayar
-- Pakasir. Customer yang belum sempat/batal membayar tetap membuat trainer
-- dapat notifikasi "Booking Baru".
--
-- Fix: pindahkan notifikasi ke titik SETELAH pembayaran sukses.
-- - Jalur beli paket (consume_package_session_and_create_booking): paket
--   sudah lunas SEBELUM booking dibuat, jadi notifikasi tetap langsung —
--   dipanggil manual di akhir RPC (bukan lagi lewat trigger).
-- - Jalur bayar online (create-pakasir-payment -> pakasir-webhook): booking
--   dibuat duluan lalu menunggu pembayaran — notifikasi baru dipanggil dari
--   pakasir-webhook saat status pembayaran jadi 'paid'.

-- 1) Fungsi notifikasi jadi reusable (bukan lagi trigger-only), dipanggil
--    lewat booking_id dari kedua jalur di atas.
create or replace function public.notify_trainer_new_booking_for(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_booking        public.bookings%rowtype;
  v_customer_name  text;
  v_category_name  text;
  v_first_session  jsonb;
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if not found then
    return;
  end if;

  select full_name into v_customer_name from public.profiles where id = v_booking.customer_id;
  select name into v_category_name from public.service_categories where id = v_booking.service_category_id;
  v_first_session := v_booking.sessions -> 0;

  insert into public.notifications
    (user_id, role, type, title, message, booking_id, data, is_read, created_at)
  values (
    v_booking.trainer_id, 'trainer', 'new_booking_request',
    'Booking Baru dari ' || coalesce(v_customer_name, 'Customer'),
    'Sesi ' || coalesce(v_first_session ->> 'date', '-') || ' pukul ' ||
      coalesce(v_first_session ->> 'time', '-') || ' menunggu konfirmasi kamu.',
    v_booking.id,
    jsonb_build_object(
      'booking_id', v_booking.id,
      'customer_id', v_booking.customer_id,
      'customer_name', v_customer_name,
      'service_category_name', v_category_name,
      'sessions', v_booking.sessions
    ),
    false, now()
  );

  perform public.send_expo_push(
    v_booking.trainer_id,
    'Booking Baru!',
    coalesce(v_customer_name, 'Seorang customer') || ' baru saja booking sesi denganmu.',
    jsonb_build_object('booking_id', v_booking.id, 'type', 'new_booking_request')
  );
end;
$function$;

-- 2) Matikan trigger lama — booking INSERT tidak lagi otomatis notify.
drop trigger if exists trg_notify_trainer_new_booking on public.bookings;
drop function if exists public.notify_trainer_new_booking();

-- 3) Jalur paket: paket sudah lunas sebelum booking dibuat, jadi notify
--    langsung di akhir RPC (menggantikan trigger yang dulu handle ini).
create or replace function public.consume_package_session_and_create_booking(
  p_package_session_id uuid,
  p_customer_id uuid,
  p_trainer_id uuid,
  p_service_category_id uuid,
  p_sessions jsonb,
  p_address jsonb,
  p_booking_type text,
  p_members jsonb default null::jsonb
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_remaining int;
  v_used int;
  v_booking_id uuid;
  v_scid uuid;
begin
  if auth.uid() is null or p_customer_id <> auth.uid() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if p_sessions is null or jsonb_typeof(p_sessions) <> 'array' then
    raise exception 'INVALID_SESSIONS_JSON';
  end if;

  v_used := jsonb_array_length(p_sessions);
  if v_used <= 0 then
    raise exception 'NO_SESSIONS';
  end if;

  select remaining_sessions, coalesce(service_category_id, p_service_category_id)
  into v_remaining, v_scid
  from public.customer_package_session
  where id = p_package_session_id
    and customer_id = p_customer_id
    and trainer_id = p_trainer_id
    and is_active = true
    and remaining_sessions > 0
    and payment_status in ('paid','settlement','capture','success','completed','active')
  for update;

  if not found then
    raise exception 'PACKAGE_NOT_FOUND_OR_INACTIVE';
  end if;

  if v_remaining < v_used then
    raise exception 'INSUFFICIENT_SESSIONS';
  end if;

  insert into public.bookings (
    customer_id, trainer_id, sessions, address, service_category_id, booking_type, members
  ) values (
    p_customer_id, p_trainer_id, p_sessions, p_address, v_scid,
    coalesce(p_booking_type, 'single'), coalesce(p_members, '{}'::jsonb)
  )
  returning id into v_booking_id;

  insert into public.customer_package_usage (
    customer_id, package_session_id, booking_id, service_category_id, sessions_used
  ) values (
    p_customer_id, p_package_session_id, v_booking_id, v_scid, v_used
  );

  update public.customer_package_session
  set remaining_sessions = remaining_sessions - v_used,
      updated_at = now(),
      is_active = case when (remaining_sessions - v_used) > 0 then true else false end
  where id = p_package_session_id;

  -- Paket sudah lunas sebelum booking ini dibuat — notify trainer sekarang juga.
  perform public.notify_trainer_new_booking_for(v_booking_id);

  return v_booking_id;
end;
$function$;
