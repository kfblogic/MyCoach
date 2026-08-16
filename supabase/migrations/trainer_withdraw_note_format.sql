-- =============================================================================
-- FORMAT ANGKA DI CATATAN RIWAYAT PENCAIRAN
-- =============================================================================
-- Riwayat Balance trainer menampilkan "Permintaan pencairan 50000 poin (biaya
-- layanan 10000)" — angka mentah tanpa pemisah ribuan, tepat di sebelah nominal
-- yang SUDAH diformat ("- 50.000 points"). Dua gaya angka dalam satu baris.
--
-- Teksnya dirakit di dalam RPC, bukan di aplikasi, jadi perbaikannya harus di sini.
--
-- PENTING — badan fungsi di bawah disalin dari definisi yang BENAR-BENAR HIDUP
-- di database (`pg_get_functiondef`), bukan dari trainer_submit_withdraw_fix_amount.sql
-- di folder ini. Berkas itu ternyata tidak pernah diterapkan dan sudah menyimpang:
-- tanda tangannya `integer` (yang hidup `bigint`, jadi menerapkannya akan
-- membuat OVERLOAD dan panggilan RPC-nya jadi ambigu) dan ia membaca
-- `payment_settings.withdraw_fee` — kolom yang tidak ada di database ini.
--
-- Satu-satunya perubahan di sini: format angka pada `note`. Aman diulang.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.trainer_submit_withdraw(p_points bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_trainer_id uuid := auth.uid();
  v_trainer    trainer;
  v_bank       trainer_bank_accounts;
  v_fee        bigint := 10000;  -- samakan dengan SERVICE_FEE di app/trainer/withdraw/index.tsx
  v_amount     bigint;
begin
  if v_trainer_id is null then
    raise exception 'Unauthorized';
  end if;

  if p_points is null or p_points <= 0 then
    raise exception 'Invalid points';
  end if;

  select * into v_trainer from trainer where id = v_trainer_id for update;
  if not found then
    raise exception 'Trainer not found';
  end if;

  if v_trainer.total_points < p_points then
    raise exception 'Insufficient points';
  end if;

  select * into v_bank from trainer_bank_accounts where trainer_id = v_trainer_id;
  if not found then
    raise exception 'Bank account not configured';
  end if;

  if p_points <= v_fee then
    raise exception 'Minimum withdraw is % points', v_fee + 1;
  end if;

  -- nominal rupiah yang ditransfer admin = poin dikurangi biaya layanan
  v_amount := p_points - v_fee;

  update trainer
  set total_points = total_points - p_points
  where id = v_trainer_id;

  -- `to_char` dengan pemisah ',' selalu menghasilkan koma terlepas dari
  -- lc_numeric server; koma itu lalu ditukar jadi titik. Memakai 'G' (pemisah
  -- grup lokal) akan bergantung locale server dan bisa berbeda antar environment.
  insert into trainer_points_history(trainer_id, type, status, points, amount, note)
  values (
    v_trainer_id, 'withdraw_request', 'out', p_points, v_amount,
    'Permintaan pencairan '
      || replace(to_char(p_points, 'FM999,999,999'), ',', '.')
      || ' poin (biaya layanan Rp'
      || replace(to_char(v_fee, 'FM999,999,999'), ',', '.')
      || ')'
  );

  insert into trainer_withdraw_requests(
    trainer_id, bank_name, bank_account_name, bank_account_number, points, amount, status
  ) values (
    v_trainer_id, v_bank.bank_name, v_bank.account_holder, v_bank.account_number,
    p_points, v_amount, 'pending'
  );
end;
$function$;

-- Baris riwayat yang terlanjur tersimpan dengan angka mentah ikut dirapikan.
-- Polanya dicocokkan persis dengan yang dihasilkan fungsi versi lama, jadi
-- catatan lain tidak tersentuh.
update public.trainer_points_history
set note = 'Permintaan pencairan '
  || replace(to_char(points, 'FM999,999,999'), ',', '.')
  || ' poin (biaya layanan Rp'
  || replace(to_char(points - amount, 'FM999,999,999'), ',', '.')
  || ')'
where type = 'withdraw_request'
  and note ~ '^Permintaan pencairan [0-9]+ poin \(biaya layanan [0-9]+\)$';

do $mig$
declare
  v_sisa integer;
begin
  select count(*) into v_sisa
  from public.trainer_points_history
  where note ~ '^Permintaan pencairan [0-9]+ poin \(biaya layanan [0-9]+\)$';

  raise notice 'Catatan berangka mentah yang tersisa: %', v_sisa;
end $mig$;
