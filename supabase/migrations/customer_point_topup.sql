-- supabase/migrations/customer_point_topup.sql
-- Top Up Points customer (Figma_Customer/Home/Top Up Points|Details|Succesful.png).
--
-- Tidak ada tabel pembelian baru: `payments` sudah menyimpan uangnya dan
-- `customer_points_history` sudah jadi buku besar poin. Yang ditambahkan hanya
-- kolom pengait + kunci idempotensi + RPC kredit yang hanya boleh dipanggil
-- service_role (dari edge function webhook).

-- 1) payments: kaitkan baris top-up ke customer (booking/paket tetap pakai
--    booking_id / package_session_id seperti sebelumnya).
alter table public.payments
  add column if not exists customer_id uuid references public.customer(id) on delete set null;

create index if not exists payments_customer_id_idx on public.payments (customer_id);
create index if not exists payments_order_id_idx on public.payments (order_id);

-- 2) customer_points_history: `ref` = kunci idempotensi (order_id top-up).
--    Nullable supaya semua baris & penulis lama tidak terpengaruh.
alter table public.customer_points_history
  add column if not exists ref text;

create unique index if not exists customer_points_history_ref_key
  on public.customer_points_history (ref) where ref is not null;

-- 3) Biaya layanan top-up terpisah dari biaya layanan booking (22.000).
alter table public.payment_settings
  add column if not exists topup_service_fee integer not null default 2000;

-- 4) RPC kredit poin — idempoten. Ledger di-insert DULU dengan (predikat `where ref is not null` WAJIB: indeks unik-nya parsial)
--    `on conflict (ref) do nothing`; kalau webhook dikirim ulang, fungsi berhenti
--    sebelum `customer.points` bertambah untuk kedua kalinya.
create or replace function public.customer_credit_topup(p_order_id text)
returns jsonb
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
declare
  v_payment   record;
  v_points    integer;
  v_hist_id   uuid;
begin
  if p_order_id is null or btrim(p_order_id) = '' then
    return jsonb_build_object('ok', false, 'reason', 'missing_order_id');
  end if;

  select id, customer_id, subtotal_amount, total_amount, status
    into v_payment
    from public.payments
   where order_id = p_order_id
   limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_payment.customer_id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_topup');
  end if;

  if coalesce(v_payment.status, '') <> 'paid' then
    return jsonb_build_object('ok', false, 'reason', 'not_paid');
  end if;

  -- 1 poin = Rp 1.000 (lihat lib/customer/points.ts). Edge function menjamin
  -- subtotal selalu kelipatan 1000, jadi pembagian bulat aman.
  v_points := floor(coalesce(v_payment.subtotal_amount, 0) / 1000)::integer;

  if v_points <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'zero_points');
  end if;

  insert into public.customer_points_history (customer_id, points, status, note, ref)
  values (v_payment.customer_id, v_points, 'in', 'Top up ' || v_points || ' poin', p_order_id)
  on conflict (ref) where ref is not null do nothing
  returning id into v_hist_id;

  if v_hist_id is null then
    return jsonb_build_object('ok', true, 'already', true, 'points', v_points);
  end if;

  update public.customer
     set points = coalesce(points, 0) + v_points
   where id = v_payment.customer_id;

  return jsonb_build_object('ok', true, 'already', false, 'points', v_points);
end;
$$;

-- Hanya webhook (service_role) yang boleh mengkredit poin. `PUBLIC` wajib ikut
-- di-revoke — revoke anon/authenticated saja tidak cukup (lihat
-- lock_down_security_definer_rpcs.sql).
revoke execute on function public.customer_credit_topup(text) from public;
revoke execute on function public.customer_credit_topup(text) from anon;
revoke execute on function public.customer_credit_topup(text) from authenticated;
grant execute on function public.customer_credit_topup(text) to service_role;

-- 5) RLS payments: customer hanya boleh melihat pembayarannya sendiri
--    (top-up miliknya, booking yang dia/trainer-nya terlibat, paket miliknya).
--    Tidak ada policy INSERT/UPDATE — hanya edge function service_role yang menulis.
alter table public.payments enable row level security;

drop policy if exists payments_select_own on public.payments;
create policy payments_select_own on public.payments
  for select to authenticated
  using (
    customer_id = (select auth.uid())
    or exists (
      select 1 from public.bookings b
       where b.id = payments.booking_id
         and (select auth.uid()) in (b.customer_id, b.trainer_id)
    )
    or exists (
      select 1 from public.customer_package_session c
       where c.id = payments.package_session_id
         and c.customer_id = (select auth.uid())
    )
  );
