import { sendNotification } from "@lib/notifications/sendNotification";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

/* Dipakai app/trainer/training-finish/ShareNotesModal.tsx. */

export type ShareNoteEntry = { customerId: string; noteText: string };

export async function shareSessionNotes(
  bookingId: string,
  sessionDate: string,
  sessionTime: string,
  trainerId: string,
  entries: ShareNoteEntry[]
) {
  const rows = entries
    .filter((e) => e.noteText.trim().length > 0)
    .map((e) => ({
      booking_id: bookingId,
      session_date: sessionDate,
      session_time: sessionTime,
      customer_id: e.customerId,
      trainer_id: trainerId,
      note_text: e.noteText.trim(),
      shared_at: new Date().toISOString(),
    }));
  if (!rows.length) return;

  const { error } = await supabase
    .from("session_notes")
    .upsert(rows, { onConflict: "booking_id,session_date,session_time,customer_id" });
  if (error) throw error;

  // Catatan sudah tersimpan; kegagalan notifikasi tidak boleh menggagalkan share,
  // tapi juga tidak boleh hilang tanpa jejak (dulu di-swallow diam-diam sehingga
  // pelanggaran CHECK constraint `notifications_type_check` tidak pernah ketahuan).
  await Promise.all(
    rows.map(async (r) => {
      const { error: notifErr } = await sendNotification({
        userId: r.customer_id,
        type: "session_note_shared",
        title: "Catatan Sesi Dibagikan",
        message: "Trainer membagikan catatan untuk sesi latihanmu.",
        data: { booking_id: bookingId, session_date: sessionDate, session_time: sessionTime },
        bookingId: bookingId,
      });
      if (notifErr) {
        logErrorToServer({ error: notifErr, tag: "shareSessionNotes:insertNotification" });
      }
    })
  );
}
