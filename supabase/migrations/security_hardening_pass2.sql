-- Pass 2 pengerasan keamanan (semua sudah di-apply ke project).

-- 1) SECURITY DEFINER tanpa search_path tetap = jalur eskalasi hak akses.
--    'extensions' disertakan karena sebagian memakai pgcrypto/net; memasang
--    'public' saja akan mematikan fungsinya (bug yang sama sempat terjadi pada
--    customer_pin dan tercatat di migration itu).
alter function public.claim_referral(uuid, text, integer)                   set search_path to 'public', 'extensions';
alter function public.ensure_referral_code(uuid)                            set search_path to 'public', 'extensions';
alter function public.is_admin()                                            set search_path to 'public', 'extensions';
alter function public.notify_chat_push()                                    set search_path to 'public', 'extensions';
alter function public.process_pending_confirmation_sessions()               set search_path to 'public', 'extensions';
alter function public.send_expo_push(uuid, text, text, jsonb)               set search_path to 'public', 'extensions';
alter function public.trainer_set_pin(text, text)                           set search_path to 'public', 'extensions';
alter function public.trainer_verify_pin(text)                              set search_path to 'public', 'extensions';
alter function public.use_package_sessions_for_booking(uuid, uuid, integer) set search_path to 'public', 'extensions';

-- 2) Fungsi trigger (bukan SECURITY DEFINER, risiko lebih rendah) — beberapa
--    menyentuh uang: poin paket & penyelesaian sesi.
alter function public.tg_set_updated_at()                             set search_path to 'public', 'extensions';
alter function public.set_faqs_updated_at()                           set search_path to 'public', 'extensions';
alter function public.set_verification_updated_at()                   set search_path to 'public', 'extensions';
alter function public.set_updated_at()                                set search_path to 'public', 'extensions';
alter function public.award_points_for_package_payment()              set search_path to 'public', 'extensions';
alter function public.handle_updated_at()                             set search_path to 'public', 'extensions';
alter function public.notify_customer_on_payment_expired()            set search_path to 'public', 'extensions';
alter function public.notify_trainer_on_payment_success()             set search_path to 'public', 'extensions';
alter function public.complete_booking_session(uuid, uuid, date, text) set search_path to 'public', 'extensions';

-- 3) Bucket `certificate` private, tapi ada policy SELECT TO public untuk seluruh
--    bucket sehingga siapa pun TANPA LOGIN bisa melihat daftar berkas sertifikat
--    (path memuat trainer/<uid>/namafile). Diuji: anon melihat 19 objek.
--    Policy cert_select_own_or_admin (pemilik + admin) sudah ada dan itulah yang
--    dipakai layar Certificate trainer. Sisi customer hanya menampilkan NAMA
--    sertifikat dari kolom jsonb trainer.certificates, tidak mengambil berkasnya.
--    Setelah dihapus: anon 0, pemilik tetap 4.
drop policy if exists "cert all can read waepav_0" on storage.objects;
