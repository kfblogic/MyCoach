import { supabase } from "@lib/supabase";

export type ScheduleBlockKind = "block_time" | "vacation" | "pause_bookings";

export async function insertScheduleBlock(params: {
  trainerId: string;
  kind: ScheduleBlockKind;
  startAt: Date;
  endAt: Date;
  reason?: string | null;
  notes?: string | null;
}) {
  const { error } = await supabase.from("trainer_schedule_blocks").insert({
    trainer_id: params.trainerId,
    kind: params.kind,
    start_at: params.startAt.toISOString(),
    end_at: params.endAt.toISOString(),
    reason: params.reason || null,
    notes: params.notes || null,
  });
  if (error) throw error;
}

export async function loadActiveScheduleBlocks(trainerId: string) {
  const { data, error } = await supabase
    .from("trainer_schedule_blocks")
    .select("id, kind, start_at, end_at, reason, notes")
    .eq("trainer_id", trainerId)
    .gt("end_at", new Date().toISOString())
    .order("start_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
