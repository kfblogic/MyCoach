// hooks/trainer/useRescheduleDraft.ts
// Shared logic reschedule draft (AsyncStorage RESCHEDULE_SESSIONS_KEY) — dipakai
// app/trainer/history/index.tsx (via SessionDetailModal) & app/trainer/schedule/index.tsx.
// Draft ditulis oleh /customer/booking/calendarsessions?mode=reschedule (dipakai bareng
// customer & trainer), lalu dikonfirmasi di sini (langsung update bookings.sessions,
// tanpa state "pending" terpisah di DB).

import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { RESCHEDULE_SESSIONS_KEY } from "@lib/bookingStorageKeys";
import { logErrorToServer } from "@lib/errorLogger";

export type RescheduleDraft = {
  bookingId: string;
  trainerId: string | null;
  serviceCategoryId: string | null;
  /** Sesi asal yang akan diganti; ikut disimpan supaya tidak bergantung pada
   *  state layar yang bisa hilang saat layarnya di-mount ulang. */
  targetDate: string | null;
  targetTime: string | null;
  sessions: { date: string; time: string }[];
};

type Initiator = "trainer" | "customer";

/**
 * @param initiatedBy siapa yang mengubah jadwal. Menentukan status sesi setelah
 * perubahan dan siapa yang diberi notifikasi:
 *  - "trainer"  -> sesi jadi `upcoming` (trainer memang pihak yang mengonfirmasi),
 *                  customer yang diberi tahu.
 *  - "customer" -> sesi kembali ke `pending_confirmation` supaya trainer
 *                  mengonfirmasi ulang jam barunya, trainer yang diberi tahu.
 * Sebelumnya hook ini selalu menulis `upcoming` dan selalu menotifikasi trainer
 * dengan judul "Jadwal Diubah Customer" — salah untuk reschedule yang justru
 * dilakukan trainer, dan melewati aturan konfirmasi trainer untuk yang dilakukan
 * customer.
 */
export function useRescheduleDraft(onDone?: () => void, initiatedBy: Initiator = "trainer") {
  const [reschedDraft, setReschedDraft] = useState<RescheduleDraft | null>(null);
  const [confirming, setConfirming] = useState(false);

  const loadReschedDraft = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(RESCHEDULE_SESSIONS_KEY);
      if (!raw) { setReschedDraft(null); return; }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.bookingId && Array.isArray(parsed.sessions)) {
        setReschedDraft({
          bookingId: String(parsed.bookingId),
          trainerId: parsed.trainerId ?? null,
          serviceCategoryId: parsed.serviceCategoryId ?? null,
          targetDate: parsed.targetDate ?? null,
          targetTime: parsed.targetTime ?? null,
          sessions: parsed.sessions,
        });
      } else {
        setReschedDraft(null);
      }
    } catch {
      setReschedDraft(null);
    }
  }, []);

  // Draft ditulis oleh layar pemilihan jadwal yang di-push di atas layar ini, jadi
  // pembacaan harus terjadi setiap kali layar kembali fokus — bukan sekali saat mount.
  useFocusEffect(useCallback(() => { loadReschedDraft(); }, [loadReschedDraft]));

  const clearDraft = useCallback(async () => {
    await AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY);
    setReschedDraft(null);
  }, []);

  /** targetSession: kalau reschedule 1 sesi presisi (klik dari kartu sesi tertentu). */
  const confirmReschedule = useCallback(async (targetSession?: { date: string; time: string }) => {
    if (!reschedDraft) return { ok: false, error: "Tidak ada draft reschedule." };
    setConfirming(true);
    try {
      const { bookingId, sessions: newSessions } = reschedDraft;

      // Aturan (lead time, sesi belum berjalan, siapa yang berhak) ditegakkan di
      // server lewat RPC. Sebelumnya klien meng-UPDATE bookings.sessions langsung
      // sehingga semua aturan itu hanya ada di UI dan bisa dilewati.
      if (!targetSession) {
        return { ok: false, error: "Sesi yang mau diubah tidak diketahui." };
      }
      const replacement = newSessions[0];
      if (!replacement) {
        return { ok: false, error: "Jadwal baru belum dipilih." };
      }

      const { error: rpcErr } = await supabase.rpc("reschedule_booking_session", {
        p_booking_id: bookingId,
        p_old_date: targetSession.date,
        p_old_time: targetSession.time,
        p_new_date: replacement.date,
        p_new_time: replacement.time,
      });

      if (rpcErr) {
        await logErrorToServer({ error: rpcErr, tag: "useRescheduleDraft:rpc" });
        return { ok: false, error: rpcErr.message || "Tidak bisa menyimpan perubahan jadwal." };
      }

      await clearDraft();
      onDone?.();
      return { ok: true };
    } finally {
      setConfirming(false);
    }
  }, [reschedDraft, clearDraft, onDone, initiatedBy]);

  return { reschedDraft, confirming, loadReschedDraft, clearDraft, confirmReschedule };
}
