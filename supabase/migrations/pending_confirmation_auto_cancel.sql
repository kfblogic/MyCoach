  -- ============================================================
  -- Auto-cancel & reminder for pending_confirmation sessions
  --
  -- Logic:
  --   T-60min → kirim notif ke trainer ("konfirmasi dalam 30 mnt")
  --   T-30min → jika masih pending_confirmation → auto cancel + notif customer
  --
  -- Prerequisites:
  --   1. Enable pg_cron di Supabase Dashboard → Extensions → pg_cron
  --   2. Jalankan SQL ini di SQL Editor (sebagai postgres/superuser)
  -- ============================================================

  -- ── Step 1: Buat fungsi ──────────────────────────────────────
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
    -- Reminder: kirim 1x jika sesi 31–90 menit dari sekarang (lebar agar tidak miss)
    remind_lo    TIMESTAMPTZ := now_ts + INTERVAL '31 minutes';
    remind_hi    TIMESTAMPTZ := now_ts + INTERVAL '90 minutes';
    -- Auto-cancel: sesi mulai dalam ≤30 menit dan masih pending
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

        -- Parse session datetime — gunakan AT TIME ZONE agar konsisten
        sess_dt := (
          (sess->>'date') || ' ' ||
          LPAD(SPLIT_PART(sess->>'time', ':', 1), 2, '0') || ':' ||
          LPAD(SPLIT_PART(sess->>'time', ':', 2), 2, '0') || ':00'
        )::TIMESTAMP AT TIME ZONE 'Asia/Jakarta';

        -- ── AUTO CANCEL (T-30 menit) ─────────────────────────────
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

          -- Notif ke customer
          INSERT INTO notifications
            (user_id, role, type, title, message, data, is_read, created_at)
          VALUES (
            booking_row.customer_id,
            'customer',
            'booking_cancelled',
            'Sesi Dibatalkan Otomatis',
            'Trainer tidak merespons konfirmasi. Sesi dibatalkan otomatis.',
            jsonb_build_object(
              'booking_id',  booking_row.id,
              'session_date', sess->>'date',
              'session_time', sess->>'time',
              'reason',       'auto_cancel_no_trainer_response'
            ),
            false,
            NOW()
          );

          -- Notif ke trainer (informasi, bukan aksi)
          INSERT INTO notifications
            (user_id, role, type, title, message, data, is_read, created_at)
          VALUES (
            booking_row.trainer_id,
            'trainer',
            'booking_cancelled',
            'Sesi Dibatalkan — Tidak Ada Respons',
            'Sesi dibatalkan otomatis karena tidak ada konfirmasi dalam waktu yang ditentukan.',
            jsonb_build_object(
              'booking_id',  booking_row.id,
              'session_date', sess->>'date',
              'session_time', sess->>'time',
              'reason',       'auto_cancel_no_trainer_response'
            ),
            false,
            NOW()
          );

          CONTINUE;
        END IF;

        -- ── REMINDER NOTIF (T-31..90 menit) — kirim 1x jika belum pernah ──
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
            INSERT INTO notifications
              (user_id, role, type, title, message, data, is_read, created_at)
            VALUES (
              booking_row.trainer_id,
              'trainer',
              'pending_confirm_reminder',
              'Konfirmasi Diperlukan — 1 Jam Lagi',
              'Sesi latihan dimulai dalam 1 jam. Konfirmasi atau tolak sekarang. Jika tidak ada respons dalam 30 menit, sesi akan dibatalkan otomatis.',
              jsonb_build_object(
                'booking_id',     booking_row.id,
                'session_date',   sess->>'date',
                'session_time',   sess->>'time',
                'customer_id',    booking_row.customer_id,
                'auto_cancel_at', (sess_dt - INTERVAL '30 minutes')::text
              ),
              false,
              NOW()
            );
          END IF;

        END IF;

      END LOOP;
    END LOOP;

  END;
  $$;

  -- ── Step 2: Extend type check constraint ─────────────────────
  -- Drop lama, tambah semua tipe baru yang digunakan aplikasi
  ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
    type IN (
      'upcoming',
      'ongoing',
      'canceled',
      'rescheduled',
      'booking_confirmed',
      'booking_rejected',
      'booking_cancelled',
      'training_done',
      'pending_confirm_reminder'
    )
  );

  -- ── Step 4: Jadwalkan setiap menit ───────────────────────────
  -- Hapus jadwal lama jika ada, lalu buat ulang
  SELECT cron.unschedule('process-pending-confirmations')
  FROM   cron.job
  WHERE  jobname = 'process-pending-confirmations';

  SELECT cron.schedule(
    'process-pending-confirmations',
    '* * * * *',   -- setiap menit
    'SELECT process_pending_confirmation_sessions()'
  );

  -- ── Cek jadwal aktif ─────────────────────────────────────────
  -- SELECT * FROM cron.job;

  -- ── Debug: cek apakah sess_dt masuk window ───────────────────
  -- Ganti '2026-06-01' dan '22:47' dengan nilai aktual
  /*
  SELECT
    NOW()                                                            AS now_ts,
    ('2026-06-01 22:47:00')::TIMESTAMP AT TIME ZONE 'Asia/Jakarta'  AS sess_dt,
    NOW() + INTERVAL '31 minutes'                                   AS remind_lo,
    NOW() + INTERVAL '90 minutes'                                   AS remind_hi,
    NOW() + INTERVAL '30 minutes'                                   AS cancel_by,
    (('2026-06-01 22:47:00')::TIMESTAMP AT TIME ZONE 'Asia/Jakarta') >= (NOW() + INTERVAL '31 minutes')  AS in_remind_lo,
    (('2026-06-01 22:47:00')::TIMESTAMP AT TIME ZONE 'Asia/Jakarta') <= (NOW() + INTERVAL '90 minutes')  AS in_remind_hi;
  */

  -- ── Hapus jadwal (jika perlu) ─────────────────────────────────
  -- SELECT cron.unschedule('process-pending-confirmations');

  -- ── Hapus jadwal (jika perlu) ─────────────────────────────────
  -- SELECT cron.unschedule('process-pending-confirmations');
