import { supabase } from "@lib/supabase";

/* Dipakai components/trainer/session/AddSessionPlanModal.tsx (bottom-sheet detail booking). */

export type SessionPlanEntry = {
  session_date: string;
  session_time: string;
  plan_text: string;
};

export async function loadSessionPlans(bookingId: string) {
  const { data, error } = await supabase
    .from("session_plans")
    .select("session_date, session_time, plan_text")
    .eq("booking_id", bookingId);
  if (error) throw error;
  return (data ?? []) as SessionPlanEntry[];
}

export async function upsertSessionPlans(
  bookingId: string,
  trainerId: string,
  entries: SessionPlanEntry[]
) {
  const rows = entries.map((e) => ({
    booking_id: bookingId,
    session_date: e.session_date,
    session_time: e.session_time,
    plan_text: e.plan_text,
    trainer_id: trainerId,
    updated_at: new Date().toISOString(),
  }));
  const { error } = await supabase
    .from("session_plans")
    .upsert(rows, { onConflict: "booking_id,session_date,session_time" });
  if (error) throw error;
}
