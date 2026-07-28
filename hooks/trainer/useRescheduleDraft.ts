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

export type RescheduleDraft = {
  bookingId: string;
  trainerId: string | null;
  serviceCategoryId: string | null;
  sessions: { date: string; time: string }[];
};

export function useRescheduleDraft(onDone?: () => void) {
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

      const { data: b, error } = await supabase
        .from("bookings")
        .select("sessions, customer_id, trainer_id, service_category_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (error || !b) return { ok: false, error: "Tidak bisa memuat data booking." };

      const oldSessions: { date: string; time: string; status?: string }[] = (b.sessions ?? []) as any[];
      if (!oldSessions.length) return { ok: false, error: "Booking ini belum memiliki sesi." };

      let merged: { date: string; time: string; status?: string }[];

      if (newSessions.length === 1 && targetSession) {
        const replacement = newSessions[0];
        merged = oldSessions.map((s) => {
          const sTime = s.time.slice(0, 5);
          if (s.date === targetSession.date && sTime === targetSession.time) {
            return { ...s, date: replacement.date, time: replacement.time, status: "upcoming" as const };
          }
          return s;
        });
      } else {
        const preserved = oldSessions.filter((s) => {
          const st = s.status ?? "";
          return st === "completed" || st === "cancelled" || st === "ongoing";
        });
        const upcomingNew = newSessions.map((s) => ({ date: s.date, time: s.time, status: "upcoming" as const }));
        merged = [...preserved, ...upcomingNew];
      }

      const { error: upErr } = await supabase.from("bookings").update({ sessions: merged }).eq("id", bookingId);
      if (upErr) return { ok: false, error: "Tidak bisa menyimpan perubahan jadwal." };

      await supabase.from("notifications").insert({
        user_id: b.trainer_id,
        role: "trainer",
        type: "rescheduled",
        title: "Jadwal Diubah Customer",
        message: "Customer mengubah jadwal sesi latihan.",
        booking_id: bookingId,
        data: { customer_id: b.customer_id, service_category_id: b.service_category_id, sessions: newSessions },
      });

      await clearDraft();
      onDone?.();
      return { ok: true };
    } finally {
      setConfirming(false);
    }
  }, [reschedDraft, clearDraft, onDone]);

  return { reschedDraft, confirming, loadReschedDraft, clearDraft, confirmReschedule };
}
