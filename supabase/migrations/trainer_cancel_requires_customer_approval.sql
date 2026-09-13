-- Sebelum ini, trainer bisa langsung membatalkan sesi (>1 jam sebelum jadwal)
-- lewat client-side update ke bookings.sessions — sesi langsung berstatus
-- 'cancelled', customer cuma dapat notifikasi setelah faktanya, tanpa hak
-- menolak. Sekarang pembatalan oleh TRAINER wajib lewat persetujuan customer:
-- sesi masuk status 'cancel_pending' dulu, customer dapat notifikasi, dan
-- baru benar-benar 'cancelled' setelah customer approve (atau kembali ke
-- status semula kalau ditolak). Pembatalan oleh CUSTOMER sendiri tidak
-- berubah (cancel_booking_session tetap instan, customer tidak perlu approve
-- pembatalannya sendiri).
--
-- notifications_type_check punya beberapa definisi berbeda di folder ini
-- tanpa urutan apply yang bisa dipastikan (lihat README_live_state_2026-08.md
-- & ADMIN_PANEL_ALL_IN_ONE.sql) — jadi daftarnya DIBACA dari database yang
-- sedang berlaku, bukan ditulis ulang dari tebakan.
do $$
declare
  v_def   text;
  v_types text[];
begin
  select pg_get_constraintdef(oid) into v_def
  from pg_constraint
  where conrelid = 'public.notifications'::regclass
    and conname  = 'notifications_type_check';

  if v_def is null then
    raise notice 'notifications_type_check tidak ditemukan — dilewati.';
    return;
  end if;

  select array_agg(distinct m[1] order by m[1]) into v_types
  from regexp_matches(v_def, '''([^'']+)''', 'g') as m;

  if v_types is null or array_length(v_types, 1) = 0 then
    raise exception 'Gagal membaca daftar tipe dari: %', v_def;
  end if;

  if not ('cancel_request' = any(v_types)) then
    v_types := v_types || 'cancel_request'::text;
  end if;
  if not ('cancel_request_rejected' = any(v_types)) then
    v_types := v_types || 'cancel_request_rejected'::text;
  end if;

  execute 'alter table public.notifications drop constraint notifications_type_check';
  execute format(
    'alter table public.notifications add constraint notifications_type_check check (type = any(%L::text[]))',
    v_types
  );

  raise notice 'notifications_type_check diperbarui. Total tipe: %', array_length(v_types, 1);
end $$;

-- Trainer meminta pembatalan satu sesi. Sesi TIDAK langsung batal — statusnya
-- jadi 'cancel_pending' menunggu persetujuan customer lewat respond_cancel_request.
create or replace function public.request_cancel_booking_session(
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
  new_sessions jsonb;
begin
  if actor is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select id, customer_id, trainer_id, sessions into b
  from bookings where id = p_booking_id;

  if not found then
    raise exception 'Booking tidak ditemukan';
  end if;

  if actor <> b.trainer_id then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  for sess in select * from jsonb_array_elements(b.sessions) loop
    continue when sess->>'date' <> p_date
              or left(sess->>'time', 5) <> left(p_time, 5);
    found_sess := true;

    if sess->>'status' in ('cancelled', 'completed', 'in_progress', 'waiting_customer_confirm', 'cancel_pending') then
      raise exception 'Sesi ini tidak bisa dibatalkan lagi';
    end if;

    sess_dt := ((sess->>'date') || ' ' || left(sess->>'time', 5) || ':00')::timestamp
               at time zone 'Asia/Jakarta';
    -- Sama dengan ambang pembatalan customer: minimal 1 jam sebelum mulai.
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
                    'status', 'cancel_pending',
                    'cancel_prev_status', s->>'status',
                    'cancel_requested_by', 'trainer',
                    'cancel_requested_at', now()
                  )
             else s
           end
         )
  into new_sessions
  from jsonb_array_elements(b.sessions) as s;

  update bookings set sessions = new_sessions, updated_at = now() where id = b.id;

  insert into notifications (user_id, role, type, title, message, data, is_read, created_at)
  values (
    b.customer_id, 'customer', 'cancel_request',
    'Permintaan Pembatalan Sesi',
    'Trainer ingin membatalkan sesi ' || p_date || ' pukul ' || left(p_time, 5) || '. Setujui atau tolak permintaan ini.',
    jsonb_build_object('booking_id', b.id, 'session_date', p_date, 'session_time', left(p_time, 5)),
    false, now()
  );

  perform send_expo_push(
    b.customer_id,
    'Permintaan Pembatalan Sesi',
    'Trainer ingin membatalkan sesi ' || p_date || ' pukul ' || left(p_time, 5) || '. Ketuk untuk merespons.',
    jsonb_build_object('booking_id', b.id, 'type', 'cancel_request')
  );

  return jsonb_build_object('booking_id', b.id, 'cancel_pending', p_date || ' ' || left(p_time, 5));
end;
$function$;

revoke execute on function public.request_cancel_booking_session(uuid, text, text) from public, anon;
grant execute on function public.request_cancel_booking_session(uuid, text, text) to authenticated, service_role;

-- Customer merespons permintaan pembatalan trainer. p_approve=true -> sesi
-- benar-benar 'cancelled' (+ refund 1 sesi paket kalau relevan, sama seperti
-- cancel_booking_session). p_approve=false -> sesi kembali ke status semula.
create or replace function public.respond_cancel_request(
  p_booking_id uuid,
  p_date text,
  p_time text,
  p_approve boolean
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
  actor        uuid := auth.uid();
  new_sessions jsonb;
  usage        record;
  refunded     boolean := false;
  prev_status  text;
begin
  if actor is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select id, customer_id, trainer_id, sessions into b
  from bookings where id = p_booking_id;

  if not found then
    raise exception 'Booking tidak ditemukan';
  end if;

  if actor <> b.customer_id then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  for sess in select * from jsonb_array_elements(b.sessions) loop
    continue when sess->>'date' <> p_date
              or left(sess->>'time', 5) <> left(p_time, 5);
    found_sess := true;

    if sess->>'status' <> 'cancel_pending' or sess->>'cancel_requested_by' <> 'trainer' then
      raise exception 'Tidak ada permintaan pembatalan untuk sesi ini';
    end if;
    prev_status := coalesce(sess->>'cancel_prev_status', 'upcoming');
  end loop;

  if not found_sess then
    raise exception 'Sesi tidak ditemukan pada booking ini';
  end if;

  select jsonb_agg(
           case
             when s->>'date' = p_date and left(s->>'time', 5) = left(p_time, 5)
             then (
               case when p_approve
                 then (s - 'cancel_prev_status' - 'cancel_requested_by' - 'cancel_requested_at')
                      || jsonb_build_object('status', 'cancelled', 'cancelled_reason', 'trainer_cancelled', 'cancelled_at', now())
                 else (s - 'cancel_prev_status' - 'cancel_requested_by' - 'cancel_requested_at')
                      || jsonb_build_object('status', prev_status)
               end
             )
             else s
           end
         )
  into new_sessions
  from jsonb_array_elements(b.sessions) as s;

  update bookings set sessions = new_sessions, updated_at = now() where id = b.id;

  if p_approve then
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
      b.trainer_id, 'trainer', 'booking_cancelled',
      'Pembatalan Disetujui Customer',
      'Sesi ' || p_date || ' pukul ' || left(p_time, 5) || ' resmi dibatalkan.',
      jsonb_build_object('booking_id', b.id, 'session_date', p_date, 'session_time', left(p_time, 5)),
      false, now()
    );

    perform send_expo_push(
      b.trainer_id,
      'Pembatalan Disetujui Customer',
      'Sesi ' || p_date || ' pukul ' || left(p_time, 5) || ' resmi dibatalkan.',
      jsonb_build_object('booking_id', b.id, 'type', 'booking_cancelled')
    );
  else
    insert into notifications (user_id, role, type, title, message, data, is_read, created_at)
    values (
      b.trainer_id, 'trainer', 'cancel_request_rejected',
      'Permintaan Pembatalan Ditolak',
      'Customer menolak pembatalan sesi ' || p_date || ' pukul ' || left(p_time, 5) || '. Sesi tetap berjalan.',
      jsonb_build_object('booking_id', b.id, 'session_date', p_date, 'session_time', left(p_time, 5)),
      false, now()
    );

    perform send_expo_push(
      b.trainer_id,
      'Permintaan Pembatalan Ditolak',
      'Customer menolak pembatalan sesi ' || p_date || ' pukul ' || left(p_time, 5) || '.',
      jsonb_build_object('booking_id', b.id, 'type', 'cancel_request_rejected')
    );
  end if;

  return jsonb_build_object('booking_id', b.id, 'approved', p_approve, 'package_session_refunded', refunded);
end;
$function$;

revoke execute on function public.respond_cancel_request(uuid, text, text, boolean) from public, anon;
grant execute on function public.respond_cancel_request(uuid, text, text, boolean) to authenticated, service_role;
