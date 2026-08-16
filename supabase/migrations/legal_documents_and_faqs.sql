-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Sprint 9 rombak panel admin: konten yang selama ini hanya hidup di localStorage.
--
-- Halaman Syarat & Ketentuan dan Kebijakan Privasi di panel admin menyimpan
-- isinya ke localStorage browser (`mycoach_terms_v2`, `mycoach_privacys_v2`).
-- Artinya: hilang begitu cache dibersihkan, tidak terlihat dari perangkat lain,
-- dan tidak pernah sampai ke aplikasi maupun situs publik sama sekali.

create table if not exists public.legal_documents (
  slug         text primary key,
  title        text not null,
  body_html    text not null default '',
  version      integer not null default 1,
  published_at timestamptz,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users(id)
);

comment on table public.legal_documents is
  'Dokumen legal (terms, privacy) yang dibaca aplikasi dan situs publik. published_at null = draf, belum terbaca publik.';

insert into public.legal_documents (slug, title, body_html)
values
  ('terms',   'Syarat & Ketentuan', ''),
  ('privacy', 'Kebijakan Privasi',  '')
on conflict (slug) do nothing;

alter table public.legal_documents enable row level security;

-- Draf tidak boleh bocor sebelum diterbitkan.
drop policy if exists legal_public_read on public.legal_documents;
create policy legal_public_read on public.legal_documents
  for select to anon, authenticated
  using (published_at is not null);

drop policy if exists legal_admin_all on public.legal_documents;
create policy legal_admin_all on public.legal_documents
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.touch_legal_document()
returns trigger
language plpgsql
set search_path = 'public'
as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tg_touch_legal_document on public.legal_documents;
create trigger tg_touch_legal_document
  before update on public.legal_documents
  for each row execute function public.touch_legal_document();

-- ── FAQ ──────────────────────────────────────────────────────────────────────
-- Tabel `faqs` sudah ada dan sudah punya policy baca publik
-- (rls_hardening_customer_data.sql), tapi tidak punya policy tulis sama sekali,
-- dan panel admin menyimpan FAQ-nya di localStorage alih-alih ke tabel ini.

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

-- ── Log error ────────────────────────────────────────────────────────────────
-- Ditulis lib/errorLogger.ts dari aplikasi. Panel perlu bisa membersihkannya
-- supaya tabel ini tidak tumbuh tanpa batas.
drop policy if exists error_log_admin_delete on public.error_log;
create policy error_log_admin_delete on public.error_log
  for delete to authenticated
  using ((select public.is_admin()));
