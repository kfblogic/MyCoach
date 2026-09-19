-- supabase/migrations/notifications_security_step1_rpc.sql
-- TAHAP 1 pengamanan `notifications` (ADITIF).
--
-- Masalah: policy "authenticated can insert notifications" (with_check: auth.role()='authenticated')
-- membuat user login mana pun bisa menyisipkan notifikasi untuk user MANA PUN (spoofing/phishing).
-- Solusi: client mengirim notifikasi lewat RPC ini, yang memastikan pengirim & penerima
-- memang terkait (punya booking bersama), membatasi tipe, dan menurunkan `role` dari server.
-- Tahap 2 (notifications_security_step2_lockdown.sql) mencabut insert langsung.

create or replace function public.send_notification(
  p_user_id    uuid,
  p_type       text,
  p_title      text,
  p_message    text default null,
  p_booking_id uuid default null,
  p_data       jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_role  text;
  v_id    uuid;
  -- Tipe yang boleh dikirim client. Tipe sistem (admin_broadcast, new_booking_request,
  -- training_done, pending_confirm_reminder, ongoing) hanya lewat fungsi/trigger server.
  v_allowed constant text[] := array[
    'booking_cancelled','booking_confirmed','booking_rejected','booking_updated',
    'canceled','rescheduled','session_note_shared','upcoming'
  ];
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_user_id is null or p_user_id = v_uid then
    raise exception 'invalid recipient' using errcode = '22023';
  end if;
  if p_type is null or not (p_type = any (v_allowed)) then
    raise exception 'notification type not allowed' using errcode = '22023';
  end if;
  if p_title is null or length(btrim(p_title)) = 0 or length(p_title) > 120 then
    raise exception 'invalid title' using errcode = '22023';
  end if;
  if p_message is not null and length(p_message) > 500 then
    raise exception 'message too long' using errcode = '22023';
  end if;
  if pg_column_size(coalesce(p_data, '{}'::jsonb)) > 8192 then
    raise exception 'data too large' using errcode = '22023';
  end if;

  -- Pengirim & penerima harus terkait lewat booking (bila p_booking_id diberikan, booking itu
  -- sendiri yang harus melibatkan keduanya). Admin boleh ke siapa pun.
  if not public.is_admin() then
    if p_booking_id is not null then
      if not exists (
        select 1 from public.bookings b
        where b.id = p_booking_id
          and ((b.trainer_id = v_uid and b.customer_id = p_user_id)
            or (b.customer_id = v_uid and b.trainer_id = p_user_id))
      ) then
        raise exception 'not related to this booking' using errcode = '42501';
      end if;
    else
      if not exists (
        select 1 from public.bookings b
        where (b.trainer_id = v_uid and b.customer_id = p_user_id)
           or (b.customer_id = v_uid and b.trainer_id = p_user_id)
      ) then
        raise exception 'not related to recipient' using errcode = '42501';
      end if;
    end if;
  end if;

  -- role penerima dari server (bukan dari client).
  select case when p.role::text in ('trainer','customer') then p.role::text else null end
    into v_role
  from public.profiles p where p.id = p_user_id;
  if v_role is null then
    raise exception 'recipient has no valid role' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, role, type, title, message, booking_id, data, is_read)
  values (p_user_id, v_role, p_type, btrim(p_title), p_message, p_booking_id, coalesce(p_data, '{}'::jsonb), false)
  returning id into v_id;

  -- Push ke perangkat penerima (sebelumnya notifikasi dari client tidak pernah memicu push).
  -- Kegagalan push tidak boleh menggagalkan notifikasi in-app.
  begin
    perform public.send_expo_push(
      p_user_id, btrim(p_title), coalesce(p_message, ''),
      jsonb_build_object('booking_id', p_booking_id, 'type', p_type)
    );
  exception when others then
    null;
  end;

  return v_id;
end;
$$;

revoke all on function public.send_notification(uuid, text, text, text, uuid, jsonb) from public, anon;
grant execute on function public.send_notification(uuid, text, text, text, uuid, jsonb) to authenticated;
