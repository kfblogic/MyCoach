-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Akses baca admin ke bucket privat. Tanpa ini panel admin bisa membaca baris
-- DB-nya (mis. trainer_specializations.certificate, conversations.messages
-- dengan image_path) tapi gagal membuat signed URL untuk file-nya.
--
-- SIFAT FILE INI: ADDITIVE-ONLY. Policy pemilik file yang sudah ada tidak
-- disentuh; policy permissive di-OR.
--
-- Bucket `verification` SENGAJA tidak ada di sini. KTP & selfie trainer
-- tersimpan terenkripsi AES dan hanya boleh keluar lewat edge function
-- `get_verification_asset`, yang sudah mengecek profiles.is_admin sendiri.
-- Memberi admin akses storage langsung ke bucket itu hanya menghasilkan
-- ciphertext, sekaligus membuka jalur baca yang melewati pengecekan tersebut.
--
-- Catatan cakupan: verifikasi identitas hanya ada untuk trainer. Tidak ada
-- bucket/berkas KYC customer karena alur itu memang tidak ada di aplikasi.

-- sertifikat trainer (dipakai halaman Trainers + antrean Specializations)
drop policy if exists admin_read_certificate on storage.objects;
create policy admin_read_certificate on storage.objects
  for select to authenticated
  using (bucket_id = 'certificate' and (select public.is_admin()));

-- lampiran gambar chat (dipakai Chat Monitoring, Sprint 7)
drop policy if exists admin_read_chat_images on storage.objects;
create policy admin_read_chat_images on storage.objects
  for select to authenticated
  using (bucket_id = 'chat-images' and (select public.is_admin()));

-- foto laporan sesi + foto bukti komplain (`complaints/` ada di bucket ini)
drop policy if exists admin_read_training_session_photos on storage.objects;
create policy admin_read_training_session_photos on storage.objects
  for select to authenticated
  using (bucket_id = 'training-session-photos' and (select public.is_admin()));

-- video & foto trainer (moderasi, Sprint 8)
drop policy if exists admin_read_trainer_videos on storage.objects;
create policy admin_read_trainer_videos on storage.objects
  for select to authenticated
  using (bucket_id = 'trainer-videos' and (select public.is_admin()));

drop policy if exists admin_read_trainer_photos on storage.objects;
create policy admin_read_trainer_photos on storage.objects
  for select to authenticated
  using (bucket_id = 'trainer-photos' and (select public.is_admin()));
