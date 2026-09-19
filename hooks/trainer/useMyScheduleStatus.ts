// hooks/trainer/useMyScheduleStatus.ts
// Status jadwal trainer sendiri untuk tag informasi:
//  - `activeBlock`  : Block Time / Pause New Bookings / Vacation Mode yang SEDANG berlaku
//                     (tag "Sedang Izin" di Akun, Coach Profile, Home).
//  - `libur`        : hari ini tidak ada di `days` availability manapun (tag "Libur" di Home).
// Blok dibaca lewat RLS tabel asli (`trainer_schedule_blocks`, trainer baca barisnya
// sendiri). Dihitung ulang tiap menit + tiap layar fokus, jadi tag hilang sendiri
// begitu blok berakhir dan langsung muncul setelah trainer mengaktifkannya.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { loadActiveScheduleBlocks, onScheduleBlocksChanged, type ScheduleBlockKind } from "@lib/trainer/scheduleBlockActions";
import { isLiburToday } from "@lib/trainerAvailabilityUtils";
import { logErrorToServer } from "@lib/errorLogger";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";

type BlockRow = { id: string; kind: ScheduleBlockKind; start_at: string; end_at: string };

// Yang paling "membatasi" ditampilkan dulu bila beberapa blok berlaku bersamaan.
const PRIORITY: Record<ScheduleBlockKind, number> = { vacation: 0, pause_bookings: 1, block_time: 2 };

export type ActiveBlock = { kind: ScheduleBlockKind; endAt: Date };

export function useMyScheduleStatus(trainerId?: string | null) {
  const { items: availability } = useTrainerAvailabilityRealtime(trainerId || undefined);
  const [blocks, setBlocks] = useState<BlockRow[]>([]);
  const [tick, setTick] = useState(0);

  const reload = useCallback(async () => {
    if (!trainerId) {
      setBlocks([]);
      return;
    }
    try {
      setBlocks((await loadActiveScheduleBlocks(trainerId)) as BlockRow[]);
    } catch (error) {
      logErrorToServer({ error, tag: "useMyScheduleStatus:blocks" });
    }
  }, [trainerId]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  useEffect(() => onScheduleBlocksChanged(() => void reload()), [reload]);

  // Refresh tiap menit: blok berakhir/mulai karena waktu, dan hari berganti (Libur).
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  return useMemo(() => {
    const now = new Date();
    const t = now.getTime();
    const active = blocks
      .filter((b) => new Date(b.start_at).getTime() <= t && t < new Date(b.end_at).getTime())
      .sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind]);
    const activeBlock: ActiveBlock | null = active[0]
      ? { kind: active[0].kind, endAt: new Date(active[0].end_at) }
      : null;
    return { activeBlock, libur: isLiburToday(availability, now), reload };
    // tick sengaja jadi dependency: memaksa hitung ulang terhadap jam sekarang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks, availability, tick, reload]);
}
