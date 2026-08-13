-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 3 DARI 7: IKON KATEGORI
-- =============================================================================
-- Isi: icon_key/icon_url + bucket category-icons.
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
-- 7. IKON KATEGORI
-- =============================================================================
-- Dua kolom, bukan satu.
--   icon_key -> nama berkas dari paket Coach yang SUDAH ter-bundle di aplikasi
--               dan di web. Tidak ada permintaan jaringan, tetap benar offline.
--   icon_url -> berkas unggahan admin, untuk kategori di luar paket.
-- Resolusi di klien: icon_url -> icon_key -> peta nama -> more-sports.
--
-- Backfill di bawah memakai pemetaan yang SAMA PERSIS dengan
-- MyCoach/lib/icons/categoryIcon.tsx, jadi setelah dijalankan ikon di panel,
-- aplikasi customer, dan aplikasi trainer bersumber dari satu tempat.

alter table public.service_categories
  add column if not exists icon_key text,
  add column if not exists icon_url text;

comment on column public.service_categories.icon_key is
  'Nama berkas SVG paket Coach tanpa ekstensi, mis. yoga, self-defense.';
comment on column public.service_categories.icon_url is
  'Path di bucket category-icons untuk ikon unggahan admin. Menang atas icon_key.';

alter table public.packages
  add column if not exists icon_key text;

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
where c.name = v.name and c.icon_key is null;

-- Bucket publik: ikon kategori tampil di beranda situs marketing dan di
-- aplikasi sebelum login, jadi signed URL hanya menambah round-trip tanpa
-- melindungi apa pun. Tidak ada data pribadi di sini.
-- Sama seperti bagian storage di atas: dibungkus supaya penolakan izin tidak
-- membatalkan seluruh migrasi. Tanpa bucket ini, MEMILIH ikon dari paket tetap
-- berfungsi penuh; yang belum bisa hanya MENGUNGGAH berkas ikon sendiri.
do $mig$
begin
  insert into storage.buckets (id, name, public)
  values ('category-icons', 'category-icons', true)
  on conflict (id) do nothing;

  execute 'drop policy if exists category_icons_public_read on storage.objects';
  execute 'create policy category_icons_public_read on storage.objects '
       || 'for select to anon, authenticated using (bucket_id = ''category-icons'')';

  execute 'drop policy if exists category_icons_admin_write on storage.objects';
  execute 'create policy category_icons_admin_write on storage.objects '
       || 'for all to authenticated '
       || 'using (bucket_id = ''category-icons'' and (select public.is_admin())) '
       || 'with check (bucket_id = ''category-icons'' and (select public.is_admin()))';

  raise notice 'Bucket category-icons siap.';
exception when others then
  raise notice 'LEWAT: bucket category-icons tidak bisa disiapkan (%). Memilih ikon dari paket tetap jalan; unggah berkas belum bisa.', sqlerrm;
end $mig$;
