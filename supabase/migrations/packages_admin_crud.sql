-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Sprint 6 rombak panel admin: area keuangan.
--
-- `packages` (katalog paket sesi) selama ini hanya bisa diubah lewat SQL, dan
-- tabel-tabel uang yang paling sering dibuka admin tidak punya index untuk
-- urutan yang benar-benar dipakai halamannya.

-- ── Katalog paket ────────────────────────────────────────────────────────────
drop policy if exists admin_manage_packages on public.packages;
create policy admin_manage_packages on public.packages
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ── Index untuk halaman admin ────────────────────────────────────────────────
-- Semua halaman keuangan mengurutkan created_at desc dan memfilter status;
-- tanpa index ini setiap pembukaan halaman melakukan seq scan penuh.
create index if not exists payments_created_idx
  on public.payments (created_at desc);

create index if not exists payments_status_idx
  on public.payments (status);

create index if not exists customer_package_session_customer_idx
  on public.customer_package_session (customer_id, is_active);

create index if not exists trainer_withdraw_requests_status_idx
  on public.trainer_withdraw_requests (status, created_at desc);

create index if not exists customer_points_history_customer_idx
  on public.customer_points_history (customer_id, created_at desc);

create index if not exists trainer_points_history_trainer_idx
  on public.trainer_points_history (trainer_id, created_at desc);

-- ── Catatan soal payment_settings.tax ────────────────────────────────────────
-- Nilainya dibaca aplikasi lewat guard `taxRate > 1 ? taxRate / 100 : taxRate`
-- (hooks/customer/usePaymentSettings.ts). Artinya 0.037 dan 3.7 sama-sama
-- berarti 3,7%, tapi nilai 1 berarti 100% — bukan 1%. Panel admin sekarang
-- selalu menyimpan bentuk pecahan (persen dibagi 100) supaya tidak ada nilai
-- yang jatuh di sisi ambigu itu.
comment on column public.payment_settings.tax is
  'Tarif pajak sebagai pecahan, mis. 0.037 untuk 3,7%. Aplikasi menoleransi bentuk persen (>1) demi data lama, tapi nilai baru dari panel admin selalu pecahan.';
