-- Sudah di-apply ke project MyCoach lewat Supabase MCP (28 Jul 2026).
--
-- Dua masalah pada versi lama:
-- 1) v_amount := p_points * 100, padahal seluruh UI memperlakukan 1 poin = Rp1
--    (saldo 500000 ditampilkan sebagai "Rp 500.000"). Permintaan pencairan yang
--    diterima admin jadi tercatat Rp 50.000.000 untuk saldo Rp 500.000.
-- 2) Service fee Rp10.000 yang ditampilkan di layar Payment Details tidak pernah
--    ikut tercatat, jadi nominal yang dilihat trainer (Total) tidak sama dengan
--    yang masuk ke trainer_withdraw_requests.
create or replace function public.trainer_submit_withdraw(p_points bigint)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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

  insert into trainer_points_history(trainer_id, type, status, points, amount, note)
  values (v_trainer_id, 'withdraw_request', 'out', p_points, v_amount,
          'Permintaan pencairan ' || p_points || ' poin (biaya layanan ' || v_fee || ')');

  insert into trainer_withdraw_requests(
    trainer_id, bank_name, bank_account_name, bank_account_number, points, amount, status
  ) values (
    v_trainer_id, v_bank.bank_name, v_bank.account_holder, v_bank.account_number,
    p_points, v_amount, 'pending'
  );
end;
$function$;
