-- Sudah di-apply ke project MyCoach lewat Supabase MCP (28 Jul 2026).
--
-- Konfirmasi "selesai pelatihan" oleh customer dilakukan PER SESI (app/customer/feedback/index.tsx
-- meng-update satu entri bookings.sessions berdasarkan tanggal+jam), tapi tabel feedback tidak
-- menyimpan sesi mana. Akibatnya pengecekan "sudah pernah kirim feedback?" hanya per booking,
-- dan sesi ke-2 dst tidak pernah bisa dikonfirmasi — nyangkut di waiting_customer_confirm
-- sehingga booking multi-sesi tidak pernah completed.
alter table public.training_feedbacks
  add column if not exists session_date date,
  add column if not exists session_time text;

-- Baris lama (tanpa sesi) dipetakan ke sesi pertama booking-nya supaya tidak memblokir sesi lain.
update public.training_feedbacks f
set session_date = (b.sessions->0->>'date')::date,
    session_time = left(b.sessions->0->>'time', 5)
from public.bookings b
where b.id = f.booking_id
  and f.session_date is null
  and jsonb_array_length(b.sessions) > 0;

create unique index if not exists training_feedbacks_booking_session_customer_key
  on public.training_feedbacks (booking_id, session_date, session_time, customer_id);
