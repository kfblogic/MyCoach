-- ============================================================
-- Session Plans (trainer) — sudah di-apply via Supabase MCP.
-- File ini cuma catatan repo, tidak perlu dijalankan manual lagi.
--
-- Dipakai: app/trainer/schedule/AddSessionPlanModal.tsx,
-- lib/trainer/sessionPlanActions.ts.
-- Figma "Add Session Plan.png" — 1 catatan teks bebas per sesi booking,
-- bukan exercises/sets/reps terstruktur.
-- ============================================================

CREATE TABLE IF NOT EXISTS session_plans (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  session_time TEXT NOT NULL,
  plan_text TEXT NOT NULL DEFAULT '',
  trainer_id UUID,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (booking_id, session_date, session_time)
);
ALTER TABLE session_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Trainer can insert/update session_plans" ON session_plans FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Everyone can read session_plans" ON session_plans FOR SELECT USING (true);
