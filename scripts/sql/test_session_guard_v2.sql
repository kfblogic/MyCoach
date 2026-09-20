-- Uji session_status_integrity_v2.sql (sesi baru, penghapusan, batas waktu pembatalan, refund). Transaksi di-ROLLBACK.
-- Jalankan: npx -y supabase@latest db query --linked --project-ref udarzatkwekcxrzekbkn -f scripts/sql/test_session_guard_v2.sql
begin;
create temp table res(msg text);
grant all on res to public;
do $$
declare
  b record; near_d text; near_t text; far_d text := '2099-03-01'; base jsonb;
begin
  select id, customer_id, trainer_id into b from public.bookings where customer_id is not null and trainer_id is not null limit 1;
  if b.id is null then insert into res values ('SKIP: tidak ada booking'); return; end if;
  near_d := to_char((now() at time zone 'Asia/Jakarta') + interval '30 minutes', 'YYYY-MM-DD');
  near_t := to_char((now() at time zone 'Asia/Jakarta') + interval '30 minutes', 'HH24:MI');

  base := jsonb_build_array(
    jsonb_build_object('date', far_d, 'time', '10:00', 'status', 'upcoming'),
    jsonb_build_object('date', far_d, 'time', '11:00', 'status', 'pending_confirmation'),
    jsonb_build_object('date', far_d, 'time', '12:00', 'status', 'waiting_customer_confirm'),
    jsonb_build_object('date', near_d, 'time', near_t, 'status', 'upcoming'));

  -- ===== sebagai CUSTOMER =====
  update public.bookings set sessions = base where id = b.id;
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  execute 'set local role authenticated';

  begin update public.bookings set sessions = base || jsonb_build_array(jsonb_build_object('date', far_d, 'time', '13:00', 'status', 'upcoming')) where id = b.id;
    insert into res values ('FAIL 1 customer tambah sesi upcoming lolos');
  exception when insufficient_privilege then insert into res values ('PASS 1 customer tambah sesi upcoming ditolak'); end;

  begin update public.bookings set sessions = base || jsonb_build_array(jsonb_build_object('date', far_d, 'time', '13:00', 'status', 'pending_confirmation')) where id = b.id;
    raise exception 'ok' using errcode = 'P0002';
  exception when sqlstate 'P0002' then insert into res values ('PASS 2 customer tambah sesi pending_confirmation diizinkan');
  when others then insert into res values (format('FAIL 2 tambah pending ditolak: %s', sqlerrm)); end;

  begin update public.bookings set sessions = jsonb_build_array(base->0, base->1, base->3) where id = b.id;
    insert into res values ('FAIL 3 hapus sesi waiting_customer_confirm lolos');
  exception when insufficient_privilege then insert into res values ('PASS 3 hapus sesi waiting ditolak'); end;

  begin update public.bookings set sessions = jsonb_build_array(base->1, base->2, base->3) where id = b.id;
    insert into res values ('FAIL 4 hapus sesi upcoming tanpa pengganti lolos');
  exception when insufficient_privilege then insert into res values ('PASS 4 hapus sesi aktif tanpa pengganti ditolak'); end;

  begin update public.bookings set sessions = jsonb_build_array(base->1, base->2, base->3, jsonb_build_object('date', far_d, 'time', '15:00', 'status', 'pending_confirmation')) where id = b.id;
    raise exception 'ok' using errcode = 'P0002';
  exception when sqlstate 'P0002' then insert into res values ('PASS 5 ganti sesi (hapus + pending baru) diizinkan');
  when others then insert into res values (format('FAIL 5 penggantian ditolak: %s', sqlerrm)); end;

  begin update public.bookings set sessions = jsonb_set(base, '{3,status}', '"cancelled"') where id = b.id;
    insert into res values ('FAIL 6 customer batalkan sesi <1 jam lolos');
  exception when insufficient_privilege then insert into res values ('PASS 6 customer batalkan sesi <1 jam ditolak'); end;

  begin update public.bookings set sessions = jsonb_set(base, '{1,status}', '"cancelled"') where id = b.id;
    raise exception 'ok' using errcode = 'P0002';
  exception when sqlstate 'P0002' then insert into res values ('PASS 7 customer batalkan sesi jauh diizinkan');
  when others then insert into res values (format('FAIL 7 batal jauh ditolak: %s', sqlerrm)); end;

  -- ===== sebagai TRAINER (reset data dulu sebagai superuser) =====
  execute 'reset role';
  update public.bookings set sessions = base where id = b.id;
  perform set_config('request.jwt.claim.sub', b.trainer_id::text, true);
  execute 'set local role authenticated';

  begin update public.bookings set sessions = jsonb_set(base, '{0,status}', '"cancelled"') where id = b.id;
    insert into res values ('FAIL 8 trainer batalkan sesi upcoming langsung lolos');
  exception when insufficient_privilege then insert into res values ('PASS 8 trainer batalkan sesi terkonfirmasi langsung ditolak'); end;

  begin update public.bookings set sessions = jsonb_set(base, '{1,status}', '"cancelled"') where id = b.id;
    raise exception 'ok' using errcode = 'P0002';
  exception when sqlstate 'P0002' then insert into res values ('PASS 9 trainer menolak sesi pending diizinkan');
  when others then insert into res values (format('FAIL 9 tolak pending ditolak: %s', sqlerrm)); end;

  begin update public.bookings set sessions = jsonb_set(base, '{0,status}', '"cancel_pending"') where id = b.id;
    raise exception 'ok' using errcode = 'P0002';
  exception when sqlstate 'P0002' then insert into res values ('PASS 10 trainer ajukan pembatalan (cancel_pending) diizinkan');
  when others then insert into res values (format('FAIL 10 cancel_pending ditolak: %s', sqlerrm)); end;

  begin update public.bookings set sessions = jsonb_build_array(base->1, base->2, base->3, jsonb_build_object('date', far_d, 'time', '16:00', 'status', 'upcoming')) where id = b.id;
    raise exception 'ok' using errcode = 'P0002';
  exception when sqlstate 'P0002' then insert into res values ('PASS 11 trainer reschedule (hapus + upcoming baru) diizinkan');
  when others then insert into res values (format('FAIL 11 reschedule trainer ditolak: %s', sqlerrm)); end;

  -- ===== refund poin =====
  execute 'reset role';
  update public.bookings set sessions = base where id = b.id;
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  execute 'set local role authenticated';
  begin perform public.customer_refund_for_booking(b.id, 'uji');
    insert into res values ('FAIL 12 refund tanpa sesi cancelled lolos');
  exception when others then
    insert into res values (case when sqlerrm like 'Tidak ada sesi yang dibatalkan%' then 'PASS 12 refund tanpa sesi cancelled ditolak' else format('FAIL 12 ditolak dgn alasan lain: %s', sqlerrm) end);
  end;

  execute 'reset role';
  update public.bookings set sessions = jsonb_set(base, '{0,status}', '"cancelled"') where id = b.id;
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  execute 'set local role authenticated';
  begin perform public.customer_refund_for_booking(b.id, 'uji');
    insert into res values ('PASS 13 refund dengan sesi cancelled tidak diblokir aturan baru');
  exception when others then
    insert into res values (case when sqlerrm like 'Tidak ada sesi yang dibatalkan%' then 'FAIL 13 refund sah ditolak' else format('INFO 13 refund sah lolos aturan sesi; error lain: %s', sqlerrm) end);
  end;
end $$;
select msg from pg_temp.res;
rollback;
