-- Perubahan jadwal sesi dipindah ke server.
--
-- Sebelumnya klien meng-UPDATE bookings.sessions langsung, jadi seluruh aturan
-- (lead time 1 jam, sesi belum berjalan, siapa yang boleh mengubah) hanya
-- ditegakkan di UI. Siapa pun yang memanggil API bisa memindahkan sesi ke jam
-- yang sudah lewat, atau memindahkan sesi milik orang lain.
--
-- Status setelah perubahan mengikuti SIAPA yang mengubah:
--   customer -> 'pending_confirmation' (trainer harus menyetujui jam barunya)
--   trainer  -> 'upcoming'             (trainer memang pihak yang mengonfirmasi)

create or replace function public.reschedule_booking_session(
  p_booking_id uuid,
  p_old_date   text,
  p_old_time   text,
  p_new_date   text,
  p_new_time   text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid        uuid := auth.uid();
  v_booking    public.bookings%rowtype;
  v_initiator  text;
  v_status     text;
  v_sessions   jsonb;
  v_new        jsonb := '[]'::jsonb;
  v_item       jsonb;
  v_found      boolean := false;
  v_old_hm     text := left(p_old_time, 5);
  v_new_hm     text := left(p_new_time, 5);
  v_new_ts     timestamptz;
  v_old_ts     timestamptz;
  v_item_status text;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if p_new_date !~ '^\d{4}-\d{2}-\d{2}$' or v_new_hm !~ '^\d{2}:\d{2}$' then
    raise exception 'Invalid new schedule format';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found';
  end if;

  if v_uid = v_booking.customer_id then
    v_initiator := 'customer';
    v_status    := 'pending_confirmation';
  elsif v_uid = v_booking.trainer_id then
    v_initiator := 'trainer';
    v_status    := 'upcoming';
  else
    raise exception 'Unauthorized';
  end if;

  -- Sesi disimpan sebagai waktu lokal (WIB), sedangkan now() UTC.
  v_new_ts := (p_new_date || ' ' || v_new_hm)::timestamp at time zone 'Asia/Jakarta';
  v_old_ts := (p_old_date || ' ' || v_old_hm)::timestamp at time zone 'Asia/Jakarta';

  -- Lead time sama dengan MIN_LEAD_HOURS di daftar slot & checkout.
  if v_new_ts < now() + interval '1 hour' then
    raise exception 'New schedule must be at least 1 hour from now';
  end if;
  if v_old_ts < now() + interval '1 hour' then
    raise exception 'Session is too close to reschedule';
  end if;

  v_sessions := coalesce(v_booking.sessions, '[]'::jsonb);

  for v_item in select * from jsonb_array_elements(v_sessions)
  loop
    if not v_found
       and v_item->>'date' = p_old_date
       and left(v_item->>'time', 5) = v_old_hm
    then
      v_item_status := lower(coalesce(v_item->>'status', ''));
      if v_item_status in ('completed', 'cancelled', 'ongoing', 'in_progress') then
        raise exception 'Session can no longer be rescheduled';
      end if;

      v_found := true;
      v_item := jsonb_set(v_item, '{date}', to_jsonb(p_new_date));
      v_item := jsonb_set(v_item, '{time}', to_jsonb(v_new_hm));
      v_item := jsonb_set(v_item, '{status}', to_jsonb(v_status));
    end if;
    v_new := v_new || v_item;
  end loop;

  if not v_found then
    raise exception 'Session not found in this booking';
  end if;

  update public.bookings set sessions = v_new where id = p_booking_id;

  insert into public.notifications (user_id, role, type, title, message, booking_id, data)
  values (
    case when v_initiator = 'customer' then v_booking.trainer_id else v_booking.customer_id end,
    case when v_initiator = 'customer' then 'trainer' else 'customer' end,
    'rescheduled',
    case when v_initiator = 'customer' then 'Jadwal Diubah Customer' else 'Jadwal Diubah Coach' end,
    case when v_initiator = 'customer'
         then 'Customer mengubah jadwal sesi latihan. Mohon konfirmasi jadwal barunya.'
         else 'Coach mengubah jadwal sesi latihanmu.' end,
    p_booking_id,
    jsonb_build_object('customer_id', v_booking.customer_id, 'new_date', p_new_date, 'new_time', v_new_hm)
  );

  return jsonb_build_object('ok', true, 'initiated_by', v_initiator, 'status', v_status, 'sessions', v_new);
end;
$function$;

grant execute on function public.reschedule_booking_session(uuid, text, text, text, text) to authenticated;
