-- Pembatalan sesi oleh customer (dan trainer), plus pengembalian kuota paket.
--
-- Sebelum ini customer sama sekali tidak punya jalan membatalkan booking di
-- aplikasi — hanya reschedule. Aturannya ditegakkan di server, bukan hanya di
-- UI, supaya pembatalan telat atau pembatalan sesi milik orang lain ditolak.
--
-- Sesi yang dibayar dengan paket juga hangus saat dibatalkan; sekarang tiap
-- pembatalan mengembalikan 1 sesi ke paket asalnya, dengan penghitung
-- `sessions_refunded` supaya tidak bisa dikembalikan lebih banyak daripada
-- yang pernah dipakai booking itu.

alter table public.customer_package_usage
  add column if not exists sessions_refunded integer not null default 0;

create or replace function public.cancel_booking_session(
  p_booking_id uuid,
  p_date text,
  p_time text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  b            record;
  sess         jsonb;
  found_sess   boolean := false;
  sess_dt      timestamptz;
  actor        uuid := auth.uid();
  is_customer  boolean;
  other_user   uuid;
  new_sessions jsonb;
  usage        record;
  refunded     boolean := false;
begin
  if actor is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select id, customer_id, trainer_id, sessions into b
  from bookings where id = p_booking_id;

  if not found then
    raise exception 'Booking tidak ditemukan';
  end if;

  if actor not in (b.customer_id, b.trainer_id) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  is_customer := actor = b.customer_id;
  other_user  := case when is_customer then b.trainer_id else b.customer_id end;

  for sess in select * from jsonb_array_elements(b.sessions) loop
    continue when sess->>'date' <> p_date
              or left(sess->>'time', 5) <> left(p_time, 5);
    found_sess := true;

    if sess->>'status' in ('cancelled', 'completed', 'in_progress', 'waiting_customer_confirm') then
      raise exception 'Sesi ini tidak bisa dibatalkan lagi';
    end if;

    sess_dt := ((sess->>'date') || ' ' || left(sess->>'time', 5) || ':00')::timestamp
               at time zone 'Asia/Jakarta';
    -- Ambang sama dengan aturan pembatalan trainer: minimal 1 jam sebelum mulai.
    if sess_dt < now() + interval '1 hour' then
      raise exception 'Pembatalan hanya bisa dilakukan minimal 1 jam sebelum sesi dimulai';
    end if;
  end loop;

  if not found_sess then
    raise exception 'Sesi tidak ditemukan pada booking ini';
  end if;

  select jsonb_agg(
           case
             when s->>'date' = p_date and left(s->>'time', 5) = left(p_time, 5)
             then s || jsonb_build_object(
                    'status', 'cancelled',
                    'cancelled_reason', case when is_customer then 'customer_cancelled' else 'trainer_cancelled' end,
                    'cancelled_at', now()
                  )
             else s
           end
         )
  into new_sessions
  from jsonb_array_elements(b.sessions) as s;

  update bookings set sessions = new_sessions, updated_at = now() where id = b.id;

  select * into usage
  from customer_package_usage
  where booking_id = b.id
  order by created_at desc
  limit 1
  for update;

  if found and usage.sessions_refunded < usage.sessions_used then
    update customer_package_session
    set remaining_sessions = remaining_sessions + 1,
        is_active = true,
        updated_at = now()
    where id = usage.package_session_id;

    update customer_package_usage
    set sessions_refunded = usage.sessions_refunded + 1
    where id = usage.id;

    refunded := true;
  end if;

  insert into notifications (user_id, role, type, title, message, data, is_read, created_at)
  values (
    other_user,
    case when is_customer then 'trainer' else 'customer' end,
    'booking_cancelled',
    case when is_customer then 'Sesi Dibatalkan Customer' else 'Sesi Dibatalkan Coach' end,
    'Sesi ' || p_date || ' pukul ' || left(p_time, 5) || ' dibatalkan.',
    jsonb_build_object('booking_id', b.id, 'session_date', p_date, 'session_time', left(p_time, 5)),
    false, now()
  );

  if refunded and is_customer then
    insert into notifications (user_id, role, type, title, message, data, is_read, created_at)
    values (
      b.customer_id, 'customer', 'booking_cancelled',
      'Sesi Paket Dikembalikan',
      '1 sesi dikembalikan ke paketmu karena pembatalan.',
      jsonb_build_object('booking_id', b.id, 'package_session_id', usage.package_session_id),
      false, now()
    );
  end if;

  perform send_expo_push(
    other_user,
    case when is_customer then 'Sesi Dibatalkan Customer' else 'Sesi Dibatalkan Coach' end,
    'Sesi ' || p_date || ' pukul ' || left(p_time, 5) || ' dibatalkan.',
    jsonb_build_object('booking_id', b.id, 'type', 'booking_cancelled')
  );

  return jsonb_build_object(
    'booking_id', b.id,
    'cancelled', p_date || ' ' || left(p_time, 5),
    'package_session_refunded', refunded
  );
end;
$function$;

revoke execute on function public.cancel_booking_session(uuid, text, text) from public, anon;
grant execute on function public.cancel_booking_session(uuid, text, text) to authenticated, service_role;
