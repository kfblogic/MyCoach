-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql
-- dan profiles_account_status.sql).
--
-- Sprint 9 rombak panel admin: pengumuman massal dari panel.
--
-- ── Kenapa constraint-nya tidak ditulis ulang manual ─────────────────────────
--
-- `notifications_type_check` punya TIGA definisi yang saling bertentangan di
-- folder migrations ini, tanpa urutan apply yang bisa ditentukan dari repo:
--   notify_trainer_new_booking.sql        -> 12 tipe
--   notifications_allow_session_note_shared.sql -> 10 tipe
--   trainer_points_and_stale_sessions.sql -> 11 tipe
-- Masing-masing melakukan drop lalu add, jadi yang menang adalah yang terakhir
-- dijalankan — dan itu tidak diketahui.
--
-- Menebak salah arah bukan sekadar gagal insert: tipe yang tidak terdaftar
-- me-ROLLBACK seluruh transaksi induknya. Karena trigger notifikasi berjalan di
-- dalam transaksi booking, menghapus satu tipe yang ternyata masih dipakai akan
-- membuat pembuatan booking gagal diam-diam dengan pesan generik.
--
-- Jadi migrasi ini TIDAK menulis daftar tipe. Ia membaca definisi yang sedang
-- berlaku dari pg_constraint, mengambil setiap literal di dalamnya, lalu
-- menuliskannya kembali apa adanya ditambah 'admin_broadcast'. Aman dijalankan
-- tanpa tahu versi mana yang live, dan idempoten.

do $$
declare
  v_def    text;
  v_types  text[];
begin
  select pg_get_constraintdef(oid) into v_def
  from pg_constraint
  where conrelid = 'public.notifications'::regclass
    and conname  = 'notifications_type_check';

  if v_def is null then
    raise exception
      'notifications_type_check tidak ditemukan. Periksa nama constraint di pg_constraint sebelum menjalankan migrasi ini.';
  end if;

  -- Definisi CHECK untuk daftar teks selalu dirender dengan literal berkutip
  -- tunggal, baik dalam bentuk ANY (ARRAY[...]) maupun rangkaian OR.
  select array_agg(distinct m[1] order by m[1])
    into v_types
  from regexp_matches(v_def, '''([^'']+)''', 'g') as m;

  if v_types is null or array_length(v_types, 1) = 0 then
    raise exception 'Gagal membaca daftar tipe dari: %', v_def;
  end if;

  raise notice 'Tipe notifikasi yang sedang berlaku (%): %', array_length(v_types, 1), v_types;

  if 'admin_broadcast' = any(v_types) then
    raise notice 'admin_broadcast sudah ada, constraint tidak diubah.';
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

  raise notice 'admin_broadcast ditambahkan. Total tipe sekarang: %', array_length(v_types, 1);
end $$;

-- Daftar notifikasi di aplikasi selalu memfilter yang belum dibaca.
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, is_read)
  where is_read = false;

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

-- ── Catatan pengiriman ───────────────────────────────────────────────────────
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

create index if not exists admin_broadcasts_created_idx
  on public.admin_broadcasts (created_at desc);

alter table public.admin_broadcasts enable row level security;

drop policy if exists admin_read_broadcasts on public.admin_broadcasts;
create policy admin_read_broadcasts on public.admin_broadcasts
  for select to authenticated
  using ((select public.is_admin()));

-- Tidak ada policy INSERT: barisnya hanya ditulis RPC di bawah, yang security
-- definer. Admin tidak bisa mengarang catatan pengiriman yang tidak pernah ada.

-- ── RPC pengiriman ───────────────────────────────────────────────────────────
-- Harus RPC, bukan loop di browser: fan-out ke ribuan penerima lewat anon key
-- berarti ribuan round-trip, dan send_expo_push hanya boleh dipanggil
-- service_role.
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
  v_actor uuid := auth.uid();
  v_count integer := 0;
  r       record;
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

    -- Kegagalan push satu perangkat tidak boleh membatalkan seluruh pengiriman.
    begin
      perform public.send_expo_push(r.id, p_title, p_message, coalesce(p_data, '{}'::jsonb));
    exception when others then
      raise notice 'push gagal untuk %: %', r.id, sqlerrm;
    end;

    v_count := v_count + 1;
  end loop;

  insert into public.admin_broadcasts (actor_id, target_role, title, message, data, recipient_count)
  values (v_actor, p_role, p_title, p_message, coalesce(p_data, '{}'::jsonb), v_count);

  return v_count;
end $$;

revoke execute on function public.admin_broadcast_notification(text, text, text, jsonb) from public;
grant execute on function public.admin_broadcast_notification(text, text, text, jsonb) to authenticated;
