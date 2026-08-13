-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Hak tulis admin. Dipisah dari file baca supaya bisa di-apply/di-rollback
-- terpisah, dan supaya daftar tabel yang benar-benar dimutasi admin terbaca
-- jelas dalam satu tempat.
--
-- SIFAT FILE INI: ADDITIVE-ONLY. Tidak ada policy milik orang lain yang disentuh.
--
-- Yang SENGAJA tidak ada di sini:
--   conversations  -> admin read-only + flag saja. Policy UPDATE-nya sempit dan
--                     dijaga trigger, ditulis terpisah di
--                     conversations_admin_flagging.sql (Sprint 7).
--   bookings, payments, training_session_reports, session_plans, session_notes,
--   customer_health_profiles, points/usage histories
--                  -> catatan transaksional. Admin memantau, tidak mengarang.
--                     Koreksi data semacam ini harus lewat RPC ber-audit,
--                     bukan UPDATE bebas dari browser.
--   verifications  -> approve/reject ditulis lewat kolom status saja; policy
--                     tulisnya menyusul di Sprint 3 bersama audit log supaya
--                     tiap keputusan KYC tercatat aktornya.
--                     Catatan: KYC hanya berlaku untuk trainer. Customer tidak
--                     punya alur verifikasi KTP/data diri sama sekali.

do $$
declare
  t          text;
  policy_nm  text;
  tables     text[] := array[
    -- identitas & profil (create/update user, block/suspend menyusul Sprint 3)
    'profiles', 'customer', 'trainer',
    -- taksonomi layanan: CRUD kategori + moderasi spesialisasi trainer
    'service_category_groups', 'service_categories', 'trainer_specializations',
    -- katalog & konfigurasi harga
    'packages', 'payment_settings',
    -- antrean yang memang menunggu keputusan admin
    'trainer_withdraw_requests', 'booking_complaints',
    -- konten
    'exercises', 'faqs', 'site_profile', 'contact_messages',
    -- moderasi
    'trainer_videos', 'trainer_video_comments', 'training_feedbacks',
    -- broadcast (insert per penerima dilakukan RPC, tapi admin juga perlu
    -- menandai/menghapus notifikasi yang salah kirim)
    'notifications'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is null then
      raise notice 'admin_rls_write_policies: lewati, tabel public.% tidak ada', t;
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
