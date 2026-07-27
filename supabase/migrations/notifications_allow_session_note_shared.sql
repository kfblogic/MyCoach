-- Sudah di-apply ke project MyCoach lewat Supabase MCP (28 Jul 2026).
-- `session_note_shared` dipakai lib/trainer/sessionNotesActions.ts sejak fitur Share Notes
-- (Trainer Bookings Fase 4), tapi tidak pernah ada di CHECK constraint — insert-nya selalu
-- ditolak dan errornya di-swallow, sehingga customer tidak pernah dapat notifikasi.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (
  type = any (array[
    'upcoming','ongoing','canceled','rescheduled',
    'booking_confirmed','booking_rejected','booking_cancelled',
    'training_done','pending_confirm_reminder',
    'session_note_shared'
  ])
);
