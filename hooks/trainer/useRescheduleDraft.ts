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

      const statusAfter = initiatedBy === "customer" ? "pending_confirmation" : "upcoming";
      const oldSessions: { date: string; time: string; status?: string }[] = (b.sessions ?? []) as any[];
      if (!oldSessions.length) return { ok: false, error: "Booking ini belum memiliki sesi." };

      let merged: { date: string; time: string; status?: string }[];

      if (newSessions.length === 1 && targetSession) {
        const replacement = newSessions[0];
        merged = oldSessions.map((s) => {
          const sTime = s.time.slice(0, 5);
          if (s.date === targetSession.date && sTime === targetSession.time) {
            return { ...s, date: replacement.date, time: replacement.time, status: statusAfter };
          }
          return s;
        });
      } else {
        const preserved = oldSessions.filter((s) => {
          const st = s.status ?? "";
          return st === "completed" || st === "cancelled" || st === "ongoing";
        });
        const upcomingNew = newSessions.map((s) => ({ date: s.date, time: s.time, status: statusAfter }));
        merged = [...preserved, ...upcomingNew];
      }

      const { error: upErr } = await supabase.from("bookings").update({ sessions: merged }).eq("id", bookingId);
      if (upErr) return { ok: false, error: "Tidak bisa menyimpan perubahan jadwal." };

      const notif =
        initiatedBy === "customer"
          ? {
              user_id: b.trainer_id,
              role: "trainer" as const,
              title: "Jadwal Diubah Customer",
              message: "Customer mengubah jadwal sesi latihan. Mohon konfirmasi jadwal barunya.",
            }
          : {
              user_id: b.customer_id,
              role: "customer" as const,
              title: "Jadwal Diubah Coach",
              message: "Coach mengubah jadwal sesi latihanmu.",
            };

      const { error: notifErr } = await supabase.from("notifications").insert({
        ...notif,
        type: "rescheduled",
        booking_id: bookingId,
        data: { customer_id: b.customer_id, service_category_id: b.service_category_id, sessions: newSessions },
      });
      if (notifErr) await logErrorToServer({ error: notifErr, tag: "useRescheduleDraft:notify" });

      await clearDraft();
      onDone?.();
      return { ok: true };
    } finally {
      setConfirming(false);
    }
  }, [reschedDraft, clearDraft, onDone, initiatedBy]);

  return { reschedDraft, confirming, loadReschedDraft, clearDraft, confirmReschedule };
}
