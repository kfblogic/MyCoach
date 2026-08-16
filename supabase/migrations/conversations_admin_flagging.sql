-- STATUS: BELUM DI-APPLY (jalankan SETELAH admin_rls_readonly_baseline.sql).
--
-- Sprint 7 rombak panel admin: monitoring chat, read-only plus penandaan.
--
-- Keputusan produknya: admin boleh membaca seluruh percakapan dan menandai yang
-- bermasalah, tapi TIDAK mengirim dan TIDAK menghapus pesan. Aturan itu
-- ditegakkan di database, bukan sekadar dengan tidak menyediakan tombolnya —
-- UI bisa berubah, trigger tidak.
--
-- Bentuk tabelnya bikin ini penting: seluruh thread satu pasangan
-- trainer-customer tersimpan di satu kolom jsonb `messages`. Satu UPDATE yang
-- salah menghapus seluruh riwayat percakapan sekaligus, tanpa jejak.

alter table public.conversations
  add column if not exists flagged_at   timestamptz,
  add column if not exists flagged_by   uuid references auth.users(id),
  add column if not exists flag_reason  text;

comment on column public.conversations.flagged_at is
  'Ditandai admin karena isinya bermasalah. NULL = tidak ditandai.';

create index if not exists conversations_flagged_idx
  on public.conversations (flagged_at desc)
  where flagged_at is not null;

create index if not exists conversations_last_msg_idx
  on public.conversations (last_message_at desc);

-- ── Akses admin ──────────────────────────────────────────────────────────────
-- SELECT sudah diberikan admin_rls_readonly_baseline.sql. Yang ditambahkan di
-- sini hanya UPDATE, dan cakupannya dipersempit trigger di bawah.
drop policy if exists admin_flag_conversations on public.conversations;
create policy admin_flag_conversations on public.conversations
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ── Penegakan read-only ──────────────────────────────────────────────────────
create or replace function public.conversations_admin_flag_only()
returns trigger
language plpgsql
security definer
set search_path = 'public', 'extensions'
as $$
begin
  -- Hanya berlaku untuk admin. Trainer dan customer yang sedang chat tetap
  -- menulis `messages` seperti biasa, dan service_role (trigger push, webhook)
  -- punya auth.uid() null sehingga is_admin() false.
  if (select public.is_admin()) then
    if new.messages is distinct from old.messages then
      raise exception 'Admin tidak boleh mengubah isi percakapan'
        using errcode = 'insufficient_privilege';
    end if;

    -- Penghitung belum-dibaca milik pengguna juga tidak boleh disentuh admin:
    -- membuka percakapan di panel tidak boleh menandainya sudah dibaca bagi
    -- pihak yang sebenarnya belum membacanya.
    if new.unread_for_trainer is distinct from old.unread_for_trainer
       or new.unread_for_customer is distinct from old.unread_for_customer then
      raise exception 'Admin tidak boleh mengubah penanda belum dibaca'
        using errcode = 'insufficient_privilege';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists tg_conversations_admin_flag_only on public.conversations;
create trigger tg_conversations_admin_flag_only
  before update on public.conversations
  for each row execute function public.conversations_admin_flag_only();
