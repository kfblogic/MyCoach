-- Harga per tipe sesi (Single/Couple/Group/Corporate) alih-alih 1 harga flat per
-- kategori. `trainer_specializations.price` tetap dipertahankan sebagai harga
-- "mulai dari" (MIN antar tipe) supaya kartu list trainer & fallback lama tidak
-- perlu diubah — lihat useTrainerRealtime.ts (category_min_prices) & checkout.
alter table public.trainer_availability
  add column if not exists prices_by_type jsonb not null default '{}'::jsonb;

comment on column public.trainer_availability.prices_by_type is
  'Harga per sesi per tipe booking, mis. {"single":150000,"couple":250000}. Key = booking_type huruf kecil.';

comment on column public.trainer_availability.session_packages is
  'Array {type, sessions, price} sejak migration ini — type = booking_type huruf kecil (dulu tanpa type, dianggap "single").';

-- complete_booking_session: pakai harga sesuai booking_type booking yang
-- sebenarnya (bukan MIN kategori) kalau trainer sudah set harga per tipe;
-- fallback ke skema lama (flat per kategori, lalu default kategori).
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
  v_booking_type        text;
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
  v_booking_type := lower(coalesce(v_booking.booking_type, 'single'));

  -- 1) harga per tipe booking (baru)
  select (ta.prices_by_type ->> v_booking_type)::bigint into v_price_per_session
  from public.trainer_availability ta
  where ta.trainer_id = v_booking.trainer_id
    and ta.service_category_id = v_category_id
    and ta.prices_by_type ? v_booking_type
  limit 1;

  -- 2) fallback: harga flat lama per kategori (trainer belum set harga per tipe)
  if v_price_per_session is null then
    select ts.price into v_price_per_session
    from public.trainer_specializations ts
    where ts.trainer_id = v_booking.trainer_id
      and ts.category_id = v_category_id
      and ts.status = 'approved'
    limit 1;
  end if;

  -- 3) fallback terakhir: default kategori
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
