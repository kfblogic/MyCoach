-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql
-- dan admin_audit_log.sql).
--
-- Hak admin menyetujui/menolak KYC. Sengaja dipisah dari
-- admin_rls_write_policies.sql: tabel ini berisi PII (NIK, alamat lengkap,
-- path KTP dan selfie), jadi hak tulisnya dipersempit ke UPDATE saja — admin
-- tidak boleh menyisipkan atau menghapus baris verifikasi milik orang lain.
--
-- Cakupan: KYC hanya berlaku untuk trainer. Alur verifikasi identitas customer
-- dihapus total dari aplikasi, jadi antrean admin memfilter role = 'trainer'.

drop policy if exists admin_review_verifications on public.verifications;
create policy admin_review_verifications on public.verifications
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Antrean admin diurutkan dari yang paling lama menunggu.
create index if not exists verifications_status_idx
  on public.verifications (status, updated_at)
  where status = 'pending';
