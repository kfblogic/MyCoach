-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 6 DARI 7: KONTEN DAN DASHBOARD
-- =============================================================================
-- Isi: dokumen legal, FAQ, kolom sosial, RPC statistik.
--
-- Jalankan berkas ini SENDIRI di Supabase SQL Editor, lalu lanjut ke bagian
-- berikutnya. Satu run = satu transaksi, jadi memecahnya begini membuat satu
-- pernyataan yang ditolak hanya membatalkan bagian ini — bukan seluruh migrasi.
--
-- Urutannya penting: bagian 1 mendefinisikan is_admin() yang dipakai policy di
-- semua bagian sesudahnya. Selain itu tiap bagian berdiri sendiri.
--
-- Aman diulang. Baca panel Results/Logs setelah Run: bagian yang dilewati
-- menulis baris berawalan "LEWAT:".
-- =============================================================================

-- =============================================================================
-- 14. DOKUMEN LEGAL DAN FAQ
-- =============================================================================
-- Halaman Syarat & Ketentuan dan Kebijakan Privasi di panel menyimpan isinya ke
-- localStorage browser: hilang saat cache dibersihkan, tidak terlihat dari
-- perangkat lain, dan tidak pernah sampai ke aplikasi maupun situs publik.

create table if not exists public.legal_documents (
  slug         text primary key,
  title        text not null,
  body_html    text not null default '',
  version      integer not null default 1,
  published_at timestamptz,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users(id)
);

insert into public.legal_documents (slug, title, body_html)
values ('terms', 'Syarat & Ketentuan', ''), ('privacy', 'Kebijakan Privasi', '')
on conflict (slug) do nothing;

alter table public.legal_documents enable row level security;

-- Draf tidak boleh bocor sebelum diterbitkan.
drop policy if exists legal_public_read on public.legal_documents;
create policy legal_public_read on public.legal_documents
  for select to anon, authenticated using (published_at is not null);

drop policy if exists legal_admin_all on public.legal_documents;
create policy legal_admin_all on public.legal_documents
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.touch_legal_document()
returns trigger language plpgsql set search_path = 'public' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tg_touch_legal_document on public.legal_documents;
create trigger tg_touch_legal_document
  before update on public.legal_documents
  for each row execute function public.touch_legal_document();

alter table public.faqs
  add column if not exists category   text,
  add column if not exists sort_order integer not null default 0,
  add column if not exists is_active  boolean not null default true;

create index if not exists faqs_sort_idx on public.faqs (is_active, sort_order, category);

drop policy if exists faqs_admin_write on public.faqs;
create policy faqs_admin_write on public.faqs
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Log error ditulis aplikasi lewat errorLogger dan tumbuh tanpa batas.
drop policy if exists error_log_admin_delete on public.error_log;
create policy error_log_admin_delete on public.error_log
  for delete to authenticated using ((select public.is_admin()));


-- =============================================================================
-- 15. KOLOM SOSIAL SITUS PUBLIK
-- =============================================================================
-- Footer situs publik membaca social_tiktok, social_youtube, dan
-- social_whatsapp sementara panel lama menulis social_facebook dan
-- social_twitter. Akibatnya tiga ikon di footer selalu menunjuk pagar karena
-- kolomnya tidak pernah diisi, dan dua kolom yang bisa diisi admin tidak punya
-- ikon sehingga tidak pernah tampil. Hanya Instagram yang benar-benar
-- tersambung. Kolom lama tidak di-drop supaya isian lama tidak hilang.

alter table public.site_profile
  add column if not exists social_tiktok   text,
  add column if not exists social_youtube  text,
  add column if not exists social_whatsapp text;

update public.site_profile set social_instagram = null where social_instagram = '#';


-- =============================================================================
-- 16. STATISTIK DASHBOARD
-- =============================================================================
-- Satu RPC, bukan belasan panggilan count dari browser: satu round-trip, dan
-- seluruh angkanya dihitung pada snapshot yang sama sehingga tidak bisa saling
-- bertentangan.

create or replace function public.admin_dashboard_stats(p_days integer default 30)
returns jsonb
language plpgsql
security definer
stable
set search_path = 'public', 'extensions'
as $$
declare
  v_since  timestamptz := now() - make_interval(days => greatest(p_days, 1));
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
        'customers',     count(*) filter (where role = 'customer'),
        'trainers',      count(*) filter (where role = 'trainer'),
        'blocked',       count(*) filter (where account_status = 'blocked'),
        'suspended',     count(*) filter (where account_status = 'suspended'),
        'deleted',       count(*) filter (where account_status = 'deleted'),
        'new_in_period', count(*) filter (where created_at >= v_since),
        'online_now',    (
          select count(*) from public.user_status
          where is_online = true and last_seen_at >= now() - interval '10 minutes'
        )
      )
      from public.profiles
      where coalesce(is_admin, false) = false
    ),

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
      'contact_messages', (select count(*) from public.contact_messages)
    ),

    'bookings', (
      select jsonb_build_object(
        'total',     count(*),
        'in_period', count(*) filter (where created_at >= v_since),
        -- Status disimpan per sesi di dalam jsonb, jadi dihitung dari elemennya.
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
          'name', c.name, 'icon_key', c.icon_key, 'bookings', count(b.id)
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
