-- Customer 4-digit PIN — authorizes payments (paying a booking with points)
-- and top-ups. Mirrors trainer_security / trainer_*_pin, with one addition:
-- an attempt lockout, because unlike the trainer PIN this one is reachable
-- from the checkout flow.

create table if not exists public.customer_security (
  customer_id     uuid primary key references public.customer(id) on delete cascade,
  pin_hash        text not null,
  failed_attempts int not null default 0,
  locked_until    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.customer_security enable row level security;
-- Deliberately no policies: this table is only ever touched through the
-- security-definer functions below. A client must never read pin_hash.

-- Does the current customer already have a PIN? (drives Create vs Change copy)
create or replace function public.customer_has_pin()
returns boolean
language sql
security definer
set search_path to 'public'
as $function$
  select exists (select 1 from public.customer_security where customer_id = auth.uid());
$function$;

-- Set or change the PIN. The old PIN is required only when one already exists.
create or replace function public.customer_set_pin(p_old_pin text, p_new_pin text)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_id  uuid := auth.uid();
  v_row public.customer_security%rowtype;
begin
  if v_id is null then
    raise exception 'Unauthorized';
  end if;

  if p_new_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be exactly 4 digits';
  end if;

  select * into v_row from public.customer_security where customer_id = v_id;

  if found then
    if p_old_pin is null or v_row.pin_hash <> crypt(p_old_pin, v_row.pin_hash) then
      raise exception 'Invalid current PIN';
    end if;
  end if;

  insert into public.customer_security(customer_id, pin_hash)
  values (v_id, crypt(p_new_pin, gen_salt('bf'::text)))
  on conflict (customer_id) do update
    set pin_hash        = excluded.pin_hash,
        failed_attempts = 0,
        locked_until    = null,
        updated_at      = now();

  return true;
end;
$function$;

-- Verify the PIN. Locks for 15 minutes after 5 consecutive failures.
create or replace function public.customer_verify_pin(p_pin text)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_id  uuid := auth.uid();
  v_row public.customer_security%rowtype;
begin
  if v_id is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_row from public.customer_security where customer_id = v_id for update;

  if not found then
    raise exception 'PIN not set';
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    raise exception 'PIN locked';
  end if;

  if v_row.pin_hash = crypt(p_pin, v_row.pin_hash) then
    update public.customer_security
       set failed_attempts = 0, locked_until = null, updated_at = now()
     where customer_id = v_id;
    return true;
  end if;

  update public.customer_security
     set failed_attempts = v_row.failed_attempts + 1,
         locked_until    = case when v_row.failed_attempts + 1 >= 5
                                then now() + interval '15 minutes' end,
         updated_at      = now()
   where customer_id = v_id;

  return false;
end;
$function$;

-- Forgot PIN: reset after re-verifying identity via email OTP (bypasses the
-- old-pin check, same shape as trainer_reset_pin).
create or replace function public.customer_reset_pin(p_new_pin text)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_id uuid := auth.uid();
begin
  if v_id is null then
    raise exception 'Unauthorized';
  end if;

  if p_new_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be exactly 4 digits';
  end if;

  insert into public.customer_security(customer_id, pin_hash)
  values (v_id, crypt(p_new_pin, gen_salt('bf'::text)))
  on conflict (customer_id) do update
    set pin_hash        = excluded.pin_hash,
        failed_attempts = 0,
        locked_until    = null,
        updated_at      = now();

  return true;
end;
$function$;

grant execute on function public.customer_has_pin()                to authenticated;
grant execute on function public.customer_set_pin(text, text)      to authenticated;
grant execute on function public.customer_verify_pin(text)         to authenticated;
grant execute on function public.customer_reset_pin(text)          to authenticated;
