-- Uji bayar dengan poin (pay_with_points) + refund poin (customer_refund_for_booking), TANPA akun uji:
-- semuanya dalam SATU transaksi yang di-ROLLBACK. Prasyarat: migration customer_points_payment.sql sudah di-apply.
-- Jalankan: npx -y supabase@latest db query --linked --project-ref udarzatkwekcxrzekbkn -f scripts/sql/test_points_payment.sql
-- Keluaran: baris "PASS ..." / "FAIL ..." / "SKIP ...". Tidak ada perubahan permanen.
begin;
create temp table res(msg text);
grant all on res to public;
do $$
declare
  b record; pay uuid; r jsonb; pts bigint; n int;
  ok_sessions jsonb := jsonb_build_array(
    jsonb_build_object('date','2099-03-01','time','10:00','status','pending_confirmation'),
    jsonb_build_object('date','2099-03-02','time','10:00','status','pending_confirmation'));
  one_cancelled jsonb := jsonb_build_array(
    jsonb_build_object('date','2099-03-01','time','10:00','status','cancelled'),
    jsonb_build_object('date','2099-03-02','time','10:00','status','pending_confirmation'));
  all_cancelled jsonb := jsonb_build_array(
    jsonb_build_object('date','2099-03-01','time','10:00','status','cancelled'),
    jsonb_build_object('date','2099-03-02','time','10:00','status','cancelled'));
begin
  select id, customer_id, trainer_id into b from public.bookings where customer_id is not null and trainer_id is not null limit 1;
  if b.id is null then insert into res values ('SKIP: tidak ada booking'); return; end if;

  update public.bookings set sessions = ok_sessions where id = b.id;
  update public.customer set points = 10 where id = b.customer_id;
  insert into public.payments (booking_id, method, status, subtotal_amount, tax_amount, service_fee, total_amount, provider, order_id)
  values (b.id, 'loyalty_points', 'pending_payment', 5000, 0, 1000, 6000, 'points', 'POINTS-TEST-' || gen_random_uuid()::text)
  returning id into pay;

  -- A) saldo kurang (10 < 20): ditolak, poin & status tidak berubah
  r := public.pay_with_points(pay, 20);
  select points into pts from public.customer where id = b.customer_id;
  insert into res values (case when (r->>'ok')::boolean is false and r->>'reason' = 'insufficient_points' and pts = 10
    then 'PASS A saldo kurang ditolak, poin tetap 10' else format('FAIL A hasil=%s poin=%s', r, pts) end);

  -- B) saldo cukup (6 poin): poin 10 -> 4, payment paid + method loyalty_points, 1 ledger out
  r := public.pay_with_points(pay, 6);
  select points into pts from public.customer where id = b.customer_id;
  select count(*) into n from public.customer_points_history where ref = 'POINTS-' || pay::text and status = 'out' and points = 6;
  insert into res values (case when (r->>'ok')::boolean and pts = 4 and n = 1
      and (select status from public.payments where id = pay) = 'paid'
      and (select method from public.payments where id = pay) = 'loyalty_points'
    then 'PASS B bayar poin: 10 -> 4, payment paid, 1 ledger out' else format('FAIL B hasil=%s poin=%s ledger=%s', r, pts, n) end);

  -- C) panggilan kedua (retry): idempoten, poin tidak terpotong lagi
  r := public.pay_with_points(pay, 6);
  select points into pts from public.customer where id = b.customer_id;
  select count(*) into n from public.customer_points_history where ref = 'POINTS-' || pay::text;
  insert into res values (case when (r->>'already')::boolean and pts = 4 and n = 1
    then 'PASS C retry idempoten (poin tetap 4, 1 ledger)' else format('FAIL C hasil=%s poin=%s ledger=%s', r, pts, n) end);

  -- G) booking yang dibayar ONLINE (bukan poin) tidak dapat poin saat batal
  update public.payments set method = 'qris' where id = pay;
  update public.bookings set sessions = one_cancelled where id = b.id;
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  execute 'set local role authenticated';
  perform public.customer_refund_for_booking(b.id);
  execute 'reset role';
  select points into pts from public.customer where id = b.customer_id;
  insert into res values (case when pts = 4 then 'PASS G booking online batal: tidak ada poin (tetap 4)' else format('FAIL G poin=%s (seharusnya 4)', pts) end);
  update public.payments set method = 'loyalty_points' where id = pay;

  -- D) 1 dari 2 sesi batal: refund floor(6*1/2)=3 -> poin 7
  execute 'set local role authenticated';
  perform public.customer_refund_for_booking(b.id);
  execute 'reset role';
  select points into pts from public.customer where id = b.customer_id;
  insert into res values (case when pts = 7 then 'PASS D refund 1 dari 2 sesi = 3 poin (4 -> 7)' else format('FAIL D poin=%s (seharusnya 7)', pts) end);

  -- E) panggil lagi: tidak ada refund ganda
  execute 'set local role authenticated';
  perform public.customer_refund_for_booking(b.id);
  execute 'reset role';
  select points into pts from public.customer where id = b.customer_id;
  insert into res values (case when pts = 7 then 'PASS E refund tidak ganda (tetap 7)' else format('FAIL E poin=%s (seharusnya 7)', pts) end);

  -- F) kedua sesi batal: total refund = 6 poin (sisa 3) -> poin 10
  update public.bookings set sessions = all_cancelled where id = b.id;
  execute 'set local role authenticated';
  perform public.customer_refund_for_booking(b.id);
  execute 'reset role';
  select points into pts from public.customer where id = b.customer_id;
  insert into res values (case when pts = 10 then 'PASS F semua sesi batal: total refund = poin dipakai (10)' else format('FAIL F poin=%s (seharusnya 10)', pts) end);

  -- H) pihak ketiga tidak boleh memicu refund
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  execute 'set local role authenticated';
  begin
    perform public.customer_refund_for_booking(b.id);
    insert into res values ('FAIL H pihak ketiga lolos');
  exception when others then insert into res values ('PASS H pihak ketiga ditolak'); end;
  execute 'reset role';

  -- I) pay_with_points TIDAK boleh dipanggil client (hanya service_role)
  execute 'set local role authenticated';
  begin
    perform public.pay_with_points(pay, 1);
    insert into res values ('FAIL I client authenticated bisa memanggil pay_with_points');
  exception when others then insert into res values ('PASS I pay_with_points ditolak untuk authenticated'); end;
  execute 'reset role';
end $$;
select msg from res;
rollback;
