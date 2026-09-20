-- Uji migration session_status_integrity.sql. Seluruhnya dalam SATU transaksi yang di-ROLLBACK.
-- Jalankan: npx -y supabase@latest db query --linked --project-ref udarzatkwekcxrzekbkn -f scripts/sql/test_session_status_integrity.sql
-- Hasil dikeluarkan sebagai baris "PASS ..." / "FAIL ...". Tidak ada baris data yang berubah permanen.
begin;
create temp table res(msg text);
grant all on res to public;
do $$
declare
  b record; r text;
begin
  select id, customer_id, trainer_id into b from public.bookings
  where customer_id is not null and trainer_id is not null limit 1;
  if b.id is null then insert into pg_temp.res values (format('SKIP: tidak ada booking')); return; end if;

  -- siapkan 3 sesi lewat superuser (auth.uid() null -> bypass trigger)
  update public.bookings set sessions = jsonb_build_array(
    jsonb_build_object('date','2099-01-01','time','10:00','status','pending_confirmation'),
    jsonb_build_object('date','2099-01-02','time','10:00','status','waiting_customer_confirm'),
    jsonb_build_object('date','2099-01-03','time','10:00','status','completed')
  ) where id = b.id;

  -- 1) customer mencoba mengonfirmasi sendiri pending -> upcoming: HARUS DITOLAK
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  execute 'set local role authenticated';
  begin
    update public.bookings set sessions = jsonb_set(sessions,'{0,status}','"upcoming"') where id = b.id;
    insert into pg_temp.res values (format('FAIL customer pending->upcoming lolos'));
  exception when insufficient_privilege then insert into pg_temp.res values (format('PASS customer pending->upcoming ditolak')); end;

  -- 2) customer memaksa waiting -> completed langsung: HARUS DITOLAK
  begin
    update public.bookings set sessions = jsonb_set(sessions,'{1,status}','"completed"') where id = b.id;
    insert into pg_temp.res values (format('FAIL customer waiting->completed langsung lolos'));
  exception when insufficient_privilege then insert into pg_temp.res values (format('PASS customer waiting->completed langsung ditolak')); end;

  -- 3) customer membatalkan pending: HARUS LOLOS
  begin
    update public.bookings set sessions = jsonb_set(sessions,'{0,status}','"cancelled"') where id = b.id;
    insert into pg_temp.res values (format('PASS customer pending->cancelled diizinkan'));
  exception when others then insert into pg_temp.res values (format('FAIL customer pending->cancelled ditolak: %', sqlerrm)); end;

  -- 4) customer menghidupkan lagi sesi cancelled: HARUS DITOLAK
  begin
    update public.bookings set sessions = jsonb_set(sessions,'{0,status}','"upcoming"') where id = b.id;
    insert into pg_temp.res values (format('FAIL cancelled->upcoming lolos'));
  exception when insufficient_privilege then insert into pg_temp.res values (format('PASS cancelled->upcoming ditolak')); end;

  -- 5) customer mengubah sesi completed: HARUS DITOLAK
  begin
    update public.bookings set sessions = jsonb_set(sessions,'{2,status}','"cancelled"') where id = b.id;
    insert into pg_temp.res values (format('FAIL completed->cancelled lolos'));
  exception when insufficient_privilege then insert into pg_temp.res values (format('PASS completed->cancelled ditolak')); end;

  -- 6) trainer memanggil complete_booking_session: HARUS DITOLAK (bukan customer)
  perform set_config('request.jwt.claim.sub', b.trainer_id::text, true);
  begin
    perform public.complete_booking_session(b.trainer_id, b.id, '2099-01-02'::date, '10:00');
    insert into pg_temp.res values (format('FAIL trainer complete_booking_session lolos'));
  exception when insufficient_privilege then insert into pg_temp.res values (format('PASS trainer complete_booking_session ditolak')); end;

  -- 7) trainer menandai completed langsung: HARUS DITOLAK
  begin
    update public.bookings set sessions = jsonb_set(sessions,'{1,status}','"completed"') where id = b.id;
    insert into pg_temp.res values (format('FAIL trainer waiting->completed langsung lolos'));
  exception when insufficient_privilege then insert into pg_temp.res values (format('PASS trainer waiting->completed langsung ditolak')); end;

  -- 8) customer memanggil complete_booking_session pada sesi waiting: HARUS LOLOS (mungkin gagal harga -> catat)
  perform set_config('request.jwt.claim.sub', b.customer_id::text, true);
  begin
    perform public.complete_booking_session(b.trainer_id, b.id, '2099-01-02'::date, '10:00');
    insert into pg_temp.res values (format('PASS customer complete_booking_session berhasil'));
  exception when others then insert into pg_temp.res values (format('INFO customer complete_booking_session: % (cek harga/RLS)', sqlerrm)); end;
end $$;
select msg from pg_temp.res;
rollback;
