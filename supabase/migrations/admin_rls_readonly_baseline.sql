-- STATUS: BELUM DI-APPLY (jalankan manual di SQL editor Supabase).
--
-- Sprint 1 rombak panel admin. Panel admin memakai anon-key client + JWT admin,
-- jadi otorisasinya harus lewat RLS di Postgres, bukan di browser. Sampai file
-- ini di-apply, admin praktis tidak bisa membaca apa pun selain `profiles`.
--
-- SIFAT FILE INI: ADDITIVE-ONLY.
--   * Tidak ada policy milik orang lain yang di-drop atau di-alter.
--   * Policy permissive di Postgres di-OR, jadi menambah `admin_read_*` tidak
--     mungkin mencabut akses siapa pun. Aman di-apply ke produksi.
--   * TIDAK menyentuh `alter table ... enable row level security`. Tabel yang
--     RLS-nya masih mati akan tetap mati (policy jadi inert tapi tidak merusak).
--     Menyalakan RLS di tabel tanpa policy = mengunci semua orang. Jangan.
--   * Idempoten: drop-then-create hanya untuk policy bernama `admin_read_*`
--     yang memang milik file ini.
--
-- Tabel yang TIDAK diberi akses admin, sengaja:
--   customer_security, trainer_security  -> berisi hash PIN. Admin tidak punya
--   alasan sah membacanya, dan tidak ada fitur admin yang membutuhkannya.

-- ── 1. is_admin() ────────────────────────────────────────────────────────────
-- Fungsi ini sudah ada di project (search_path-nya dipatch di
-- security_hardening_pass2.sql) tapi body-nya tidak ada di repo mana pun.
-- Didefinisikan ulang eksplisit karena dua alasan:
--   1. Kalau dia membaca `profiles` TANPA security definer, setiap policy yang
--      memanggilnya akan rekursi lewat policy `profiles` itu sendiri.
--   2. `stable` memungkinkan planner meng-cache hasilnya dalam satu statement.
--
-- `create or replace` mempertahankan owner dan GRANT yang sudah ada.
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = 'public', 'extensions'
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

comment on function public.is_admin() is
  'True bila user pemanggil punya profiles.is_admin. Dipakai seluruh policy admin_read_*/admin_write_*. Selalu panggil sebagai (select public.is_admin()) di dalam policy supaya jadi InitPlan sekali-per-statement, bukan sekali-per-baris.';

-- ── 2. Policy baca admin ─────────────────────────────────────────────────────
do $$
declare
  t          text;
  policy_nm  text;
  tables     text[] := array[
    -- identitas
    'profiles', 'customer', 'trainer', 'user_status', 'push_tokens',
    -- KYC
    'verifications', 'verification_drafts', 'verification_assets',
    -- taksonomi layanan
    'service_category_groups', 'service_categories', 'trainer_specializations',
    'trainer_availability', 'trainer_schedule_blocks',
    -- booking
    'bookings', 'booking_attachments', 'session_plans', 'session_notes',
    'training_session_reports', 'booking_complaints',
    -- review & konten trainer
    'training_feedbacks', 'trainer_reviews', 'trainer_videos',
    'trainer_video_views', 'trainer_video_comments', 'trainer_photos',
    -- kesehatan
    'customer_health_profiles', 'customer_health_history',
    -- uang
    'payments', 'payment_settings', 'packages', 'package_orders',
    'package_payments', 'customer_package_session', 'customer_package_usage',
    'customer_points_history', 'trainer_points_history',
    'trainer_withdraw_requests', 'trainer_bank_accounts',
    'customer_referral_claims',
    -- komunikasi
    'conversations', 'notifications',
    -- konten & operasional
    'exercises', 'faqs', 'feedback_app', 'error_log', 'contact_messages',
    'site_profile',
    -- troubleshooting auth (dibuka untuk user detail drawer, tanpa modul sendiri)
    'email_otps', 'phone_verifications'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is null then
      raise notice 'admin_rls_readonly_baseline: lewati, tabel public.% tidak ada', t;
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
