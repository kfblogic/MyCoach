-- ============================================================
-- Health Assessment rebuild (Figma "Health Assesment*.png") — sudah
-- di-apply via Supabase MCP. File ini cuma catatan repo, tidak perlu
-- dijalankan manual lagi.
--
-- customer_health_profiles.parq_data & .lifestyle_data TIDAK diubah
-- skema (tetap jsonb) tapi SHAPE-nya diganti total (lihat
-- CustomerHealthModal.tsx) — dari array {question,answer} lama jadi
-- object terstruktur baru sesuai Figma (chip-based). Aman karena 0
-- baris data lama saat migration ini dibuat.
-- ============================================================

ALTER TABLE customer_health_profiles
  ADD COLUMN IF NOT EXISTS goals_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS body_measurement_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS physical_data JSONB NOT NULL DEFAULT '{}'::jsonb;
