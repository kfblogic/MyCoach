-- supabase/migrations/customer_points_payment.sql
-- Bayar booking / paket sesi dengan POIN customer (1 poin = Rp 1.000, lihat lib/customer/points.ts).
--
-- Alur: edge function (create-pakasir-payment / create-pakasir-package-payment, body
-- `pay_with_points: true`) menghitung total di server, membuat baris `payments` pending
-- (provider 'points', method 'loyalty_points'), lalu memanggil pay_with_points() di bawah.
-- Semuanya atomik di satu fungsi DB: cek saldo -> potong poin -> ledger 'out' -> payment 'paid'
-- (+ aktifkan paket bila pembelian paket). Idempoten lewat ledger.ref = 'POINTS-<payment_id>'.
--
-- Juga memperbaiki customer_refund_for_booking: sebelumnya SEMUA booking yang dibatalkan dapat
-- poin `harga/100` (10x nilai 1 poin) walau dibayar online. Setelah poin bisa dipakai membayar,
-- itu celah uang. Sekarang refund HANYA untuk booking yang dibayar poin, sebesar poin yang
-- dipakai, proporsional jumlah sesi yang dibatalkan (idempoten per jumlah sesi dibatalkan).
-- Idempoten: aman dijalankan ulang.

create or replace function public.pay_with_points(p_payment_id uuid, p_points integer)
returns jsonb
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
declare
  v_pay      record;
  v_customer uuid;
  v_balance  bigint;
  v_hist     uuid;
begin
  if p_points is null or p_points <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_points');
  end if;

  select id, booking_id, package_session_id, status
    into v_pay
    from public.payments
   where id = p_payment_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_pay.status = 'paid' then
    return jsonb_build_object('ok', true, 'already', true, 'points', p_points);
  end if;

  if v_pay.booking_id is not null then
    select customer_id into v_customer from public.bookings where id = v_pay.booking_id;
  elsif v_pay.package_session_id is not null then
    select customer_id into v_customer from public.customer_package_session where id = v_pay.package_session_id;
  end if;

  if v_customer is null then
    return jsonb_build_object('ok', false, 'reason', 'no_owner');
  end if;

  -- kunci baris customer supaya dua pembayaran bersamaan tidak membuat saldo negatif
  select coalesce(points, 0) into v_balance from public.customer where id = v_customer for update;

  if coalesce(v_balance, 0) < p_points then
    return jsonb_build_object('ok', false, 'reason', 'insufficient_points', 'balance', coalesce(v_balance, 0), 'needed', p_points);
  end if;

  insert into public.customer_points_history (customer_id, points, status, note, ref)
  values (v_customer, p_points, 'out', 'Bayar dengan poin (' || p_points || ' poin)', 'POINTS-' || p_payment_id::text)
  on conflict (ref) where ref is not null do nothing
  returning id into v_hist;

  if v_hist is null then
    return jsonb_build_object('ok', true, 'already', true, 'points', p_points);
  end if;

  update public.customer set points = coalesce(points, 0) - p_points where id = v_customer;

  update public.payments
     set status = 'paid',
         method = 'loyalty_points',
         payment_type = 'points',
         provider = 'points',
         provider_status = 'completed'
   where id = p_payment_id;

  if v_pay.package_session_id is not null then
    update public.customer_package_session
       set payment_status = 'paid',
           is_active = true,
           remaining_sessions = case when coalesce(remaining_sessions, 0) > 0 then remaining_sessions else package_sessions end,
           updated_at = now()
     where id = v_pay.package_session_id;
  end if;

  return jsonb_build_object('ok', true, 'already', false, 'points', p_points);
end;
$$;

-- Hanya edge function (service_role) yang boleh memotong poin.
revoke all on function public.pay_with_points(uuid, integer) from public, anon, authenticated;
grant execute on function public.pay_with_points(uuid, integer) to service_role;

-- ─── refund poin: hanya booking yang dibayar poin, sebesar poin yang dipakai ─────────────────────────
create or replace function public.customer_refund_for_booking(p_booking_id uuid, p_note text default null::text)
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_customer_id uuid;
  v_trainer_id  uuid;
  v_sessions    jsonb;
  v_pay_id      uuid;
  v_spent       bigint;
  v_total       integer;
  v_cancelled   integer;
  v_entitled    bigint;
  v_done        bigint;
  v_delta       bigint;
  v_hist        uuid;
begin
  select customer_id, trainer_id, sessions
    into v_customer_id, v_trainer_id, v_sessions
    from public.bookings
   where id = p_booking_id;

  if not found then
    raise exception 'Booking % not found', p_booking_id;
  end if;

  -- Hanya customer pemilik atau trainer yang menangani booking ini.
  if auth.uid() is null or auth.uid() not in (v_customer_id, v_trainer_id) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if jsonb_typeof(coalesce(v_sessions, '[]'::jsonb)) <> 'array' then
    return;
  end if;

  select count(*) into v_cancelled from jsonb_array_elements(v_sessions) s where s ->> 'status' = 'cancelled';
  if v_cancelled = 0 then
    raise exception 'Tidak ada sesi yang dibatalkan pada booking ini' using errcode = '42501';
  end if;

  -- Booking yang dibayar online/paket tidak dapat poin (refund uang belum ada).
  select id into v_pay_id
    from public.payments
   where booking_id = p_booking_id and method = 'loyalty_points' and status = 'paid'
   order by created_at desc
   limit 1;

  if v_pay_id is null then
    return;
  end if;

  select coalesce(sum(points), 0) into v_spent
    from public.customer_points_history
   where customer_id = v_customer_id and status = 'out' and ref = 'POINTS-' || v_pay_id::text;

  v_total := greatest(jsonb_array_length(v_sessions), 1);
  v_entitled := floor(v_spent * v_cancelled / v_total);

  select coalesce(sum(points), 0) into v_done
    from public.customer_points_history
   where customer_id = v_customer_id and status = 'in' and ref like 'REFUND-' || p_booking_id::text || '-%';

  v_delta := v_entitled - v_done;
  if v_delta <= 0 then
    return;
  end if;

  insert into public.customer_points_history (customer_id, points, status, note, ref)
  values (
    v_customer_id, v_delta, 'in',
    coalesce(p_note, 'Refund poin sesi dibatalkan, booking ' || p_booking_id::text),
    'REFUND-' || p_booking_id::text || '-' || v_cancelled::text
  )
  on conflict (ref) where ref is not null do nothing
  returning id into v_hist;

  if v_hist is not null then
    update public.customer set points = coalesce(points, 0) + v_delta where id = v_customer_id;
  end if;
end;
$function$;

revoke all on function public.customer_refund_for_booking(uuid, text) from public, anon;
grant execute on function public.customer_refund_for_booking(uuid, text) to authenticated, service_role;
