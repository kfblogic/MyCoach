-- Forgot PIN flow: reset trainer PIN after re-verifying identity via email OTP
-- (bypasses old-pin check, unlike trainer_set_pin which requires it when a PIN already exists).
create or replace function public.trainer_reset_pin(p_new_pin text)
returns boolean
language plpgsql
security definer
as $function$
declare
  v_trainer_id uuid := auth.uid();
begin
  if v_trainer_id is null then
    raise exception 'Unauthorized';
  end if;

  insert into trainer_security(trainer_id, pin_hash)
  values (v_trainer_id, crypt(p_new_pin, gen_salt('bf'::text)))
  on conflict (trainer_id) do update
    set pin_hash = excluded.pin_hash;

  return true;
end;
$function$;

grant execute on function public.trainer_reset_pin(text) to authenticated;
