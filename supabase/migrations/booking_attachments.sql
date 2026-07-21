-- ============================================================
-- Booking Attachments (trainer) — sudah di-apply via Supabase MCP.
-- File ini cuma catatan repo, tidak perlu dijalankan manual lagi.
--
-- Foto manual yang di-upload trainer di luar flow Finish Session
-- (training_session_reports.photo_path tetap sumber utama foto per-sesi;
-- tabel ini cuma tambahan foto bebas per booking).
-- Dipakai: components/trainer/SessionAttachmentsModal.tsx,
-- lib/trainer/bookingAttachmentActions.ts.
-- ============================================================

CREATE TABLE IF NOT EXISTS booking_attachments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  trainer_id UUID,
  storage_path TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE booking_attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Trainer can insert/delete booking_attachments" ON booking_attachments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Everyone can read booking_attachments" ON booking_attachments FOR SELECT USING (true);
