-- 1) PERBAIKAN UANG — poin trainer harus 1 poin = Rp1
--
-- `complete_booking_session` mengkredit `price / 100` poin, sementara
-- `trainer_submit_withdraw` mencairkan `points - fee` rupiah (1 poin = Rp1) dan
-- seluruh UI menampilkan saldo poin sebagai rupiah. Akibatnya sesi Rp150.000
-- hanya menambah 1.500 poin = Rp1.500 — trainer dibayar 100x lebih kecil, dan
-- karena biaya layanan Rp10.000 dia bahkan tidak bisa mencairkannya.
-- Sekarang poin = rupiah penuh; `total_income` tetap sama.

create or replace function public.complete_booking_session(
  p_trainer_id uuid,
  p_booking_id uuid,
  p_session_date date,
  p_session_time text
)
returns jsonb
language plpgsql
set search_path to 'public', 'extensions'
as $function$
declare
  v_booking           public.bookings%rowtype;
  v_index             int;
  v_len               int;
  v_new_sessions      jsonb;
  v_all_completed     boolean;

  v_price_per_session   bigint;
  v_points_per_session  bigint;
  v_category_id         uuid;
  v_trainer_id          uuid := coalesce(p_trainer_id, auth.uid());
begin
  select * into v_booking
  from public.bookings
  where id = p_booking_id and trainer_id = v_trainer_id
  for update;

  if not found then
    raise exception 'Booking tidak ditemukan atau bukan milik trainer ini';
  end if;

  if v_booking.sessions is null or jsonb_typeof(v_booking.sessions) <> 'array' then
    raise exception 'Booking tidak punya sesi';
  end if;

  v_len := jsonb_array_length(v_booking.sessions);
  if v_len = 0 then
    raise exception 'Booking tidak punya sesi';
  end if;

  v_index := -1;
  for i in 0..(v_len-1) loop
    if (v_booking.sessions -> i ->> 'date') = p_session_date::text
       and (v_booking.sessions -> i ->> 'time') = p_session_time then
      v_index := i;
      exit;
    end if;
  end loop;

  if v_index = -1 then
    raise exception 'Sesi dengan tanggal & waktu tersebut tidak ditemukan';
  end if;

  if (v_booking.sessions -> v_index ->> 'status') = 'completed' then
    raise exception 'Sesi ini sudah completed';
  end if;

  v_new_sessions := '[]'::jsonb;
  for i in 0..(v_len-1) loop
    if i = v_index then
      v_new_sessions := v_new_sessions || jsonb_build_array(
        (v_booking.sessions -> i) || jsonb_build_object('status', 'completed')
      );
    else
      v_new_sessions := v_new_sessions || jsonb_build_array(v_booking.sessions -> i);
    end if;
  end loop;

  v_all_completed := true;
  for i in 0..(v_len-1) loop
    if (v_new_sessions -> i ->> 'status') is distinct from 'completed' then
      v_all_completed := false;
      exit;
    end if;
  end loop;

  v_category_id := v_booking.service_category_id;

  select ts.price into v_price_per_session
  from public.trainer_specializations ts
  where ts.trainer_id = v_booking.trainer_id
    and ts.category_id = v_category_id
    and ts.status = 'approved'
  limit 1;

  if v_price_per_session is null then
    select sc.price_per_session into v_price_per_session
    from public.service_categories sc where sc.id = v_category_id;
  end if;

  if v_price_per_session is null then
    raise exception 'Tidak dapat menentukan price per session untuk booking ini';
  end if;

  -- 1 poin = Rp1 (sama dengan trainer_submit_withdraw & tampilan saldo)
  v_points_per_session := v_price_per_session;

  update public.bookings
  set sessions = v_new_sessions, updated_at = now()
  where id = v_booking.id;

  update public.trainer
  set total_income = coalesce(total_income, 0) + v_price_per_session,
      total_points = coalesce(total_points, 0) + v_points_per_session,
      updated_at   = now()
  where id = v_booking.trainer_id;

  insert into public.trainer_points_history (
    trainer_id, booking_id, session_date, session_time,
    points, amount, status, type, note, created_at
  ) values (
    v_booking.trainer_id, v_booking.id, p_session_date, p_session_time::time,
    v_points_per_session, v_points_per_session, 'in', 'session_income',
    format('Income sesi training booking %s (%s %s)', v_booking.id, p_session_date, p_session_time),
    now()
  );

  return jsonb_build_object(
    'booking_id', v_booking.id,
    'session_date', p_session_date,
    'session_time', p_session_time,
    'all_completed', v_all_completed,
    'price_per_session', v_price_per_session,
    'points_added', v_points_per_session
  );
end;
$function$;


-- 2) OTOMATISASI SESI MACET
--
-- Tipe notifikasi baru harus didaftarkan dulu: CHECK constraint-nya menolak
-- nilai di luar daftar, dan insert yang ditolak akan menggagalkan seluruh
-- fungsi cron (bukan gagal diam-diam).
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type = any (array[
    'upcoming','ongoing','canceled','rescheduled','booking_confirmed',
    'booking_rejected','booking_cancelled','training_done',
    'pending_confirm_reminder','session_note_shared','booking_updated'
  ]));

--
-- `process_pending_confirmation_sessions` sudah menangani "trainer tidak
-- mengambil pesanan" (auto-cancel T-30 menit). Yang belum ada: sesi yang sudah
-- dikonfirmasi tapi tidak pernah dijalankan (trainer tidak datang), sesi yang
-- ditinggal `in_progress`, dan sesi yang menunggu konfirmasi customer
-- selamanya. Ketiganya membuat booking menggantung dan informasi antara
-- customer & trainer jadi tidak sinkron.
create or replace function public.process_stale_sessions()
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  b            record;
  sess         jsonb;
  sess_dt      timestamptz;
  now_ts       timestamptz := now();
  new_status   text;
  reason       text;
  cust_title   text;
  cust_body    text;
  tr_title     text;
  tr_body      text;
begin
  for b in
    select id, trainer_id, customer_id, sessions
    from bookings
    where sessions::text ~ '(upcoming|ongoing|in_progress|waiting_customer_confirm)'
  loop
    for sess in select * from jsonb_array_elements(b.sessions)
    loop
      sess_dt := (
        (sess->>'date') || ' ' ||
        lpad(split_part(sess->>'time', ':', 1), 2, '0') || ':' ||
        lpad(split_part(sess->>'time', ':', 2), 2, '0') || ':00'
      )::timestamp at time zone 'Asia/Jakarta';

      new_status := null;

      -- (a) Trainer tidak datang: sesi sudah dikonfirmasi tapi tidak pernah
      --     dimulai, dan jadwalnya lewat >2 jam.
      if sess->>'status' in ('upcoming', 'ongoing') and sess_dt < now_ts - interval '2 hours' then
        new_status := 'cancelled';
        reason     := 'trainer_no_show';
        cust_title := 'Sesi Dibatalkan — Coach Tidak Hadir';
        cust_body  := 'Coach tidak memulai sesi ini. Sesi dibatalkan dan biayanya akan ditinjau untuk pengembalian dana.';
        tr_title   := 'Sesi Dibatalkan — Tidak Dimulai';
        tr_body    := 'Sesi ini lewat lebih dari 2 jam tanpa dimulai, jadi dibatalkan otomatis.';

      -- (b) Sesi ditinggal berjalan: trainer memulai tapi tidak pernah
      --     menyelesaikan. Diserahkan ke customer untuk dikonfirmasi supaya
      --     latihan yang benar-benar terjadi tidak hangus.
      elsif sess->>'status' = 'in_progress' and sess_dt < now_ts - interval '6 hours' then
        new_status := 'waiting_customer_confirm';
        reason     := 'trainer_did_not_finish';
        cust_title := 'Konfirmasi Sesi Latihanmu';
        cust_body  := 'Coach belum menutup sesi ini. Kalau latihanmu sudah berjalan, konfirmasi sekarang.';
        tr_title   := 'Sesi Belum Ditutup';
        tr_body    := 'Sesi ini belum kamu selesaikan. Konfirmasi sekarang diserahkan ke customer.';

      -- (c) Customer tidak pernah mengonfirmasi: setelah 3 hari dianggap
      --     selesai supaya pembayaran trainer tidak menggantung selamanya.
      elsif sess->>'status' = 'waiting_customer_confirm' and sess_dt < now_ts - interval '3 days' then
        new_status := 'completed';
        reason     := 'auto_completed_no_customer_confirm';
        cust_title := 'Sesi Ditandai Selesai';
        cust_body  := 'Sesi ini ditandai selesai otomatis karena tidak dikonfirmasi dalam 3 hari.';
        tr_title   := 'Sesi Ditandai Selesai';
        tr_body    := 'Customer tidak mengonfirmasi dalam 3 hari, sesi ditandai selesai otomatis.';
      end if;

      continue when new_status is null;

      update bookings
      set sessions = (
            select jsonb_agg(
              case
                when s->>'date' = sess->>'date'
                 and s->>'time' = sess->>'time'
                 and s->>'status' = sess->>'status'
                then s || jsonb_build_object('status', new_status, 'auto_reason', reason)
                else s
              end
            )
            from jsonb_array_elements(sessions) as s
          ),
          updated_at = now()
      where id = b.id;

      insert into notifications (user_id, role, type, title, message, data, is_read, created_at)
      values (
        b.customer_id, 'customer',
        case when new_status = 'cancelled' then 'booking_cancelled' else 'booking_updated' end,
        cust_title, cust_body,
        jsonb_build_object('booking_id', b.id, 'session_date', sess->>'date',
                           'session_time', sess->>'time', 'reason', reason),
        false, now()
      );

      insert into notifications (user_id, role, type, title, message, data, is_read, created_at)
      values (
        b.trainer_id, 'trainer',
        case when new_status = 'cancelled' then 'booking_cancelled' else 'booking_updated' end,
        tr_title, tr_body,
        jsonb_build_object('booking_id', b.id, 'session_date', sess->>'date',
                           'session_time', sess->>'time', 'reason', reason),
        false, now()
      );

      perform send_expo_push(b.customer_id, cust_title, cust_body,
        jsonb_build_object('booking_id', b.id, 'type', 'booking_updated'));
      perform send_expo_push(b.trainer_id, tr_title, tr_body,
        jsonb_build_object('booking_id', b.id, 'type', 'booking_updated'));
    end loop;
  end loop;
end;
$function$;

-- Sekali per 10 menit sudah cukup: ketiga ambang waktunya jam/hari, bukan menit.
select cron.schedule('process-stale-sessions', '*/10 * * * *', 'SELECT process_stale_sessions()');
