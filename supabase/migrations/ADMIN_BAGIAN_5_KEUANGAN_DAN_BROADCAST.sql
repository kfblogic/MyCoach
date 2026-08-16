-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 5 DARI 7: KEUANGAN DAN BROADCAST
-- =============================================================================
-- Isi: policy paket, index, dan broadcast notifikasi.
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
-- 12. KEUANGAN — policy paket dan index halaman
-- =============================================================================

create index if not exists payments_created_idx on public.payments (created_at desc);
create index if not exists payments_status_idx  on public.payments (status);
create index if not exists customer_package_session_customer_idx
  on public.customer_package_session (customer_id, is_active);
create index if not exists trainer_withdraw_requests_status_idx
  on public.trainer_withdraw_requests (status, created_at desc);
create index if not exists customer_points_history_customer_idx
  on public.customer_points_history (customer_id, created_at desc);
create index if not exists trainer_points_history_trainer_idx
  on public.trainer_points_history (trainer_id, created_at desc);

-- Biaya layanan top-up terpisah dari biaya layanan booking. Panel Biaya & Pajak
-- mengeditnya, jadi kolomnya harus ada.
alter table public.payment_settings
  add column if not exists topup_service_fee integer not null default 2000;

comment on column public.payment_settings.tax is
  'Tarif pajak sebagai pecahan, mis. 0.037 untuk 3,7%. Aplikasi menoleransi bentuk persen (>1) demi data lama, tapi nilai baru dari panel selalu pecahan.';


-- =============================================================================
-- 13. BROADCAST NOTIFIKASI
-- =============================================================================
-- notifications_type_check punya TIGA definisi yang saling bertentangan di
-- folder migrations (10, 11, dan 12 tipe) tanpa urutan apply yang bisa
-- ditentukan. Menebak salah arah bukan sekadar gagal insert: tipe yang tidak
-- terdaftar me-ROLLBACK seluruh transaksi induknya, dan karena trigger
-- notifikasi berjalan di dalam transaksi booking, itu membuat pembuatan booking
-- gagal diam-diam.
--
-- Jadi blok ini TIDAK menulis daftar tipe. Ia membaca definisi yang sedang
-- berlaku, mengambil setiap literal di dalamnya, lalu menuliskannya kembali apa
-- adanya ditambah 'admin_broadcast'.

do $$
declare
  v_def   text;
  v_types text[];
begin
  select pg_get_constraintdef(oid) into v_def
  from pg_constraint
  where conrelid = 'public.notifications'::regclass
    and conname  = 'notifications_type_check';

  if v_def is null then
    raise notice 'notifications_type_check tidak ditemukan — dilewati.';
    return;
  end if;

  select array_agg(distinct m[1] order by m[1]) into v_types
  from regexp_matches(v_def, '''([^'']+)''', 'g') as m;

  if v_types is null or array_length(v_types, 1) = 0 then
    raise exception 'Gagal membaca daftar tipe dari: %', v_def;
  end if;

  raise notice 'Tipe notifikasi berlaku (%): %', array_length(v_types, 1), v_types;

  if 'admin_broadcast' = any(v_types) then
    raise notice 'admin_broadcast sudah ada.';
    return;
  end if;

  -- Literal tanpa tipe membuat Postgres memilih text||text dan mencoba mem-parse
  -- array-nya sebagai teks: 'malformed array literal'. Cast-nya wajib.
  v_types := v_types || 'admin_broadcast'::text;

  execute 'alter table public.notifications drop constraint notifications_type_check';
  execute format(
    'alter table public.notifications add constraint notifications_type_check check (type = any(%L::text[]))',
    v_types
  );

  raise notice 'admin_broadcast ditambahkan. Total tipe: %', array_length(v_types, 1);
end $$;

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, is_read) where is_read = false;
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create table if not exists public.admin_broadcasts (
  id              uuid primary key default gen_random_uuid(),
  actor_id        uuid not null references auth.users(id),
  target_role     text not null,
  title           text not null,
  message         text not null,
  data            jsonb,
  recipient_count integer not null default 0,
  created_at      timestamptz not null default now()
);

create index if not exists admin_broadcasts_created_idx on public.admin_broadcasts (created_at desc);

alter table public.admin_broadcasts enable row level security;

drop policy if exists admin_read_broadcasts on public.admin_broadcasts;
create policy admin_read_broadcasts on public.admin_broadcasts
  for select to authenticated using ((select public.is_admin()));

-- Tidak ada policy INSERT: barisnya hanya ditulis RPC di bawah, yang security
-- definer. Admin tidak bisa mengarang catatan pengiriman yang tidak pernah ada.

create or replace function public.admin_broadcast_notification(
  p_role    text,
  p_title   text,
  p_message text,
  p_data    jsonb default '{}'::jsonb
)
returns integer
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
declare
  v_actor    uuid := auth.uid();
  v_count    integer := 0;
  v_has_push boolean := to_regprocedure('public.send_expo_push(uuid,text,text,jsonb)') is not null;
  r          record;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang boleh mengirim pengumuman'
      using errcode = 'insufficient_privilege';
  end if;

  if p_role not in ('customer', 'trainer', 'all') then
    raise exception 'target_role harus customer, trainer, atau all';
  end if;

  if coalesce(btrim(p_title), '') = '' or coalesce(btrim(p_message), '') = '' then
    raise exception 'Judul dan pesan wajib diisi';
  end if;

  -- Akun yang diblokir, ditangguhkan, atau dihapus tidak ikut menerima.
  for r in
    select p.id, p.role
    from public.profiles p
    where (p_role = 'all' or p.role = p_role)
      and p.role in ('customer', 'trainer')
      and coalesce(p.account_status, 'active') = 'active'
      and coalesce(p.is_admin, false) = false
  loop
    insert into public.notifications (user_id, role, type, title, message, data, is_read)
    values (r.id, r.role, 'admin_broadcast', p_title, p_message, coalesce(p_data, '{}'::jsonb), false);

    -- Kegagalan push satu perangkat tidak boleh membatalkan seluruh pengiriman,
    -- dan send_expo_push belum tentu ada di setiap environment.
    if v_has_push then
      begin
        perform public.send_expo_push(r.id, p_title, p_message, coalesce(p_data, '{}'::jsonb));
      exception when others then
        raise notice 'push gagal untuk %: %', r.id, sqlerrm;
      end;
    end if;

    v_count := v_count + 1;
  end loop;

  insert into public.admin_broadcasts (actor_id, target_role, title, message, data, recipient_count)
  values (v_actor, p_role, p_title, p_message, coalesce(p_data, '{}'::jsonb), v_count);

  return v_count;
end $$;

revoke execute on function public.admin_broadcast_notification(text, text, text, jsonb) from public;
grant execute on function public.admin_broadcast_notification(text, text, text, jsonb) to authenticated;
