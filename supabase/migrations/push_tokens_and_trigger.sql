-- ============================================================
-- 1. Tabel push_tokens: menyimpan Expo Push Token per device
-- ============================================================
CREATE TABLE IF NOT EXISTS push_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT DEFAULT 'unknown',  -- 'android' | 'ios'
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, token)
);

-- Enable RLS
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

-- User bisa manage token miliknya sendiri
CREATE POLICY "Users can manage own tokens"
  ON push_tokens FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- 2. Enable pg_net extension (untuk HTTP calls dari trigger)
--    Supabase sudah punya ini built-in, tapi perlu di-enable
-- ============================================================
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- ============================================================
-- 3. Function + Trigger: otomatis panggil edge function
--    saat conversations di-UPDATE (pesan baru masuk)
-- ============================================================

-- Ganti URL di bawah dengan Supabase project URL kamu
-- Format: https://<project-ref>.supabase.co/functions/v1/push-chat-notification

CREATE OR REPLACE FUNCTION notify_chat_push()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Hanya trigger jika ada pesan baru (last_message berubah)
  IF NEW.last_message IS DISTINCT FROM OLD.last_message
     AND NEW.last_sender_id IS NOT NULL THEN

    -- pg_net: net.http_post(url, body, params, headers, timeout_ms)
    PERFORM net.http_post(
      'https://udarzatkwekcxrzekbkn.supabase.co/functions/v1/push-chat-notification',
      jsonb_build_object(
        'conversation_id', NEW.id,
        'trainer_id', NEW.trainer_id,
        'customer_id', NEW.customer_id,
        'last_sender_id', NEW.last_sender_id,
        'last_message', NEW.last_message,
        'unread_for_trainer', NEW.unread_for_trainer,
        'unread_for_customer', NEW.unread_for_customer
      ),
      '{}'::jsonb,
      jsonb_build_object(
        'Content-Type', 'application/json'
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Pasang trigger
DROP TRIGGER IF EXISTS trg_chat_push ON conversations;
CREATE TRIGGER trg_chat_push
  AFTER UPDATE ON conversations
  FOR EACH ROW
  EXECUTE FUNCTION notify_chat_push();
