-- supabase/migrations/session_status_integrity.sql
-- Uji penetrasi QA 2026-09 — dua celah pada status sesi (JSON `bookings.sessions`):
--
-- (1) `complete_booking_session` adalah SECURITY INVOKER tanpa cek pemanggil & status. Ia mengkredit
--     income + poin trainer. Trainer bisa memanggilnya untuk booking sendiri (mendapat uang tanpa
--     konfirmasi customer); sebaliknya customer (pemanggil sah) tidak lolos RLS tabel `trainer` sehingga
--     alur "Konfirmasi selesai" jatuh ke fallback yang menandai `completed` TANPA membayar trainer.
--     Sekarang: SECURITY DEFINER, hanya customer pemilik booking (atau admin/service), hanya untuk sesi
--     berstatus `waiting_customer_confirm`, sekali saja (status berubah jadi completed di fungsi yang sama).
--
-- (2) Update langsung ke `bookings.sessions` tidak divalidasi: peserta mana pun bisa memaksa status
--     (mis. customer mengubah sesi jadi `completed`/`upcoming`, trainer menandai `completed`, menghidupkan
--     lagi sesi `cancelled`). Trigger `bookings_guard_session_status` menerapkan state machine per peran.
--
-- Bypass: admin, service role / proses server (auth.uid() null), dan fungsi ini sendiri (flag transaksi
-- lokal `app.session_rpc`, tidak bisa di-set dari client karena set_config tidak diekspos PostgREST).
--
-- ROLLBACK: drop trigger bookings_guard_session_status on public.bookings;
--           (fungsi complete_booking_session lama ada di trainer_price_per_booking_type.sql)

-- ─── 1) complete_booking_session ────────────────────────────────────────────────────────────────────
create or replace function public.complete_booking_session(
  p_trainer_id uuid,
  p_booking_id uuid,
  p_session_date date,
  p_session_time text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_booking           public.bookings%rowtype;
  v_index             int;
  v_len               int;
  v_new_sessions      jsonb;
  v_all_completed     boolean;
  v_price_per_session bigint;
  v_category_id       uuid;
  v_booking_type      text;
  v_uid               uuid := auth.uid();
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking tidak ditemukan';
  end if;

  -- Hanya customer pemilik booking (atau admin / proses server) yang boleh mengonfirmasi selesai.
  if v_uid is not null and not public.is_admin() and v_uid is distinct from v_booking.customer_id then
    raise exception 'Hanya customer pemilik booking yang dapat mengonfirmasi sesi selesai' using errcode = '42501';
  end if;

  -- p_trainer_id dipertahankan demi kompatibilitas klien lama; sumber kebenaran = booking.
  if p_trainer_id is not null and p_trainer_id is distinct from v_booking.trainer_id then
    raise exception 'Trainer tidak cocok dengan booking';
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
       and left(coalesce(v_booking.sessions -> i ->> 'time', ''), 5) = left(p_session_time, 5) then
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
  if (v_booking.sessions -> v_index ->> 'status') is distinct from 'waiting_customer_confirm' then
    raise exception 'Sesi belum diselesaikan trainer (status bukan waiting_customer_confirm)';
  end if;

  v_new_sessions := '[]'::jsonb;
  for i in 0..(v_len-1) loop
    if i = v_index then
      v_new_sessions := v_new_sessions || jsonb_build_array(
        (v_booking.sessions -> i) || jsonb_build_object('status', 'completed', 'confirmed_at', now())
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

  select (ta.prices_by_type ->> v_booking_type)::bigint into v_price_per_session
  from public.trainer_availability ta
  where ta.trainer_id = v_booking.trainer_id
    and ta.service_category_id = v_category_id
    and ta.prices_by_type ? v_booking_type
  limit 1;

  if v_price_per_session is null then
    select ts.price into v_price_per_session
    from public.trainer_specializations ts
    where ts.trainer_id = v_booking.trainer_id
      and ts.category_id = v_category_id
      and ts.status = 'approved'
    limit 1;
  end if;

  if v_price_per_session is null then
    select sc.price_per_session into v_price_per_session
    from public.service_categories sc where sc.id = v_category_id;
  end if;

  if v_price_per_session is null then
    raise exception 'Tidak dapat menentukan price per session untuk booking ini';
  end if;

  -- Flag transaksi-lokal: izinkan trigger bookings_guard_session_status meloloskan `completed` ini.
  perform set_config('app.session_rpc', '1', true);

  update public.bookings
  set sessions = v_new_sessions, updated_at = now()
  where id = v_booking.id;

  -- 1 poin = Rp1 (sama dengan trainer_submit_withdraw & tampilan saldo)
  update public.trainer
  set total_income = coalesce(total_income, 0) + v_price_per_session,
      total_points = coalesce(total_points, 0) + v_price_per_session,
      updated_at   = now()
  where id = v_booking.trainer_id;

  insert into public.trainer_points_history (
    trainer_id, booking_id, session_date, session_time,
    points, amount, status, type, note, created_at
  ) values (
    v_booking.trainer_id, v_booking.id, p_session_date, left(p_session_time, 5)::time,
    v_price_per_session, v_price_per_session, 'in', 'session_income',
    format('Income sesi training booking %s (%s %s)', v_booking.id, p_session_date, left(p_session_time, 5)),
    now()
  );

  perform set_config('app.session_rpc', '', true);

  return jsonb_build_object(
    'booking_id', v_booking.id,
    'session_date', p_session_date,
    'session_time', p_session_time,
    'all_completed', v_all_completed,
    'price_per_session', v_price_per_session,
    'points_added', v_price_per_session
  );
end;
$function$;

revoke all on function public.complete_booking_session(uuid, uuid, date, text) from public, anon;
grant execute on function public.complete_booking_session(uuid, uuid, date, text) to authenticated, service_role;

-- ─── 2) State machine status sesi ───────────────────────────────────────────────────────────────────
-- Sesi dikenali lewat kunci (date, time[0..5]) — bukan indeks — karena beberapa alur menyusun ulang array.
-- Hanya PERUBAHAN status yang diperiksa; perubahan tanggal/jam dengan status tetap tidak diblokir di sini.
create or replace function public.bookings_guard_session_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_role  text;
  o       jsonb;
  n       jsonb;
  v_key   text;
  v_old   text;
  v_new   text;
  v_ok    boolean;
begin
  if v_uid is null or public.is_admin() or coalesce(current_setting('app.session_rpc', true), '') = '1' then
    return new;
  end if;
  if new.sessions is not distinct from old.sessions then
    return new;
  end if;
  if jsonb_typeof(new.sessions) <> 'array' or jsonb_typeof(coalesce(old.sessions, '[]'::jsonb)) <> 'array' then
    return new;
  end if;

  v_role := case
    when v_uid = old.trainer_id then 'trainer'
    when v_uid = old.customer_id then 'customer'
    else null
  end;
  if v_role is null then
    raise exception 'bukan peserta booking' using errcode = '42501';
  end if;

  -- Sesi baru (kunci belum ada di versi lama): hanya boleh masuk sebagai pending_confirmation / upcoming.
  for n in select * from jsonb_array_elements(new.sessions) loop
    v_key := (n ->> 'date') || ' ' || left(coalesce(n ->> 'time', ''), 5);
    v_new := coalesce(n ->> 'status', 'upcoming');
    select s into o
    from jsonb_array_elements(coalesce(old.sessions, '[]'::jsonb)) s
    where (s ->> 'date') || ' ' || left(coalesce(s ->> 'time', ''), 5) = v_key
    limit 1;

    if o is null then
      if v_new not in ('pending_confirmation', 'upcoming') then
        raise exception 'sesi baru tidak boleh berstatus %', v_new using errcode = '42501';
      end if;
      continue;
    end if;

    v_old := coalesce(o ->> 'status', 'upcoming');
    if v_old = v_new then
      continue;
    end if;

    v_ok := false;
    if v_role = 'trainer' then
      v_ok := (v_old, v_new) in (
        ('pending_confirmation', 'upcoming'), ('pending_confirmation', 'cancelled'),
        ('pending_confirmation', 'cancel_pending'), ('upcoming', 'cancel_pending'), ('ongoing', 'cancel_pending'),
        ('upcoming', 'ongoing'), ('upcoming', 'cancelled'),
        ('ongoing', 'in_progress'), ('ongoing', 'cancelled'),
        ('in_progress', 'waiting_customer_confirm'),
        ('cancel_pending', 'upcoming'), ('cancel_pending', 'cancelled')
      );
    else
      v_ok := (v_old, v_new) in (
        ('pending_confirmation', 'cancelled'), ('upcoming', 'cancelled'), ('ongoing', 'cancelled'),
        ('cancel_pending', 'cancelled'),
        ('cancel_pending', 'pending_confirmation'), ('cancel_pending', 'upcoming'), ('cancel_pending', 'ongoing'),
        ('upcoming', 'pending_confirmation'), ('ongoing', 'pending_confirmation')
      );
    end if;

    if not v_ok then
      raise exception 'transisi status sesi % -> % tidak diizinkan untuk %', v_old, v_new, v_role
        using errcode = '42501';
    end if;
  end loop;

  -- Sesi completed tidak boleh hilang / berubah (uang sudah dibayarkan).
  for o in select * from jsonb_array_elements(coalesce(old.sessions, '[]'::jsonb)) loop
    if coalesce(o ->> 'status', '') = 'completed' then
      v_key := (o ->> 'date') || ' ' || left(coalesce(o ->> 'time', ''), 5);
      if not exists (
        select 1 from jsonb_array_elements(new.sessions) s
        where (s ->> 'date') || ' ' || left(coalesce(s ->> 'time', ''), 5) = v_key
          and coalesce(s ->> 'status', '') = 'completed'
      ) then
        raise exception 'sesi completed tidak boleh diubah atau dihapus' using errcode = '42501';
      end if;
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.bookings_guard_session_status() from public, anon, authenticated;

drop trigger if exists bookings_guard_session_status on public.bookings;
create trigger bookings_guard_session_status
  before update of sessions on public.bookings
  for each row execute function public.bookings_guard_session_status();
