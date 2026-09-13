// lib/booking/scheduleBlocks.ts
// Enforcement Block Time / Vacation Mode / Pause New Bookings di sisi customer.
// Data dibaca dari view `trainer_schedule_blocks_public` (trainer_id, kind,
// start_at, end_at) — RLS tabel aslinya cuma izinkan trainer baca baris
// sendiri, jadi customer wajib lewat view ini.
import { supabase } from "@lib/supabase";

export type ScheduleBlockKind = "block_time" | "vacation" | "pause_bookings";

export type ScheduleBlockRow = {
  trainer_id: string;
  kind: ScheduleBlockKind;
  start_at: string;
  end_at: string;
};

export async function fetchActiveScheduleBlocks(
  trainerIds: string[]
): Promise<Record<string, ScheduleBlockRow[]>> {
  const map: Record<string, ScheduleBlockRow[]> = {};
  if (!trainerIds.length) return map;

  const { data, error } = await supabase
    .from("trainer_schedule_blocks_public")
    .select("trainer_id, kind, start_at, end_at")
    .in("trainer_id", trainerIds);
  if (error || !data) return map;

  (data as ScheduleBlockRow[]).forEach((row) => {
    const list = map[row.trainer_id] ?? [];
    list.push(row);
    map[row.trainer_id] = list;
  });
  return map;
}

/** True kalau trainer SEDANG (saat ini) di-block/vacation/pause — apapun kind-nya. */
export function isTrainerCurrentlyBlocked(blocks: ScheduleBlockRow[] | undefined, now = new Date()): boolean {
  if (!blocks?.length) return false;
  const t = now.getTime();
  return blocks.some((b) => {
    const s = new Date(b.start_at).getTime();
    const e = new Date(b.end_at).getTime();
    return t >= s && t < e;
  });
}

/**
 * True kalau slot (date+time) jatuh di dalam jendela `block_time`/`vacation`
 * trainer — dipakai buat coret slot booking, terlepas dari apakah blok itu
 * aktif "sekarang" atau masih di masa depan (mis. Block Time besok jam 2-4
 * siang harus tetap mencoret jam itu walau hari ini belum masuk jendelanya).
 * `pause_bookings` sengaja tidak ikut di sini — itu ditangani lewat
 * `isTrainerCurrentlyBlocked` (blokir seluruh alur booking selama pause aktif).
 */
export function isSlotBlocked(blocks: ScheduleBlockRow[] | undefined, date: string, timeHM: string): boolean {
  if (!blocks?.length) return false;
  const slotMs = new Date(`${date}T${timeHM}:00`).getTime();
  if (Number.isNaN(slotMs)) return false;
  return blocks.some((b) => {
    if (b.kind !== "block_time" && b.kind !== "vacation") return false;
    const s = new Date(b.start_at).getTime();
    const e = new Date(b.end_at).getTime();
    return slotMs >= s && slotMs < e;
  });
}
