-- Menutup kebocoran: fungsi SECURITY DEFINER yang terbuka lewat /rest/v1/rpc.
--
-- Temuan (advisor + verifikasi langsung ke pg_proc): 24 fungsi SECURITY DEFINER
-- bisa dieksekusi peran `anon` maupun `authenticated`, dan tidak satu pun
-- memeriksa `auth.uid()`. Anon key tertanam di aplikasi (jadi publik), sehingga
-- siapa pun bisa memanggilnya dengan id milik orang lain:
--   * customer_add_points        -> mencetak poin tanpa batas ke akun mana pun
--   * customer_refund_for_booking-> refund berulang untuk booking siapa pun
--   * send_expo_push             -> kirim push atas nama aplikasi ke user mana pun
--   * use_package_sessions_for_booking / consume_package_session_and_create_booking
--                                -> membakar paket sesi milik orang lain
--   * claim_referral             -> nilai hadiah ditentukan klien
--   * process_* (cron)           -> memicu perubahan status massal
--
-- CATATAN PENTING: REVOKE dari anon/authenticated saja TIDAK cukup. EXECUTE
-- juga diberikan ke PUBLIC secara default dan kedua peran itu mewarisinya —
-- harus dicabut dari PUBLIC juga (ini terbukti saat verifikasi: percobaan
-- pertama tidak mengubah apa pun).

revoke execute on function public.send_expo_push(uuid, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.process_stale_sessions() from public, anon, authenticated;
revoke execute on function public.process_pending_confirmation_sessions() from public, anon, authenticated;
revoke execute on function public.customer_add_points(uuid, bigint, text) from public, anon, authenticated;
revoke execute on function public.pay_booking_with_points_or_package(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.use_package_sessions_for_booking(uuid, uuid, integer) from public, anon, authenticated;

-- Edge Function memakai service_role, cron memakai peran pemilik — keduanya
-- tetap bisa memanggil.
grant execute on function public.send_expo_push(uuid, text, text, jsonb) to service_role;
grant execute on function public.customer_add_points(uuid, bigint, text) to service_role;
grant execute on function public.pay_booking_with_points_or_package(uuid, uuid, text) to service_role;
grant execute on function public.use_package_sessions_for_booking(uuid, uuid, integer) to service_role;

-- Fungsi yang memang dipanggil klien tapi menerima id user sebagai parameter
-- dikunci ke pemanggilnya sendiri; lihat migration terpisah:
--   * claim_referral                              (+ nilai hadiah pindah ke server)
--   * customer_refund_for_booking                 (+ idempoten per booking)
--   * consume_package_session_and_create_booking
