-- Customer tidak pernah dapat PUSH notification saat trainer selesaikan sesi.
-- `app/trainer/training-finish/index.tsx` cuma insert langsung ke tabel
-- `notifications` dari client — itu sukses (baris in-app muncul), tapi
-- `send_expo_push()` di-lock-down (authenticated tidak boleh panggil langsung,
-- lihat lock_down_security_definer_rpcs.sql), jadi tidak ada push yang
-- terkirim. Customer baru tahu latihan selesai kalau kebetulan buka app dan
-- lihat bell notifikasi.
--
-- Fix: satu RPC yang insert notifikasi + push sekaligus, dipanggil trainer
-- setelah submit laporan sesi. Client tidak lagi insert manual ke
-- `notifications` untuk training_done.
create or replace function public.notify_customer_training_done(
  p_booking_id uuid,
  p_session_date text,
  p_session_time text
)
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  b     record;
  actor uuid := auth.uid();
begin
  if actor is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select customer_id, trainer_id into b
  from bookings where id = p_booking_id;

  if not found then
    raise exception 'Booking tidak ditemukan';
  end if;

  if actor <> b.trainer_id then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  insert into notifications (user_id, role, type, title, message, data, is_read, created_at)
  values (
    b.customer_id, 'customer', 'training_done',
    'Pelatihan Selesai — Konfirmasi Diperlukan',
    'Trainer telah menyelesaikan sesi. Silakan konfirmasi dan beri feedback.',
    jsonb_build_object(
      'booking_id', p_booking_id,
      'trainer_id', actor,
      'session_date', p_session_date,
      'session_time', p_session_time
    ),
    false, now()
  );

  perform send_expo_push(
    b.customer_id,
    'Pelatihan Selesai',
    'Trainer telah menyelesaikan sesi. Ketuk untuk konfirmasi & beri feedback.',
    jsonb_build_object('booking_id', p_booking_id, 'type', 'training_done')
  );
end;
$function$;

revoke execute on function public.notify_customer_training_done(uuid, text, text) from public, anon;
grant execute on function public.notify_customer_training_done(uuid, text, text) to authenticated, service_role;
