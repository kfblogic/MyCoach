-- ============================================================
-- Push Notifications dari SQL (pg_net → Expo Push API)
--
-- Prerequisites:
--   1. Supabase Dashboard → Extensions → aktifkan pg_net
--   2. Jalankan file ini setelah pending_confirmation_auto_cancel.sql
-- ============================================================

-- ── Helper: kirim push ke semua token milik user ─────────────
CREATE OR REPLACE FUNCTION send_expo_push(
  p_user_id  UUID,
  p_title    TEXT,
  p_body     TEXT,
  p_data     JSONB DEFAULT '{}'::JSONB
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  push_token TEXT;
BEGIN
  FOR push_token IN
    SELECT token
    FROM   push_tokens
    WHERE  user_id = p_user_id
  LOOP
    PERFORM net.http_post(
      url     := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
      body    := jsonb_build_object(
        'to',       push_token,
        'title',    p_title,
        'body',     p_body,
        'data',     p_data,
        'sound',    'default',
        'priority', 'high',
        'channelId','default'
      )::text
    );
  END LOOP;
END;
$$;

-- ── Update fungsi utama: tambah push setelah setiap notif ────
CREATE OR REPLACE FUNCTION process_pending_confirmation_sessions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  booking_row  RECORD;
  sess         JSONB;
  sess_dt      TIMESTAMPTZ;
  now_ts       TIMESTAMPTZ := NOW();
  remind_lo    TIMESTAMPTZ := now_ts + INTERVAL '31 minutes';
  remind_hi    TIMESTAMPTZ := now_ts + INTERVAL '90 minutes';
  cancel_by    TIMESTAMPTZ := now_ts + INTERVAL '30 minutes';
  already_sent BOOLEAN;
BEGIN

  FOR booking_row IN
    SELECT id, trainer_id, customer_id, sessions
    FROM   bookings
    WHERE  sessions::text LIKE '%pending_confirmation%'
  LOOP

    FOR sess IN SELECT * FROM jsonb_array_elements(booking_row.sessions)
    LOOP
      CONTINUE WHEN sess->>'status' <> 'pending_confirmation';

      sess_dt := (
        (sess->>'date') || ' ' ||
        LPAD(SPLIT_PART(sess->>'time', ':', 1), 2, '0') || ':' ||
        LPAD(SPLIT_PART(sess->>'time', ':', 2), 2, '0') || ':00'
      )::TIMESTAMP AT TIME ZONE 'Asia/Jakarta';

      -- ── AUTO CANCEL (sesi mulai ≤30 menit, masih pending) ───
      IF sess_dt > now_ts AND sess_dt <= cancel_by THEN

        UPDATE bookings
        SET
          sessions = (
            SELECT jsonb_agg(
              CASE
                WHEN s->>'date'   = sess->>'date'
                 AND s->>'time'   = sess->>'time'
                 AND s->>'status' = 'pending_confirmation'
                THEN s || '{"status":"cancelled","cancelled_reason":"no_trainer_response"}'::jsonb
                ELSE s
              END
            )
            FROM jsonb_array_elements(sessions) AS s
          ),
          updated_at = NOW()
        WHERE id = booking_row.id;

        -- In-app notif customer
        INSERT INTO notifications
          (user_id, role, type, title, message, data, is_read, created_at)
        VALUES (
          booking_row.customer_id, 'customer', 'booking_cancelled',
          'Sesi Dibatalkan Otomatis',
          'Trainer tidak merespons konfirmasi. Sesi dibatalkan otomatis.',
          jsonb_build_object(
            'booking_id',   booking_row.id,
            'session_date', sess->>'date',
            'session_time', sess->>'time',
            'reason',       'auto_cancel_no_trainer_response'
          ),
          false, NOW()
        );

        -- Push ke customer
        PERFORM send_expo_push(
          booking_row.customer_id,
          'Sesi Dibatalkan Otomatis',
          'Trainer tidak merespons dalam waktu 30 menit. Sesi pelatihan dibatalkan.',
          jsonb_build_object('booking_id', booking_row.id, 'type', 'booking_cancelled')
        );

        -- In-app notif trainer
        INSERT INTO notifications
          (user_id, role, type, title, message, data, is_read, created_at)
        VALUES (
          booking_row.trainer_id, 'trainer', 'booking_cancelled',
          'Sesi Dibatalkan — Tidak Ada Respons',
          'Sesi dibatalkan otomatis karena tidak ada konfirmasi.',
          jsonb_build_object(
            'booking_id',   booking_row.id,
            'session_date', sess->>'date',
            'session_time', sess->>'time',
            'reason',       'auto_cancel_no_trainer_response'
          ),
          false, NOW()
        );

        -- Push ke trainer
        PERFORM send_expo_push(
          booking_row.trainer_id,
          'Sesi Dibatalkan Otomatis',
          'Sesi ' || (sess->>'date') || ' pukul ' || (sess->>'time') || ' dibatalkan karena tidak ada konfirmasi.',
          jsonb_build_object('booking_id', booking_row.id, 'type', 'booking_cancelled')
        );

        CONTINUE;
      END IF;

      -- ── REMINDER (sesi 31–90 menit lagi, belum pernah kirim) ─
      IF sess_dt >= remind_lo AND sess_dt <= remind_hi THEN

        SELECT EXISTS (
          SELECT 1
          FROM   notifications
          WHERE  user_id = booking_row.trainer_id
            AND  type    = 'pending_confirm_reminder'
            AND  data->>'booking_id'   = booking_row.id::text
            AND  data->>'session_date' = sess->>'date'
            AND  data->>'session_time' = sess->>'time'
        ) INTO already_sent;

        IF NOT already_sent THEN

          -- In-app notif trainer
          INSERT INTO notifications
            (user_id, role, type, title, message, data, is_read, created_at)
          VALUES (
            booking_row.trainer_id, 'trainer', 'pending_confirm_reminder',
            'Konfirmasi Diperlukan — Sesi Segera',
            'Sesi latihan dimulai kurang dari 90 menit. Konfirmasi atau tolak sekarang. Tanpa respons dalam 30 menit sebelum jadwal, sesi dibatalkan otomatis.',
            jsonb_build_object(
              'booking_id',     booking_row.id,
              'session_date',   sess->>'date',
              'session_time',   sess->>'time',
              'customer_id',    booking_row.customer_id,
              'auto_cancel_at', (sess_dt - INTERVAL '30 minutes')::text
            ),
            false, NOW()
          );

          -- Push ke trainer
          PERFORM send_expo_push(
            booking_row.trainer_id,
            '⚡ Konfirmasi Booking Diperlukan',
            'Sesi ' || (sess->>'date') || ' pukul ' || (sess->>'time') || ' — konfirmasi sekarang atau akan dibatalkan otomatis.',
            jsonb_build_object(
              'booking_id',   booking_row.id,
              'session_date', sess->>'date',
              'session_time', sess->>'time',
              'type',         'pending_confirm_reminder',
              'navigate_to',  'trainer_calendar'
            )
          );

        END IF;
      END IF;

    END LOOP;
  END LOOP;

END;
$$;
