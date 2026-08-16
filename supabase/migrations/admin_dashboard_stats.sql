-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql,
-- profiles_account_status.sql, dan booking_complaints_admin_resolution.sql).
--
-- Sprint 10 rombak panel admin: dashboard yang benar-benar membaca database.
--
-- Halaman dashboard lama seluruhnya data karangan — grafik batang, pie, angka
-- pendapatan, dan tabel trainer semuanya konstanta di dalam komponen. Tidak ada
-- satu pun query.
--
-- Satu RPC, bukan belasan panggilan `head:true, count:'exact'` dari browser:
-- ini satu round-trip, dan angkanya dihitung pada snapshot yang sama sehingga
-- tidak saling bertentangan.

create or replace function public.admin_dashboard_stats(p_days integer default 30)
returns jsonb
language plpgsql
security definer
stable
set search_path = 'public', 'extensions'
as $$
declare
  v_since timestamptz := now() - make_interval(days => greatest(p_days, 1));
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh membaca statistik dashboard'
      using errcode = 'insufficient_privilege';
  end if;

  select jsonb_build_object(
    'period_days', greatest(p_days, 1),
    'generated_at', now(),

    'users', (
      select jsonb_build_object(
        'customers',        count(*) filter (where role = 'customer'),
        'trainers',         count(*) filter (where role = 'trainer'),
        'blocked',          count(*) filter (where account_status = 'blocked'),
        'suspended',        count(*) filter (where account_status = 'suspended'),
        'deleted',          count(*) filter (where account_status = 'deleted'),
        'new_in_period',    count(*) filter (where created_at >= v_since),
        'online_now',       (
          select count(*) from public.user_status
          where is_online = true and last_seen_at >= now() - interval '10 minutes'
        )
      )
      from public.profiles
      where coalesce(is_admin, false) = false
    ),

    -- Antrean yang benar-benar menunggu tindakan admin. Inilah yang seharusnya
    -- dilihat pertama saat membuka panel, bukan grafik.
    'queues', jsonb_build_object(
      'verifications_pending', (
        select count(*) from public.verifications v
        join public.profiles p on p.id = v.user_id
        where v.status = 'pending' and p.role = 'trainer'
      ),
      'specializations_pending', (
        select count(*) from public.trainer_specializations
        where status in ('pending', 'pending_delete')
      ),
      'complaints_open', (
        select count(*) from public.booking_complaints
        where status in ('open', 'investigating')
      ),
      'withdrawals_pending', (
        select count(*) from public.trainer_withdraw_requests where status = 'pending'
      ),
      'contact_messages', (
        select count(*) from public.contact_messages
      )
    ),

    'bookings', (
      select jsonb_build_object(
        'total',          count(*),
        'in_period',      count(*) filter (where created_at >= v_since),
        -- Status disimpan per sesi di dalam jsonb, jadi dihitung dari elemennya,
        -- bukan dari kolom di baris booking.
        'sessions_by_status', (
          select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb)
          from (
            select elem->>'status' as status, count(*) as n
            from public.bookings b, jsonb_array_elements(coalesce(b.sessions, '[]'::jsonb)) elem
            where elem->>'status' is not null
            group by 1
          ) s
        )
      )
      from public.bookings
    ),

    'revenue', (
      select jsonb_build_object(
        'paid_total_in_period', coalesce(sum(total_amount) filter (where status = 'paid'), 0),
        'paid_count',           count(*) filter (where status = 'paid'),
        'pending_count',        count(*) filter (where status = 'pending_payment'),
        'cancelled_count',      count(*) filter (where status = 'cancelled'),
        'by_day', (
          select coalesce(jsonb_agg(d order by d->>'day'), '[]'::jsonb)
          from (
            select jsonb_build_object(
              'day',   to_char(date_trunc('day', created_at), 'YYYY-MM-DD'),
              'total', sum(total_amount),
              'count', count(*)
            ) as d
            from public.payments
            where status = 'paid' and created_at >= v_since
            group by date_trunc('day', created_at)
          ) x
        )
      )
      from public.payments
      where created_at >= v_since
    ),

    'ratings', (
      select jsonb_build_object(
        'avg',   round(coalesce(avg(trainer_rating), 0)::numeric, 2),
        'count', count(*)
      )
      from public.training_feedbacks
      where hidden_at is null
    ),

    'categories', (
      select coalesce(jsonb_agg(x order by x->>'bookings' desc), '[]'::jsonb)
      from (
        select jsonb_build_object(
          'name',     c.name,
          'icon_key', c.icon_key,
          'bookings', count(b.id)
        ) as x
        from public.service_categories c
        left join public.bookings b
          on b.service_category_id = c.id and b.created_at >= v_since
        group by c.id, c.name, c.icon_key
        having count(b.id) > 0
        order by count(b.id) desc
        limit 8
      ) y
    )
  )
  into v_result;

  return v_result;
end $$;

revoke execute on function public.admin_dashboard_stats(integer) from public;
grant execute on function public.admin_dashboard_stats(integer) to authenticated;
