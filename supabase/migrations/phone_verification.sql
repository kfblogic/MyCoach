-- Verifikasi nomor WhatsApp saat signup (customer & trainer).
--
-- Kode OTP TIDAK pernah disimpan apa adanya: yang tersimpan hash-nya, sama
-- polanya dengan PIN. Tabel ini juga yang menahan rate limit — client tidak
-- boleh menulis ke sini sama sekali, semua lewat edge function service-role.

create extension if not exists pgcrypto;

create table if not exists public.phone_verifications (
  id uuid primary key default gen_random_uuid(),
  -- E.164 tanpa "+" (mis. 6281234567890)
  phone text not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  verified_at timestamptz,
  -- diisi saat OTP dipakai untuk menyelesaikan signup
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists phone_verifications_phone_idx
  on public.phone_verifications (phone, created_at desc);

alter table public.phone_verifications enable row level security;
-- Tidak ada policy: hanya service role (edge function) yang boleh menyentuhnya.

-- Nomor yang sudah terverifikasi disimpan di profil supaya tidak perlu
-- verifikasi ulang tiap kali.
alter table public.profiles
  add column if not exists phone_verified_at timestamptz;
