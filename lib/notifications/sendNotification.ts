// lib/notifications/sendNotification.ts
// Kirim notifikasi in-app ke user lain. Client TIDAK boleh insert ke tabel `notifications`
// langsung (policy insert dicabut); RPC `send_notification` memastikan pengirim & penerima
// terkait booking, membatasi tipe, dan menentukan `role` penerima di server.
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export type ClientNotificationType =
  | "booking_cancelled"
  | "booking_confirmed"
  | "booking_rejected"
  | "booking_updated"
  | "canceled"
  | "rescheduled"
  | "session_note_shared"
  | "upcoming";

export async function sendNotification(opts: {
  userId: string;
  type: ClientNotificationType;
  title: string;
  message?: string | null;
  bookingId?: string | null;
  data?: Record<string, unknown>;
}): Promise<{ error: any }> {
  const { error } = await supabase.rpc("send_notification", {
    p_user_id: opts.userId,
    p_type: opts.type,
    p_title: opts.title,
    p_message: opts.message ?? null,
    p_booking_id: opts.bookingId ?? null,
    p_data: opts.data ?? {},
  });
  if (error) logErrorToServer({ error, tag: `sendNotification:${opts.type}` });
  return { error };
}
