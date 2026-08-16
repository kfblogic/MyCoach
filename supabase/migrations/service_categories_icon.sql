-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Sprint 4 rombak panel admin: kategori pelatihan jadi benar-benar dinamis.
--
-- Masalahnya: `service_categories` tidak punya kolom ikon sama sekali. Ikon
-- kategori di aplikasi ditentukan lewat lookup nama di kode
-- (MyCoach/lib/icons/categoryIcon.tsx), dan situs publik memakai array
-- hardcode di Web-MyCoach/src/content/site.ts. Jadi kategori yang dibuat admin
-- selalu jatuh ke ikon fallback `more-sports`, dan sudah ada drift nyata:
-- DB menyimpan "Aerobics" sementara site.ts menulis "Aerobic".
--
-- Dua kolom, bukan satu:
--   icon_key -> nama berkas dari 113 SVG paket Coach yang SUDAH ter-bundle di
--               kedua klien. Tidak ada permintaan jaringan, dan aplikasi mobile
--               tetap benar saat offline.
--   icon_url -> berkas yang diunggah admin, untuk kategori di luar paket.
-- Resolusi di klien: icon_url -> icon_key -> 'more-sports'.
--
-- Setelah migrasi ini tidak ada lagi yang memetakan ikon lewat NAMA kategori,
-- jadi kelas bug seperti Aerobics/Aerobic mati permanen.

alter table public.service_categories
  add column if not exists icon_key text,
  add column if not exists icon_url text;

comment on column public.service_categories.icon_key is
  'Nama berkas SVG dari paket Coach yang ter-bundle di aplikasi & web, tanpa ekstensi. Contoh: yoga, self-defense.';
comment on column public.service_categories.icon_url is
  'Path di bucket category-icons untuk ikon unggahan admin. Menang atas icon_key bila keduanya terisi.';

-- Katalog paket memakai kolom icon_key yang sudah ada namanya di skema tapi
-- belum tentu ada di semua environment.
alter table public.packages
  add column if not exists icon_key text;

-- ── Backfill 22 kategori seed ────────────────────────────────────────────────
-- Dipetakan dari seed_service_categories_figma.sql, dicocokkan dengan 113 nama
-- berkas di assets_Figma/Icon_Asset_My_Coach_ID/Coach.
update public.service_categories c
set icon_key = v.icon_key
from (values
  ('Fitness',              'fitness'),
  ('Bodybuilding',         'bodybuilding'),
  ('Yoga',                 'yoga'),
  ('Pilates',              'pilates'),
  ('Aerobics',             'zumba'),
  ('Football',             'football'),
  ('Racquet',              'racquet'),
  ('Athletics',            'athletics'),
  ('Swimming',             'swimming'),
  ('Golf',                 'golf'),
  ('Combat',               'combat'),
  ('Self-Defense',         'self-defense'),
  ('Cycling',              'cycling'),
  ('Running',              'running'),
  ('Hiking',               'hiking'),
  ('Diving',               'diving'),
  ('Skiing',               'skiing'),
  ('Recovery Training',    'recovery-training'),
  ('Physio Exercise',      'physio-exercise'),
  ('Postural Correction',  'postural-correction'),
  ('Sports Psychology',    'sports-psychology'),
  ('Mental Coaching',      'mental-coaching')
) as v(name, icon_key)
where c.name = v.name
  and c.icon_key is null;

-- ── Bucket ikon unggahan ─────────────────────────────────────────────────────
-- Publik: ikon kategori tampil di halaman depan situs marketing dan di aplikasi
-- sebelum login, jadi signed URL hanya menambah round-trip tanpa melindungi apa
-- pun. Tidak ada data pribadi di sini.
insert into storage.buckets (id, name, public)
values ('category-icons', 'category-icons', true)
on conflict (id) do nothing;

drop policy if exists category_icons_public_read on storage.objects;
create policy category_icons_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'category-icons');

drop policy if exists category_icons_admin_write on storage.objects;
create policy category_icons_admin_write on storage.objects
  for all to authenticated
  using (bucket_id = 'category-icons' and (select public.is_admin()))
  with check (bucket_id = 'category-icons' and (select public.is_admin()));
