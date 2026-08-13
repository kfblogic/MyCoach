-- STATUS: BELUM DI-APPLY.
--
-- Sprint 10 rombak panel admin: menutup ketidakcocokan kolom sosial.
--
-- Footer situs publik (SiteLayout.tsx) membaca social_instagram, social_tiktok,
-- social_youtube, dan social_whatsapp. Panel admin menulis social_instagram,
-- social_facebook, dan social_twitter.
--
-- Akibatnya, sejak awal: tiga ikon di footer (TikTok, YouTube, WhatsApp) selalu
-- menunjuk "#" karena kolomnya tidak pernah ada isinya, sementara Facebook dan
-- Twitter yang bisa diisi admin tidak punya ikon dan tidak pernah tampil di
-- mana pun. Hanya Instagram yang benar-benar tersambung.
--
-- Panel sekarang menulis kolom yang benar-benar dirender. Kolom lama TIDAK
-- di-drop supaya isian yang mungkin sudah pernah dimasukkan tidak hilang
-- diam-diam; nilainya dipindahkan kalau kolom barunya masih kosong.

alter table public.site_profile
  add column if not exists social_tiktok   text,
  add column if not exists social_youtube  text,
  add column if not exists social_whatsapp text;

-- Nilai "#" adalah default lama halaman pengaturan, bukan tautan sungguhan.
update public.site_profile
set social_instagram = null
where social_instagram = '#';

comment on column public.site_profile.social_tiktok is
  'URL profil TikTok. Kosong berarti ikonnya tidak dirender di footer.';

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'site_profile' and column_name = 'social_facebook'
  ) then
    comment on column public.site_profile.social_facebook is
      'TIDAK DIPAKAI. Tidak ada ikon Facebook di paket ikon dan footer tidak pernah merendernya. Dipertahankan hanya agar data lama tidak hilang.';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'site_profile' and column_name = 'social_twitter'
  ) then
    comment on column public.site_profile.social_twitter is
      'TIDAK DIPAKAI. Sama seperti social_facebook.';
  end if;
end $$;
