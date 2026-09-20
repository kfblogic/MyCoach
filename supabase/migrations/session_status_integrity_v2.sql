-- supabase/migrations/session_status_integrity_v2.sql
-- Lanjutan session_status_integrity.sql — menutup celah yang tersisa pada `bookings.sessions`:
--
--  1) Sesi baru: customer hanya boleh menambah `pending_confirmation` (butuh konfirmasi trainer);
--     trainer boleh `pending_confirmation`/`upcoming`. Sebelumnya customer bisa "memindahkan" sesi dengan
--     mengganti tanggal/jam langsung dan memberi status `upcoming` sendiri (melewati konfirmasi trainer).
--  2) Penghapusan sesi: sesi `ongoing`/`in_progress`/`waiting_customer_confirm`/`completed` tidak boleh hilang
--     (menghindari pembayaran/laporan); sesi aktif lain hanya boleh dihapus bila diganti sesi baru
--     (jumlah sesi baru >= jumlah sesi aktif yang hilang) — mencegah pembatalan senyap lewat penghapusan.
--  3) Pembatalan langsung oleh customer harus >= 1 jam sebelum mulai (aturan yang sama dengan RPC
--     cancel_booking_session); trainer TIDAK boleh membatalkan sesi yang sudah dikonfirmasi secara langsung
--     (wajib lewat request_cancel_booking_session + persetujuan customer). Menolak sesi `pending_confirmation` tetap boleh.
--  4) customer_refund_for_booking: refund poin hanya bila booking memang punya sesi `cancelled`
--     (sebelumnya peserta mana pun bisa mengklaim poin sekali per booking tanpa membatalkan apa pun).
--     CATATAN: rasio refund (harga/100 poin) TIDAK diubah; tidak konsisten dengan 1 poin customer = Rp 1.000
--     (lib/customer/points.ts). Poin belum bisa dipakai membayar (canUseLoyalty=false) — putuskan sebelum diaktifkan.
--
-- ROLLBACK: jalankan ulang session_status_integrity.sql (mengembalikan fungsi trigger versi 1).

create or replace function public.bookings_guard_session_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid            uuid := auth.uid();
  v_role           text;
  o                jsonb;
  n                jsonb;
  v_key            text;
  v_old            text;
  v_new            text;
  v_ok             boolean;
  v_added          int := 0;
  v_removed_active int := 0;
  v_start          timestamptz;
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

  for n in select * from jsonb_array_elements(new.sessions) loop
    v_key := (n ->> 'date') || ' ' || left(coalesce(n ->> 'time', ''), 5);
    v_new := coalesce(n ->> 'status', 'upcoming');
    o := null;
    select s into o
    from jsonb_array_elements(coalesce(old.sessions, '[]'::jsonb)) s
    where (s ->> 'date') || ' ' || left(coalesce(s ->> 'time', ''), 5) = v_key
    limit 1;

    if o is null then
      -- sesi baru
      v_added := v_added + 1;
      if v_role = 'customer' and v_new <> 'pending_confirmation' then
        raise exception 'sesi baru dari customer harus pending_confirmation (bukan %)', v_new using errcode = '42501';
      end if;
      if v_role = 'trainer' and v_new not in ('pending_confirmation', 'upcoming') then
        raise exception 'sesi baru tidak boleh berstatus %', v_new using errcode = '42501';
      end if;
      continue;
    end if;

    v_old := coalesce(o ->> 'status', 'upcoming');
    if v_old = v_new then
      continue;
    end if;

    if v_role = 'trainer' then
      v_ok := (v_old, v_new) in (
        ('pending_confirmation', 'upcoming'), ('pending_confirmation', 'cancelled'),
        ('pending_confirmation', 'cancel_pending'), ('upcoming', 'cancel_pending'), ('ongoing', 'cancel_pending'),
        ('upcoming', 'ongoing'),
        ('ongoing', 'in_progress'),
        ('in_progress', 'waiting_customer_confirm'),
        ('cancel_pending', 'upcoming')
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

    -- customer membatalkan langsung: minimal 1 jam sebelum mulai (persetujuan pembatalan trainer dikecualikan)
    if v_role = 'customer' and v_new = 'cancelled' and v_old <> 'cancel_pending' then
      begin
        v_start := ((n ->> 'date') || ' ' || left(coalesce(n ->> 'time', '00:00'), 5) || ':00')::timestamp
                   at time zone 'Asia/Jakarta';
      exception when others then
        v_start := null;
      end;
      if v_start is not null and v_start < now() + interval '1 hour' then
        raise exception 'pembatalan hanya bisa minimal 1 jam sebelum sesi dimulai' using errcode = '42501';
      end if;
    end if;
  end loop;

  -- sesi lama yang hilang dari versi baru
  for o in select * from jsonb_array_elements(coalesce(old.sessions, '[]'::jsonb)) loop
    v_key := (o ->> 'date') || ' ' || left(coalesce(o ->> 'time', ''), 5);
    if not exists (
      select 1 from jsonb_array_elements(new.sessions) s
      where (s ->> 'date') || ' ' || left(coalesce(s ->> 'time', ''), 5) = v_key
    ) then
      v_old := coalesce(o ->> 'status', 'upcoming');
      if v_old in ('ongoing', 'in_progress', 'waiting_customer_confirm', 'completed') then
        raise exception 'sesi % tidak boleh dihapus', v_old using errcode = '42501';
      end if;
      if v_old <> 'cancelled' then
        v_removed_active := v_removed_active + 1;
      end if;
    end if;
  end loop;

  if v_removed_active > v_added then
    raise exception 'sesi aktif tidak boleh dihapus tanpa sesi pengganti' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.bookings_guard_session_status() from public, anon, authenticated;

-- ─── customer_refund_for_booking: wajib ada sesi cancelled ───────────────────────────────────────────
create or replace function public.customer_refund_for_booking(p_booking_id uuid, p_note text default null::text)
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_customer_id   uuid;
  v_trainer_id    uuid;
  v_category_id   uuid;
  v_sessions      jsonb;
  v_price         bigint;
  v_points        bigint;
  v_note          text;
  v_marker        text := 'refund:' || p_booking_id::text;
begin
  select customer_id, trainer_id, service_category_id, sessions
  into v_customer_id, v_trainer_id, v_category_id, v_sessions
  from public.bookings
  where id = p_booking_id;

  if not found then
    raise exception 'Booking % not found', p_booking_id;
  end if;

  -- Hanya customer pemilik atau trainer yang menangani booking ini.
  if auth.uid() is null or auth.uid() not in (v_customer_id, v_trainer_id) then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  -- Refund hanya untuk booking yang memang punya sesi dibatalkan.
  if jsonb_typeof(coalesce(v_sessions, '[]'::jsonb)) <> 'array'
     or not exists (select 1 from jsonb_array_elements(v_sessions) s where s ->> 'status' = 'cancelled') then
    raise exception 'Tidak ada sesi yang dibatalkan pada booking ini' using errcode = '42501';
  end if;

  -- Idempoten: satu booking hanya bisa direfund sekali.
  perform 1 from public.customer_points_history
  where customer_id = v_customer_id and note like '%' || v_marker || '%';
  if found then
    return;
  end if;

  if v_category_id is null then
    raise exception 'Booking % does not have service_category_id', p_booking_id;
  end if;

  select ts.price into v_price
  from public.trainer_specializations ts
  where ts.trainer_id = v_trainer_id
    and ts.category_id = v_category_id
    and (ts.status = 'approved' or ts.status is null)
  order by ts.created_at desc
  limit 1;

  if v_price is null then
    raise exception 'Price not found for trainer % and category % (booking %)',
      v_trainer_id, v_category_id, p_booking_id;
  end if;

  v_points := floor(v_price / 100.0);
  if v_points <= 0 then
    raise exception 'Computed points <= 0 from price %, booking %', v_price, p_booking_id;
  end if;

  v_note := coalesce(p_note, 'Refund 1 sesi untuk booking ' || p_booking_id::text)
            || ' [' || v_marker || ']';

  perform public.customer_add_points(v_customer_id, v_points, v_note);
end;
$function$;

revoke all on function public.customer_refund_for_booking(uuid, text) from public, anon;
grant execute on function public.customer_refund_for_booking(uuid, text) to authenticated, service_role;
