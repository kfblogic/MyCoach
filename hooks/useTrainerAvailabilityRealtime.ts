// hooks/useTrainerAvailabilityRealtime.ts
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@lib/supabase";

export type AvailabilityRow = {
  id: string;
  trainer_id: string;
  service_category_id?: string | null;
  days: number[];            // 1..7 (Senin=1 ... Minggu=7)
  start_time: string;        // "HH:MM:SS"
  end_time: string;          // "HH:MM:SS"
  booking_types?: string[] | null;   // <-- BARU
  created_at?: string;
  updated_at?: string;
};

type UpsertPayload = {
  id?: string;
  trainer_id: string;
  service_category_id?: string | null;
  days: number[];
  start_time: string; // "HH:MM:SS"
  end_time: string;   // "HH:MM:SS"
  booking_types?: string[];  // <-- BARU
};


export function useTrainerAvailabilityRealtime(trainerId?: string) {
  const [items, setItems] = useState<AvailabilityRow[]>([]);
  const [loading, setLoading] = useState(true);

  const normalizeRow = (r: any): AvailabilityRow => ({
    ...r,
    days: Array.isArray(r.days) ? r.days.map((d: any) => Number(d)) : [],
    booking_types: Array.isArray(r.booking_types)
      ? r.booking_types.map((t: any) => String(t))
      : [],
  });

  const load = useCallback(async (tid: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("trainer_availability")
        .select(
          "id, trainer_id, service_category_id, days, start_time, end_time, booking_types, created_at, updated_at"
        )
        .eq("trainer_id", tid)
        .order("created_at", { ascending: true });

      if (error) {
        logErrorToServer({
          error: error,
          tag: "useTrainerAvailabilityRealtime: load database"
        })
        return;
      }

      const normalized = (data ?? []).map(normalizeRow);
      setItems(normalized);
    } finally {
      setLoading(false);
    }
  }, []);

  // subscribe realtime
  useEffect(() => {
    if (!trainerId) return;
    load(trainerId);

    const channel = supabase
      .channel(`rt-trainer-availability-${trainerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trainer_availability",
          filter: `trainer_id=eq.${trainerId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setItems((prev) => [...prev, normalizeRow(payload.new)]);
          } else if (payload.eventType === "UPDATE") {
            setItems((prev) =>
              prev.map((it) =>
                it.id === (payload.new as any).id
                  ? normalizeRow(payload.new)
                  : it
              )
            );
          } else if (payload.eventType === "DELETE") {
            setItems((prev) =>
              prev.filter((it) => it.id !== (payload.old as any).id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [trainerId, load]);

  // CRUD helpers
  const upsert = useCallback(async (row: UpsertPayload) => {
    if (row.id) {
      const { data, error } = await supabase
        .from("trainer_availability")
        .update({
          trainer_id: row.trainer_id,
          service_category_id: row.service_category_id ?? null,
          days: row.days,
          start_time: row.start_time,
          end_time: row.end_time,
          booking_types: row.booking_types ?? [],      // <-- BARU
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .select(
          "id, trainer_id, service_category_id, days, start_time, end_time, booking_types, created_at, updated_at"
        )
        .single();

      if (error) throw error;
      return normalizeRow(data);
    } else {
      const { data, error } = await supabase
        .from("trainer_availability")
        .insert({
          trainer_id: row.trainer_id,
          service_category_id: row.service_category_id ?? null,
          days: row.days,
          start_time: row.start_time,
          end_time: row.end_time,
          booking_types: row.booking_types ?? [],      // <-- BARU
        })
        .select(
          "id, trainer_id, service_category_id, days, start_time, end_time, booking_types, created_at, updated_at"
        )
        .single();

      if (error) throw error;
      return normalizeRow(data);
    }
  }, []);


  const remove = useCallback(async (id: string) => {
    const { error } = await supabase
      .from("trainer_availability")
      .delete()
      .eq("id", id);
    if (error) throw error;
  }, []);

  return {
    items,
    loading,
    reload: (tid?: string) => {
      const id = tid ?? trainerId;
      if (id) return load(id);
    },
    upsert,
    remove,
  };
}
