// hooks/customer/useMaxTrainerDistance.ts
// Batas jarak customer <-> trainer (km) yang diatur admin di web
// (`payment_settings.max_trainer_distance_km`, migration payment_settings_max_trainer_distance.sql).
// Satu nilai global untuk pencarian trainer, Home, dan rebook Gym Hub.
// Kolom bisa saja belum ada di DB (skema menyusul kode) -> fallback ke DEFAULT_MAX_TRAINER_DISTANCE_KM.
import { useEffect, useState } from "react";
import { supabase } from "@lib/supabase";
import { queryWithFallback } from "@lib/db/gracefulQuery";

export const DEFAULT_MAX_TRAINER_DISTANCE_KM = 8;

export function useMaxTrainerDistance(): number {
  const [km, setKm] = useState<number>(DEFAULT_MAX_TRAINER_DISTANCE_KM);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data, error } = await queryWithFallback<{ max_trainer_distance_km?: number | null }>(
          "payment_settings.max_trainer_distance_km",
          () =>
            supabase
              .from("payment_settings")
              .select("max_trainer_distance_km")
              .order("id", { ascending: false })
              .limit(1)
              .maybeSingle(),
          () => Promise.resolve({ data: null, error: null })
        );
        if (error || !alive) return;
        const v = Number(data?.max_trainer_distance_km);
        if (Number.isFinite(v) && v > 0) setKm(v);
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, []);

  return km;
}
