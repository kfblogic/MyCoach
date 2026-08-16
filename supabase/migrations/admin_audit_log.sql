-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Jejak setiap aksi admin. Panel admin punya wewenang blokir, hapus, setujui
-- KYC, dan menyesuaikan sisa sesi paket — tanpa log, tidak ada cara menjawab
-- "siapa yang mengubah ini, dari nilai berapa, kapan".

create table if not exists public.admin_audit_log (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid not null references auth.users(id),
  action       text not null,
  target_table text,
  target_id    uuid,
  before       jsonb,
  after        jsonb,
  note         text,
  created_at   timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx
  on public.admin_audit_log (created_at desc);

create index if not exists admin_audit_log_target_idx
  on public.admin_audit_log (target_table, target_id);

create index if not exists admin_audit_log_actor_idx
  on public.admin_audit_log (actor_id, created_at desc);

alter table public.admin_audit_log enable row level security;

drop policy if exists admin_read_audit on public.admin_audit_log;
create policy admin_read_audit on public.admin_audit_log
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists admin_insert_audit on public.admin_audit_log;
create policy admin_insert_audit on public.admin_audit_log
  for insert to authenticated
  with check ((select public.is_admin()) and actor_id = (select auth.uid()));

-- Tidak ada policy UPDATE maupun DELETE, dan itu disengaja: tabel ini
-- append-only karena omission, bukan karena konvensi UI. Admin tidak bisa
-- merapikan jejaknya sendiri.

create or replace function public.log_admin_action(
  p_action       text,
  p_target_table text default null,
  p_target_id    uuid default null,
  p_before       jsonb default null,
  p_after        jsonb default null,
  p_note         text default null
)
returns uuid
language plpgsql
security invoker
set search_path = 'public', 'extensions'
as $$
declare
  v_id uuid;
begin
  -- security invoker: penulisan tetap tunduk pada admin_insert_audit, sehingga
  -- non-admin tidak bisa mengarang baris log lewat RPC ini.
  insert into public.admin_audit_log (actor_id, action, target_table, target_id, before, after, note)
  values (auth.uid(), p_action, p_target_table, p_target_id, p_before, p_after, p_note)
  returning id into v_id;

  return v_id;
end $$;

grant execute on function public.log_admin_action(text, text, uuid, jsonb, jsonb, text) to authenticated;
