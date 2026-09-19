-- supabase/migrations/notifications_security_step2_lockdown.sql
-- TAHAP 2 pengamanan `notifications` — PRASYARAT: notifications_security_step1_rpc.sql sudah
-- di-apply DAN app memakai RPC `send_notification` (lib/notifications/sendNotification.ts).
--
-- Efek: client tidak bisa lagi INSERT langsung ke `notifications`. Jalur yang tetap jalan:
-- RPC send_notification (validasi relasi), fungsi/trigger SECURITY DEFINER (booking baru,
-- training_done, admin_broadcast), edge function (service role), dan policy admin
-- ("admin full access notifications" / "admin_write_notifications" — tidak diubah).
--
-- ROLLBACK:
--   create policy "authenticated can insert notifications" on public.notifications
--     for insert to public
--     with check (((auth.role() = 'authenticated'::text) OR is_admin()));

drop policy if exists "authenticated can insert notifications" on public.notifications;
