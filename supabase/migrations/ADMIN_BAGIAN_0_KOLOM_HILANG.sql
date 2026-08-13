-- =============================================================================
-- PANEL ADMIN MYCOACH — BAGIAN 0 DARI 7: KOLOM YANG SUDAH DIPAKAI TAPI HILANG
-- =============================================================================
-- Jalankan berkas ini PALING DULU, sebelum BAGIAN 1.
--
-- Isinya bukan fitur baru. Ini dua kolom yang sudah dirujuk kode aplikasi yang
-- berjalan hari ini, tapi tidak pernah sampai ke database — ditemukan dengan
-- membandingkan setiap `select` di kedua repo terhadap database asli
-- (`node scripts/schema-parity.mjs` di Web-MyCoach).
--
-- Akibat keduanya nyata dan sedang berlangsung:
--
--   1. customer.locations       — "Saved Address" customer selalu kosong dan
--                                 alamat yang disimpan tidak pernah tersimpan.
--
--   2. payment_settings.topup_service_fee
--                               — ini yang paling merugikan. Aplikasi memilih
--                                 tax, service_fee, DAN topup_service_fee dalam
--                                 satu permintaan. Satu kolom hilang membuat
--                                 SELURUH permintaan ditolak, jadi checkout
--                                 diam-diam memakai pajak 3,7% dan biaya layanan
--                                 Rp22.000 bawaan kode — bukan angka yang diatur
--                                 admin. Admin mengubah tarif, customer tidak
--                                 pernah melihat perubahannya.
--
-- Aman diulang, dan additive: tidak ada kolom atau data yang dihapus.
-- =============================================================================

-- 1. Alamat tersimpan customer -----------------------------------------------
-- Dipakai hooks/customer/useCustomerLocations.ts dan
-- components/customer/CustomerAddressForm.tsx. Bentuknya array objek alamat.
alter table public.customer
  add column if not exists locations jsonb not null default '[]'::jsonb;

comment on column public.customer.locations is
  'Alamat tersimpan customer. Array objek {name, address, latitude, longitude, ...}. Lokasi latihan AKTIF tetap di AsyncStorage perangkat.';


-- 2. Biaya layanan top up poin -----------------------------------------------
-- Terpisah dari service_fee booking: top up nominal kecil tidak masuk akal
-- dikenai biaya booking penuh.
alter table public.payment_settings
  add column if not exists topup_service_fee numeric not null default 2000;

comment on column public.payment_settings.topup_service_fee is
  'Biaya layanan top up poin dalam rupiah. Terpisah dari service_fee booking.';


-- 3. Pastikan ada satu baris untuk diedit admin -------------------------------
-- Halaman /settings/fees membaca baris terakhir. Kalau tabelnya kosong, admin
-- tidak punya apa pun untuk diubah dan aplikasi selamanya memakai bawaan kode.
insert into public.payment_settings (tax, service_fee, topup_service_fee)
select 0.037, 22000, 2000
where not exists (select 1 from public.payment_settings);


-- 4. Laporan ------------------------------------------------------------------
do $mig$
declare
  v_loc  boolean;
  v_fee  boolean;
  v_rows integer;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'customer' and column_name = 'locations'
  ) into v_loc;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'payment_settings'
      and column_name = 'topup_service_fee'
  ) into v_fee;

  select count(*) into v_rows from public.payment_settings;

  raise notice 'customer.locations ada: %', v_loc;
  raise notice 'payment_settings.topup_service_fee ada: %', v_fee;
  raise notice 'baris payment_settings: %', v_rows;
end $mig$;
