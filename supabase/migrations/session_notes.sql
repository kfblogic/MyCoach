-- ============================================================
-- Session Notes (Share a Notes) — sudah di-apply via Supabase MCP.
-- File ini cuma catatan repo, tidak perlu dijalankan manual lagi.
--
-- Dipakai: app/trainer/training-finish/ShareNotesModal.tsx,
-- lib/trainer/sessionNotesActions.ts. Ditampilkan setelah trainer submit
-- Finish Session (Figma "Share a Notes Single/Couple" — "SESSION COMPLETED").
-- ============================================================

CREATE TABLE IF NOT EXISTS session_notes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  session_time TEXT NOT NULL,
  customer_id UUID NOT NULL,
  trainer_id UUID,
  note_text TEXT NOT NULL DEFAULT '',
  shared_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (booking_id, session_date, session_time, customer_id)
);
ALTER TABLE session_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Trainer can insert/update session_notes" ON session_notes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Everyone can read session_notes" ON session_notes FOR SELECT USING (true);
