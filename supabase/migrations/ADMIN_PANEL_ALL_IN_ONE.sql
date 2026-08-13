-- =============================================================================
-- PANEL ADMIN MYCOACH — SELURUH MIGRASI DALAM SATU BERKAS
-- =============================================================================
--
-- Cara pakai: buka Supabase Dashboard > SQL Editor, tempel SELURUH isi berkas
-- ini, klik Run. Sekali jalan, tidak perlu membuka 17 berkas satu per satu.
--
-- Aman diulang. Setiap pernyataan memakai `if not exists`, `create or replace`,
-- atau `drop policy if exists` lebih dulu, jadi menjalankannya dua kali tidak
-- merusak apa pun.
--
-- SIFAT ADDITIVE. Tidak ada policy, kolom, atau tabel milik aplikasi yang
-- di-drop. Policy permissive di Postgres di-OR, sehingga menambahkan policy
-- admin TIDAK MUNGKIN mencabut akses yang sudah ada. RLS juga tidak dinyalakan
-- pada tabel yang belum mengaktifkannya — menyalakan RLS di tabel tanpa policy
-- justru mengunci semua orang.
--
-- Satu database. Panel admin dan aplikasi mobile memakai project Supabase yang
-- sama, jadi berkas ini disesuaikan dengan skema yang BENAR-BENAR ADA di sana,
-- bukan dengan asumsi. Yang diperiksa langsung dan berbeda dari dugaan awal:
--   * payments TIDAK punya kolom customer_id
--   * exercises dan trainer_video_comments BELUM ADA sebagai tabel
--   * error_log memakai updated_at, bukan created_at
--   * packages sudah punya kolom price
--   * notifications_type_check punya tiga definisi berbeda di repo, jadi
--     daftarnya DIBACA dari database, bukan ditulis ulang dari tebakan
--
-- KALAU GAGAL: SQL Editor Supabase menjalankan satu run dalam SATU transaksi,
-- jadi satu pernyataan yang ditolak membatalkan SELURUH berkas dan tidak ada
-- satu pun perubahan yang tersimpan. Tiga titik yang paling mungkin ditolak
-- izin — menulis ulang is_admin(), policy storage.objects, dan pembuatan bucket
-- — sudah dibungkus penangkap error, jadi ketiganya hanya melaporkan lewat
-- NOTICE dan sisa berkas tetap berjalan.
--
-- Baca panel Results/Logs setelah Run: setiap bagian yang dilewati menulis
-- baris berawalan "LEWAT:".
--
-- Setelah selesai, jalankan pemeriksaan regresi RLS:
--   cd Web-MyCoach && npm run rls-check
--
-- Lalu deploy edge function pemblokiran:
--   supabase functions deploy admin-set-user-status
-- =============================================================================


-- =============================================================================
-- 1. FONDASI — is_admin()
-- =============================================================================
-- Fungsi ini sudah ada tapi body-nya tidak pernah ter-track di repo. Ditulis
-- ulang eksplisit karena dua alasan: tanpa `security definer` setiap policy yang
-- memanggilnya akan rekursi lewat policy `profiles` itu sendiri, dan `stable`
-- memungkinkan planner meng-cache hasilnya dalam satu statement.
--
-- Di dalam policy SELALU dipanggil sebagai (select public.is_admin()) supaya
-- Postgres mengangkatnya jadi InitPlan sekali-per-statement, bukan
-- sekali-per-baris. Pada scan puluhan ribu baris itu beda antara cepat dan
-- tidak terpakai.

-- Dibungkus penangkap error: `create or replace function` GAGAL kalau
-- pemanggil bukan pemilik fungsi yang sudah ada. Kalau itu terjadi, fungsi
-- lamanya dipakai apa adanya dan sisa berkas ini tetap berjalan — tanpa
-- pembungkus ini satu penolakan izin membatalkan SELURUH migrasi.
do $mig$
begin
  execute $fn$
    create or replace function public.is_admin()
    returns boolean
    language sql
    security definer
    stable
    set search_path = 'public', 'extensions'
    as $body$
      select coalesce(
        (select p.is_admin from public.profiles p where p.id = auth.uid()),
        false
      );
    $body$;
  $fn$;
  raise notice 'is_admin() ditulis ulang.';
exception when others then
  raise notice 'LEWAT: is_admin() tidak bisa ditulis ulang (%). Memakai definisi yang sudah ada.', sqlerrm;
end $mig$;

-- Kalau fungsinya belum ada sama sekali, sisa berkas ini tidak bisa jalan.
do $mig$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'public.is_admin() tidak ada dan tidak bisa dibuat. Hentikan dan periksa hak akses.';
  end if;
end $mig$;


-- =============================================================================
-- 2. HAK BACA ADMIN
-- =============================================================================
-- customer_security dan trainer_security SENGAJA dikecualikan: keduanya berisi
-- hash PIN dan tidak ada fitur admin yang membutuhkannya.

do $$
declare
  t         text;
  policy_nm text;
  tables    text[] := array[
    'profiles', 'customer', 'trainer', 'user_status', 'push_tokens',
    'verifications', 'verification_drafts', 'verification_assets',
    'service_category_groups', 'service_categories', 'trainer_specializations',
    'trainer_availability', 'trainer_schedule_blocks',
    'bookings', 'booking_attachments', 'session_plans', 'session_notes',
    'training_session_reports', 'booking_complaints',
    'training_feedbacks', 'trainer_reviews', 'trainer_videos',
    'trainer_video_views', 'trainer_photos',
    'customer_health_profiles', 'customer_health_history',
    'payments', 'payment_settings', 'packages', 'package_orders',
    'package_payments', 'customer_package_session', 'customer_package_usage',
    'customer_points_history', 'trainer_points_history',
    'trainer_withdraw_requests', 'trainer_bank_accounts',
    'customer_referral_claims',
    'conversations', 'notifications',
    'faqs', 'feedback_app', 'error_log', 'contact_messages', 'site_profile',
    'email_otps', 'phone_verifications'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is null then
      raise notice 'lewati: tabel public.% tidak ada', t;
      continue;
    end if;

    policy_nm := 'admin_read_' || t;
    execute format('drop policy if exists %I on public.%I', policy_nm, t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select public.is_admin()))',
      policy_nm, t
    );
  end loop;
end $$;


-- =============================================================================
-- 3. HAK TULIS ADMIN
-- =============================================================================
-- Hanya tabel yang benar-benar dimutasi panel. Catatan transaksional seperti
-- bookings, payments, dan riwayat poin sengaja TIDAK ada di sini: admin
-- memantau, tidak mengarang. `conversations` juga tidak — hak update-nya
-- dipersempit di bagian 9 dan dijaga trigger.

do $$
declare
  t         text;
  policy_nm text;
  tables    text[] := array[
    'profiles', 'customer', 'trainer',
    'service_category_groups', 'service_categories', 'trainer_specializations',
    'packages', 'payment_settings',
    'trainer_withdraw_requests', 'booking_complaints',
    'faqs', 'site_profile', 'contact_messages',
    'trainer_videos', 'training_feedbacks', 'notifications'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is null then
      raise notice 'lewati: tabel public.% tidak ada', t;
      continue;
    end if;

    policy_nm := 'admin_write_' || t;
    execute format('drop policy if exists %I on public.%I', policy_nm, t);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      || 'using ((select public.is_admin())) with check ((select public.is_admin()))',
      policy_nm, t
    );
  end loop;
end $$;

-- verifications: hanya UPDATE. Berisi PII (NIK, alamat, path KTP dan selfie),
-- jadi admin boleh menyetujui/menolak tapi tidak menyisipkan atau menghapus
-- baris milik orang lain. KYC hanya berlaku untuk trainer.
drop policy if exists admin_review_verifications on public.verifications;
create policy admin_review_verifications on public.verifications
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create index if not exists verifications_status_idx
  on public.verifications (status, updated_at)
  where status = 'pending';


-- =============================================================================
-- 4. AKSES STORAGE ADMIN
-- =============================================================================
-- Bucket `verification` SENGAJA tidak diberikan: KTP dan selfie tersimpan
-- terenkripsi AES dan hanya boleh keluar lewat edge function
-- get_verification_asset, yang sudah mengecek is_admin sendiri. Memberi akses
-- storage langsung hanya menghasilkan ciphertext sekaligus membuka jalur yang
-- melewati pengecekan itu.

-- storage.objects sering dimiliki peran lain, dan membuat policy di sana bisa
-- ditolak. Dibungkus supaya penolakan itu tidak membatalkan seluruh migrasi —
-- panel tetap berfungsi, yang hilang hanya pratinjau berkas privat.
do $mig$
declare
  b      text;
  policy text;
  buckets text[] := array[
    'certificate', 'chat-images', 'training-session-photos',
    'trainer-videos', 'trainer-photos'
  ];
begin
  foreach b in array buckets loop
    policy := 'admin_read_' || replace(b, '-', '_');
    execute format('drop policy if exists %I on storage.objects', policy);
    execute format(
      'create policy %I on storage.objects for select to authenticated '
      || 'using (bucket_id = %L and (select public.is_admin()))',
      policy, b
    );
  end loop;
  raise notice 'Policy baca storage admin dibuat untuk % bucket.', array_length(buckets, 1);
exception when others then
  raise notice 'LEWAT: policy storage tidak bisa dibuat (%). Pratinjau berkas privat di panel tidak akan tampil sampai ini dijalankan oleh peran yang berhak.', sqlerrm;
end $mig$;


-- =============================================================================
-- 5. STATUS AKUN — blokir, tangguh, hapus
-- =============================================================================
-- Sebelum ini tidak ada kolom status akun sama sekali di seluruh skema. Yang
-- terdekat hanya trainer.is_active (khusus trainer, untuk visibilitas layanan,
-- bukan penegakan akses) dan verifications.status. Tidak ada cara memblokir
-- atau menangguhkan siapa pun.
--
-- text + CHECK, bukan enum Postgres: enum butuh `alter type` untuk diperluas,
-- dan skema ini sudah memakai pola yang sama di profiles.role,
-- verifications.status, dan notifications.type.

alter table public.profiles
  add column if not exists account_status    text not null default 'active',
  add column if not exists status_reason     text,
  add column if not exists status_changed_at timestamptz,
  add column if not exists status_changed_by uuid references auth.users(id),
  add column if not exists suspended_until   timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname  = 'profiles_account_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_account_status_check
      check (account_status in ('active', 'blocked', 'suspended', 'deleted'));
  end if;
end $$;

comment on column public.profiles.account_status is
  'active | blocked | suspended | deleted. deleted = soft delete: barisnya tetap ada supaya booking, pembayaran, dan riwayat chat tidak putus relasi.';
comment on column public.profiles.suspended_until is
  'Hanya bermakna saat account_status = suspended. NULL = penangguhan tanpa batas waktu.';

-- Index parsial: mayoritas baris `active`, yang dicari admin justru yang bukan.
create index if not exists profiles_account_status_idx
  on public.profiles (account_status) where account_status <> 'active';

create index if not exists profiles_role_status_idx
  on public.profiles (role, account_status);

-- Dipakai gerbang boot aplikasi mobile. Penangguhan berakhir sendiri begitu
-- suspended_until lewat, tanpa perlu job penjadwal.
create or replace function public.is_active_user()
returns boolean
language sql
security definer
stable
set search_path = 'public', 'extensions'
as $$
  select coalesce((
    select p.account_status = 'active'
        or (p.account_status = 'suspended'
            and p.suspended_until is not null
            and p.suspended_until <= now())
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;


-- =============================================================================
-- 6. LOG AUDIT
-- =============================================================================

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

create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
create index if not exists admin_audit_log_target_idx  on public.admin_audit_log (target_table, target_id);
create index if not exists admin_audit_log_actor_idx   on public.admin_audit_log (actor_id, created_at desc);

alter table public.admin_audit_log enable row level security;

drop policy if exists admin_read_audit on public.admin_audit_log;
create policy admin_read_audit on public.admin_audit_log
  for select to authenticated using ((select public.is_admin()));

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
  insert into public.admin_audit_log (actor_id, action, target_table, target_id, before, after, note)
  values (auth.uid(), p_action, p_target_table, p_target_id, p_before, p_after, p_note)
  returning id into v_id;
  return v_id;
end $$;

grant execute on function public.log_admin_action(text, text, uuid, jsonb, jsonb, text) to authenticated;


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


-- =============================================================================
-- 8. KOMPLAIN SESI — jalur penyelesaian
-- =============================================================================
-- Ini bukan sekadar "belum ada UI admin". booking_complaints hanya punya policy
-- INSERT dan SELECT sejak dibuat — TIDAK ADA policy UPDATE untuk peran mana
-- pun, jadi kolom status yang default 'open' secara harfiah tidak bisa diubah
-- oleh client apa pun. Setiap komplain yang pernah masuk masih menggantung.

create table if not exists public.booking_complaints (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references public.bookings(id),
  customer_id   uuid not null references auth.users(id),
  trainer_id    uuid not null references auth.users(id),
  customer_name text not null,
  trainer_name  text not null,
  session_date  date,
  session_time  time without time zone,
  description   text not null,
  photo_paths   jsonb default '[]'::jsonb,
  status        text not null default 'open',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.booking_complaints enable row level security;

alter table public.booking_complaints
  add column if not exists resolution_note text,
  add column if not exists resolved_by     uuid references auth.users(id),
  add column if not exists resolved_at     timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.booking_complaints'::regclass
      and conname  = 'booking_complaints_status_check'
  ) then
    alter table public.booking_complaints
      add constraint booking_complaints_status_check
      check (status in ('open', 'investigating', 'resolved', 'rejected'));
  end if;
end $$;

create index if not exists booking_complaints_status_idx
  on public.booking_complaints (status, created_at) where status <> 'resolved';
create index if not exists booking_complaints_booking_idx
  on public.booking_complaints (booking_id);

drop policy if exists admin_manage_complaints on public.booking_complaints;
create policy admin_manage_complaints on public.booking_complaints
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- updated_at punya default tapi tidak pernah diperbarui otomatis.
create or replace function public.touch_booking_complaint()
returns trigger language plpgsql set search_path = 'public' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tg_touch_booking_complaint on public.booking_complaints;
create trigger tg_touch_booking_complaint
  before update on public.booking_complaints
  for each row execute function public.touch_booking_complaint();


-- =============================================================================
-- 9. MONITORING CHAT — penandaan dan penegakan read-only
-- =============================================================================
-- Batasan read-only ditegakkan trigger, bukan sekadar dengan tidak menyediakan
-- tombolnya di panel — UI bisa berubah, trigger tidak. Bentuk tabelnya membuat
-- ini penting: SELURUH thread satu pasangan tersimpan di satu kolom jsonb, jadi
-- satu UPDATE yang salah menghapus seluruh riwayat percakapan sekaligus tanpa
-- jejak.

alter table public.conversations
  add column if not exists flagged_at  timestamptz,
  add column if not exists flagged_by  uuid references auth.users(id),
  add column if not exists flag_reason text;

create index if not exists conversations_flagged_idx
  on public.conversations (flagged_at desc) where flagged_at is not null;
create index if not exists conversations_last_msg_idx
  on public.conversations (last_message_at desc);

drop policy if exists admin_flag_conversations on public.conversations;
create policy admin_flag_conversations on public.conversations
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.conversations_admin_flag_only()
returns trigger
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
begin
  -- Hanya berlaku untuk admin. Trainer dan customer menulis messages seperti
  -- biasa, dan service_role punya auth.uid() null sehingga is_admin() false.
  if (select public.is_admin()) then
    if new.messages is distinct from old.messages then
      raise exception 'Admin tidak boleh mengubah isi percakapan'
        using errcode = 'insufficient_privilege';
    end if;

    -- Membuka percakapan di panel tidak boleh menandainya sudah dibaca bagi
    -- pihak yang sebenarnya belum membaca.
    if new.unread_for_trainer is distinct from old.unread_for_trainer
       or new.unread_for_customer is distinct from old.unread_for_customer then
      raise exception 'Admin tidak boleh mengubah penanda belum dibaca'
        using errcode = 'insufficient_privilege';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists tg_conversations_admin_flag_only on public.conversations;
create trigger tg_conversations_admin_flag_only
  before update on public.conversations
  for each row execute function public.conversations_admin_flag_only();


-- =============================================================================
-- 10. MODERASI — sembunyikan, bukan hapus
-- =============================================================================
-- Ulasan dan komentar adalah BUKTI dalam sengketa antara customer dan trainer.
-- Sekali dihapus tidak ada cara merekonstruksinya saat komplain naik. hidden_at
-- menyimpan barisnya utuh sambil menghentikan tampilannya, hidden_by mencatat
-- siapa yang memutuskan.

alter table public.training_feedbacks
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references auth.users(id);

-- Diperiksa langsung ke database: trainer_video_comments BELUM ADA —
-- customer_video_feed.sql yang membuatnya belum pernah dijalankan. Dibuat di
-- sini supaya moderasi komentar tidak menunggu berkas lain, dan tetap aman
-- kalau berkas itu dijalankan belakangan.
create table if not exists public.trainer_video_comments (
  id         uuid primary key default gen_random_uuid(),
  video_id   uuid not null references public.trainer_videos(id) on delete cascade,
  author_id  uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.trainer_video_comments enable row level security;

create index if not exists trainer_video_comments_video_idx
  on public.trainer_video_comments (video_id, created_at desc);

alter table public.trainer_video_comments
  add column if not exists hidden_at timestamptz,
  add column if not exists hidden_by uuid references auth.users(id);

drop policy if exists trainer_video_comments_public_read on public.trainer_video_comments;
create policy trainer_video_comments_public_read on public.trainer_video_comments
  for select to authenticated using (true);

drop policy if exists trainer_video_comments_own_write on public.trainer_video_comments;
create policy trainer_video_comments_own_write on public.trainer_video_comments
  for insert to authenticated with check (author_id = (select auth.uid()));

drop policy if exists admin_read_trainer_video_comments on public.trainer_video_comments;
create policy admin_read_trainer_video_comments on public.trainer_video_comments
  for select to authenticated using ((select public.is_admin()));

drop policy if exists admin_write_trainer_video_comments on public.trainer_video_comments;
create policy admin_write_trainer_video_comments on public.trainer_video_comments
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Default 'approved', bukan 'pending': video yang sudah tayang tidak boleh ikut
-- hilang begitu berkas ini dijalankan.
alter table public.trainer_videos
  add column if not exists moderation_status text not null default 'approved',
  add column if not exists moderation_note   text,
  add column if not exists moderated_by      uuid references auth.users(id),
  add column if not exists moderated_at      timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.trainer_videos'::regclass
      and conname  = 'trainer_videos_moderation_check'
  ) then
    alter table public.trainer_videos
      add constraint trainer_videos_moderation_check
      check (moderation_status in ('approved', 'pending', 'rejected'));
  end if;
end $$;

create index if not exists training_feedbacks_hidden_idx
  on public.training_feedbacks (hidden_at) where hidden_at is not null;
create index if not exists trainer_video_comments_hidden_idx
  on public.trainer_video_comments (hidden_at) where hidden_at is not null;
create index if not exists trainer_videos_moderation_idx
  on public.trainer_videos (moderation_status) where moderation_status <> 'approved';

-- CATATAN PENTING: policy SELECT milik customer pada training_feedbacks dan
-- trainer_video_comments SENGAJA TIDAK DISENTUH. Idealnya keduanya mendapat
-- `and hidden_at is null` supaya penyembunyian ditegakkan database. Itu belum
-- dilakukan karena isi policy-nya tidak ada di repo ini, dan mengubah policy
-- yang belum pernah dibaca bisa memutus akses baca customer yang sekarang
-- berjalan normal. Untuk sementara penyaringan dilakukan di query aplikasi
-- (lima hook sudah menambahkan .is("hidden_at", null)). Cukup untuk pengguna
-- aplikasi, tapi bukan penegakan tingkat database.


-- =============================================================================
-- 11. PUSTAKA GERAKAN
-- =============================================================================
-- Diperiksa langsung ke database: tabel exercises BELUM ADA sama sekali —
-- exercise_library.sql memang ditandai belum di-apply. Dibuat lebih dulu di
-- sini, bukan sekadar diberi policy.

create table if not exists public.exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_groups text[] not null default '{}',
  steps         jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);

alter table public.exercises enable row level security;

create index if not exists exercises_name_idx on public.exercises (name);

drop policy if exists exercises_read_authenticated on public.exercises;
create policy exercises_read_authenticated on public.exercises
  for select to authenticated using (true);

drop policy if exists admin_manage_exercises on public.exercises;
create policy admin_manage_exercises on public.exercises
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));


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


-- =============================================================================
-- 17. POP-UP EVENT
-- =============================================================================
-- Pengumuman bergambar yang muncul sekali saat pengguna masuk aplikasi.
-- Berbeda dari broadcast notifikasi: broadcast masuk ke daftar notifikasi dan
-- push, event ini tampil sebagai dialog di depan layar begitu aplikasi dibuka.

create table if not exists public.app_events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  image_path  text,
  form_url    text,
  -- customer | trainer | all
  target_role text not null default 'all',
  is_active   boolean not null default false,
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

do $mig$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.app_events'::regclass
      and conname  = 'app_events_target_role_check'
  ) then
    alter table public.app_events
      add constraint app_events_target_role_check
      check (target_role in ('customer', 'trainer', 'all'));
  end if;
end $mig$;

comment on table public.app_events is
  'Pop-up event yang tampil saat pengguna membuka aplikasi. Hanya baris is_active dan berada dalam rentang waktunya yang terlihat.';

create index if not exists app_events_active_idx
  on public.app_events (is_active, target_role, starts_at, ends_at)
  where is_active = true;

alter table public.app_events enable row level security;

-- Pengguna aplikasi hanya melihat event yang aktif DAN sedang berlaku. Draf
-- serta event yang sudah lewat tidak pernah keluar dari database.
drop policy if exists app_events_read_active on public.app_events;
create policy app_events_read_active on public.app_events
  for select to authenticated
  using (
    is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at   is null or ends_at   >= now())
  );

drop policy if exists admin_read_app_events on public.app_events;
create policy admin_read_app_events on public.app_events
  for select to authenticated using ((select public.is_admin()));

drop policy if exists admin_write_app_events on public.app_events;
create policy admin_write_app_events on public.app_events
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.touch_app_event()
returns trigger language plpgsql set search_path = 'public' as $fn$
begin
  new.updated_at := now();
  return new;
end $fn$;

drop trigger if exists tg_touch_app_event on public.app_events;
create trigger tg_touch_app_event
  before update on public.app_events
  for each row execute function public.touch_app_event();

-- Gambar event tampil sebelum apa pun di-render, jadi bucket-nya publik:
-- signed URL hanya menambah round-trip tanpa melindungi apa pun.
do $mig$
begin
  insert into storage.buckets (id, name, public)
  values ('event-images', 'event-images', true)
  on conflict (id) do nothing;

  execute 'drop policy if exists event_images_public_read on storage.objects';
  execute 'create policy event_images_public_read on storage.objects '
       || 'for select to anon, authenticated using (bucket_id = ''event-images'')';

  execute 'drop policy if exists event_images_admin_write on storage.objects';
  execute 'create policy event_images_admin_write on storage.objects '
       || 'for all to authenticated '
       || 'using (bucket_id = ''event-images'' and (select public.is_admin())) '
       || 'with check (bucket_id = ''event-images'' and (select public.is_admin()))';

  raise notice 'Bucket event-images siap.';
exception when others then
  raise notice 'LEWAT: bucket event-images tidak bisa disiapkan (%). Event tanpa gambar tetap berfungsi.', sqlerrm;
end $mig$;


-- =============================================================================
-- SELESAI — verifikasi hasilnya
-- =============================================================================

do $$
declare
  v_read  integer;
  v_write integer;
begin
  select count(*) into v_read  from pg_policies where schemaname = 'public' and policyname like 'admin\_read\_%';
  select count(*) into v_write from pg_policies where schemaname = 'public' and policyname like 'admin\_write\_%';
  raise notice 'Selesai. Policy baca admin: %, policy tulis admin: %', v_read, v_write;
end $$;

-- Periksa manual setelahnya:
--
--   select proname, prosecdef, provolatile
--   from pg_proc
--   where proname in ('is_admin','is_active_user','admin_dashboard_stats',
--                     'admin_broadcast_notification','log_admin_action')
--     and pronamespace = 'public'::regnamespace;
--
--   select pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'public.notifications'::regclass
--     and conname = 'notifications_type_check';
