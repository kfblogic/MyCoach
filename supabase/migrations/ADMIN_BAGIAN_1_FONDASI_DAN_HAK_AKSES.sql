-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 1 DARI 7: FONDASI DAN HAK AKSES
-- =============================================================================
-- Isi: is_admin(), hak baca, hak tulis, akses storage.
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
