-- =============================================================================
-- PEMISAH AUDIENS FAQ
-- =============================================================================
-- Tabel `faqs` sekarang dipakai satu pihak saja: layar Help & Support di
-- aplikasi. Kategorinya pun milik konteks itu — Account, Training, Technical,
-- Support, Subscription, Legal & Privacy.
--
-- Situs publik punya FAQ yang sama sekali berbeda audiensnya ("What is My Coach
-- ID?", "How do I find the right coach?"), dan sampai sekarang masih konstanta
-- di content/site.ts. Menumpangkannya lewat kolom `category` yang sama akan
-- membuat Help & Support di aplikasi tiba-tiba menampilkan pertanyaan pemasaran,
-- atau sebaliknya — dua permukaan yang tidak pernah saling meminta.
--
-- Satu kolom `audience` memisahkannya tanpa menduplikasi tabel. Baris yang ada
-- semuanya milik aplikasi, jadi default-nya 'app' dan pembacaan aplikasi hari
-- ini tidak berubah sedikit pun.
--
-- Aman diulang.
-- =============================================================================

alter table public.faqs
  add column if not exists audience text not null default 'app';

do $mig$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'faqs_audience_check'
  ) then
    alter table public.faqs
      add constraint faqs_audience_check
      check (audience in ('app', 'home', 'members', 'trainers'));
  end if;
end $mig$;

comment on column public.faqs.audience is
  'Siapa yang membacanya: app = Help & Support di aplikasi; home/members/trainers = halaman situs publik.';

create index if not exists faqs_audience_idx
  on public.faqs (audience, sort_order) where is_active;

do $mig$
declare
  v_app integer;
begin
  select count(*) into v_app from public.faqs where audience = 'app';
  raise notice 'faqs milik aplikasi: %', v_app;
end $mig$;
