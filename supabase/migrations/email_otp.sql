-- OTP email milik aplikasi sendiri (dipakai reset PIN customer & trainer).
--
-- Kenapa tidak memakai supabase.auth.signInWithOtp seperti sebelumnya: email
-- yang terkirim mengikuti template "Magic Link" bawaan Supabase, isinya TAUTAN,
-- bukan 6 digit kode — terbukti saat pengujian di device (subjek "Your Magic
-- Link", isi "Follow this link to login"). Akibatnya layar Forgot PIN yang
-- meminta 6 digit tidak pernah bisa diselesaikan. Dengan tabel + edge function
-- sendiri, isi email sepenuhnya kita yang tentukan.

create extension if not exists pgcrypto;

create table if not exists public.email_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- 'pin_reset' untuk saat ini; kolomnya ada supaya tidak perlu tabel baru
  -- kalau nanti ada alur OTP email lain.
  purpose text not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists email_otps_lookup_idx
  on public.email_otps (user_id, purpose, created_at desc);

alter table public.email_otps enable row level security;
-- Tanpa policy: hanya service role (edge function) yang boleh menyentuhnya.
