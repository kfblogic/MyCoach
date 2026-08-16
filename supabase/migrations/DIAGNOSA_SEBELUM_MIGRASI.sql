-- =============================================================================
-- DIAGNOSA — jalankan ini DULU, sebelum ADMIN_PANEL_ALL_IN_ONE.sql
-- =============================================================================
-- Hanya membaca. Tidak mengubah apa pun.
--
-- SQL Editor Supabase menjalankan satu run dalam SATU transaksi, jadi satu
-- pernyataan yang gagal membatalkan seluruh berkas. Blok ini memeriksa
-- prasyarat yang paling mungkin jadi penyebabnya lebih dulu.

-- 1. Siapa yang menjalankan, dan apakah dia superuser?
select current_user                                    as menjalankan_sebagai,
       (select usesuper from pg_user where usename = current_user) as superuser;

-- 2. Fungsi is_admin() yang sudah ada — siapa pemiliknya dan apa tipe kembaliannya?
--    `create or replace function` GAGAL kalau pemanggil bukan pemiliknya, atau
--    kalau tipe kembaliannya berbeda. Ini tersangka nomor satu.
select p.proname,
       pg_get_userbyid(p.proowner)          as pemilik,
       pg_get_function_result(p.oid)        as mengembalikan,
       pg_get_function_identity_arguments(p.oid) as argumen,
       p.prosecdef                          as security_definer
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('is_admin', 'is_active_user', 'send_expo_push',
                    'admin_dashboard_stats', 'admin_broadcast_notification',
                    'log_admin_action');

-- 3. Apakah kita boleh membuat policy di storage.objects?
--    Kalau pemiliknya bukan current_user dan kita bukan superuser, bagian
--    storage di berkas migrasi akan gagal.
select c.relname,
       pg_get_userbyid(c.relowner) as pemilik,
       c.relrowsecurity            as rls_aktif
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'storage' and c.relname in ('objects', 'buckets');

-- 4. Tabel inti yang disentuh berkas migrasi — mana yang ada, siapa pemiliknya.
select c.relname,
       pg_get_userbyid(c.relowner) as pemilik,
       c.relrowsecurity            as rls_aktif
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in ('profiles','service_categories','booking_complaints',
                    'conversations','training_feedbacks','trainer_videos',
                    'payment_settings','faqs','site_profile','notifications',
                    'payments','bookings','verifications')
order by c.relname;

-- 5. Definisi constraint tipe notifikasi yang sedang berlaku.
select conname, pg_get_constraintdef(oid) as definisi
from pg_constraint
where conrelid = 'public.notifications'::regclass
  and conname = 'notifications_type_check';
