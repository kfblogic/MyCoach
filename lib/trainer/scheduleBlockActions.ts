import { supabase } from "@lib/supabase";

export type ScheduleBlockKind = "block_time" | "vacation" | "pause_bookings";

// Pub/sub ringan: layar yang menampilkan status jadwal (tag "Sedang Izin" di
// Home/Akun/Coach Profile) langsung menyegarkan diri setelah blok dibuat/dihapus,
// tanpa menunggu realtime atau perpindahan fokus layar.
const listeners = new Set<() => void>();
export function onScheduleBlocksChanged(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
const notifyScheduleBlocksChanged = () => listeners.forEach((cb) => cb());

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
  notifyScheduleBlocksChanged();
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

/** Akhiri semua blok yang sedang berlaku sekarang (end_at = sekarang; riwayat tetap tersimpan). */
export async function endActiveScheduleBlocks(trainerId: string) {
  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("trainer_schedule_blocks")
    .update({ end_at: nowIso })
    .eq("trainer_id", trainerId)
    .lte("start_at", nowIso)
    .gt("end_at", nowIso);
  if (error) throw error;
  notifyScheduleBlocksChanged();
}
