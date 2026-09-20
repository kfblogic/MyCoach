-- Uji uang + chat, TANPA akun uji: meniru customer/trainer lewat klaim JWT dalam SATU transaksi yang di-ROLLBACK.
-- Jalankan: npx -y supabase@latest db query --linked --project-ref udarzatkwekcxrzekbkn -f scripts/sql/test_money_and_chat.sql
-- Keluaran: baris "PASS ..." / "FAIL ..." / "INFO ...". Tidak ada perubahan permanen.
begin;
create temp table res(msg text);
grant all on res to public;
do $$
declare
  b record; conv uuid; v_price bigint; pts0 bigint; pts1 bigint; n0 int; n1 int; r jsonb; ok boolean;
begin
  select id, customer_id, trainer_id into b from public.bookings where customer_id is not null and trainer_id is not null limit 1;
  if b.id is null then insert into res values ('SKIP: tidak ada booking'); return; end if;

  update public.bookings set sessions = jsonb_build_array(
    jsonb_build_object('date','2099-02-01','time','10:00','status','waiting_customer_confirm'),
    jsonb_build_object('date','2099-02-02','time','10:00','status','pending_confirmation')
  ) where id = b.id;
  select coalesce(total_points,0) into pts0 from public.trainer where id = b.trainer_id;

  -- ===== UANG =====
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  execute 'set local role authenticated';

  -- A) customer menyelesaikan sesi: berhasil, mengembalikan points_added
  begin
    r := public.complete_booking_session(b.trainer_id, b.id, '2099-02-01'::date, '10:00');
    v_price := (r->>'points_added')::bigint;
    insert into res values (format('PASS A customer complete berhasil, points_added=%s', v_price));
  exception when others then insert into res values (format('FAIL A customer complete gagal: %s', sqlerrm)); return; end;

  -- B) panggilan kedua pada sesi yang sama: HARUS ditolak (tidak ada pembayaran ganda)
  begin
    perform public.complete_booking_session(b.trainer_id, b.id, '2099-02-01'::date, '10:00');
    insert into res values ('FAIL B pembayaran GANDA lolos');
  exception when others then insert into res values ('PASS B panggilan kedua ditolak'); end;

  -- C) sesi pending (belum diselesaikan trainer): HARUS ditolak
  begin
    perform public.complete_booking_session(b.trainer_id, b.id, '2099-02-02'::date, '10:00');
    insert into res values ('FAIL C selesai tanpa trainer menyelesaikan lolos');
  exception when others then insert into res values ('PASS C sesi belum waiting ditolak'); end;

  -- D) pihak ketiga: HARUS ditolak
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  begin
    perform public.complete_booking_session(b.trainer_id, b.id, '2099-02-01'::date, '10:00');
    insert into res values ('FAIL D pihak ketiga lolos');
  exception when others then insert into res values ('PASS D pihak ketiga ditolak'); end;

  execute 'reset role';
  select coalesce(total_points,0) into pts1 from public.trainer where id = b.trainer_id;
  insert into res values (case when pts1 - pts0 = v_price then format('PASS E poin trainer naik tepat %s (sekali)', v_price)
                               else format('FAIL E poin trainer naik %s, seharusnya %s', pts1 - pts0, v_price) end);

  -- ===== CHAT =====
  select id into conv from public.conversations where trainer_id = b.trainer_id and customer_id = b.customer_id limit 1;
  if conv is null then
    insert into public.conversations (trainer_id, customer_id, messages, last_message, last_message_at, last_sender_id)
    values (b.trainer_id, b.customer_id, '[]'::jsonb, 'x', now(), b.customer_id) returning id into conv;
  end if;
  select jsonb_array_length(coalesce(messages,'[]'::jsonb)) into n0 from public.conversations where id = conv;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  r := public.append_chat_message(conv, jsonb_build_object('id','t1','text','dari customer','sender_id', b.trainer_id::text), 'dari customer');
  perform set_config('request.jwt.claim.sub', b.trainer_id::text, true);
  r := public.append_chat_message(conv, jsonb_build_object('id','t2','text','dari trainer'), 'dari trainer');
  execute 'reset role';

  select jsonb_array_length(messages) into n1 from public.conversations where id = conv;
  insert into res values (case when n1 = n0 + 2 then 'PASS F dua pesan berurutan tersimpan semua' else format('FAIL F pesan %s -> %s (harus +2)', n0, n1) end);

  select (messages -> (jsonb_array_length(messages) - 2) ->> 'sender_id') = b.customer_id::text into ok from public.conversations where id = conv;
  insert into res values (case when ok then 'PASS G sender_id dipaksa = pemanggil (pemalsuan ditolak)' else 'FAIL G sender_id palsu tersimpan' end);

  insert into res select case when unread_for_trainer = 0 and coalesce(unread_for_customer,0) >= 1 and last_sender_id = b.trainer_id
                              then 'PASS H unread & last_sender dihitung server' else format('FAIL H unread_t=%s unread_c=%s', unread_for_trainer, unread_for_customer) end
  from public.conversations where id = conv;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  begin
    perform public.append_chat_message(conv, jsonb_build_object('id','t3','text','penyusup'), 'penyusup');
    insert into res values ('FAIL I non-peserta bisa kirim pesan');
  exception when insufficient_privilege then insert into res values ('PASS I non-peserta ditolak'); end;
end $$;
select msg from pg_temp.res;
rollback;
