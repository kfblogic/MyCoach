-- ============================================================
-- Notifikasi realtime ke trainer saat customer baru bikin booking
--
-- Trigger di level tabel `bookings` (AFTER INSERT) supaya jalan di
-- SEMUA jalur pembuatan booking (insert langsung dari booking/index.tsx
-- maupun RPC consume_package_session_and_create_booking), tanpa perlu
-- ubah kode client. Reuse send_expo_push() dari push_notifications_from_sql.sql
-- (harus sudah di-apply duluan - butuh pg_net).
-- ============================================================

-- notifications.type punya CHECK constraint whitelist - tanpa ini INSERT di
-- trigger bakal gagal dan bikin SELURUH transaksi booking ikut rollback
-- (persis kejadian ini pas live test: "Gagal membuat booking" generic error,
-- akar masalahnya notifications_type_check nolak 'new_booking_request').
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type = ANY (ARRAY[
    'upcoming'::text, 'ongoing'::text, 'canceled'::text, 'rescheduled'::text,
    'booking_confirmed'::text, 'booking_rejected'::text, 'booking_cancelled'::text,
    'training_done'::text, 'pending_confirm_reminder'::text, 'session_note_shared'::text,
    'booking_updated'::text, 'new_booking_request'::text
  ]));

CREATE OR REPLACE FUNCTION notify_trainer_new_booking()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  customer_name TEXT;
  first_session JSONB;
  category_name TEXT;
BEGIN
  SELECT full_name INTO customer_name FROM profiles WHERE id = NEW.customer_id;
  first_session := NEW.sessions -> 0;
  -- Tanpa ini `data.service_category_name` kosong dan layar Notification trainer
  -- jatuh ke teks cadangan "Personal Coaching" — jadi kategori yang tampil salah
  -- untuk semua booking (terlihat saat uji: booking Fitness tertulis
  -- "Personal Coaching").
  SELECT name INTO category_name
  FROM service_categories
  WHERE id = NEW.service_category_id;

  INSERT INTO notifications
    (user_id, role, type, title, message, booking_id, data, is_read, created_at)
  VALUES (
    NEW.trainer_id, 'trainer', 'new_booking_request',
    'Booking Baru dari ' || COALESCE(customer_name, 'Customer'),
    'Sesi ' || COALESCE(first_session ->> 'date', '-') || ' pukul ' ||
      COALESCE(first_session ->> 'time', '-') || ' menunggu konfirmasi kamu.',
    NEW.id,
    jsonb_build_object(
      'booking_id', NEW.id,
      'customer_id', NEW.customer_id,
      'customer_name', customer_name,
      'service_category_name', category_name,
      'sessions', NEW.sessions
    ),
    false, NOW()
  );

  PERFORM send_expo_push(
    NEW.trainer_id,
    'Booking Baru!',
    COALESCE(customer_name, 'Seorang customer') || ' baru saja booking sesi denganmu.',
    jsonb_build_object('booking_id', NEW.id, 'type', 'new_booking_request')
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_trainer_new_booking ON bookings;
CREATE TRIGGER trg_notify_trainer_new_booking
AFTER INSERT ON bookings
FOR EACH ROW
EXECUTE FUNCTION notify_trainer_new_booking();
