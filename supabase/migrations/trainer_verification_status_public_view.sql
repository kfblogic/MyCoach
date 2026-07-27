-- Sudah di-apply ke project MyCoach lewat Supabase MCP (28 Jul 2026).
--
-- Customer perlu tahu trainer mana yang sudah `approved` untuk memfilter daftar coach,
-- tapi RLS tabel `verifications` sengaja hanya owner (`va_owner_all`) + admin karena
-- tabel itu berisi data KTP/PII. Akibatnya query customer selalu balik 0 baris dan
-- hooks/trainer/useTrainerRealtime.ts melewati filter approved sepenuhnya (fail-open),
-- sehingga trainer yang belum diverifikasi ikut tampil.
--
-- View ini hanya mengekspos (user_id, status) dan berjalan dengan privilege owner
-- (security_invoker = off), jadi customer bisa membacanya tanpa membuka kolom PII.
create or replace view public.trainer_verification_status as
  select user_id, status from public.verifications;

grant select on public.trainer_verification_status to authenticated, anon;
