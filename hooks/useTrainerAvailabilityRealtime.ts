//hooks/useTrainerAvailabilityRealtime.ts
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@lib/supabase";

export type AvailabilityRow = {
  id: string;
  trainer_id: string;
  service_category_id?: string | null;
  days: number[];            // 1..7 (Senin=1 ... Minggu=7)
  start_time: string;        // "HH:MM:SS"
  end_time: string;          // "HH:MM:SS"
  created_at?: string;
  updated_at?: string;
};

export function useTrainerAvailabilityRealtime(trainerId?: string) {
  const [items, setItems] = useState<AvailabilityRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (tid: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("trainer_availability")
        .select("id, trainer_id, service_category_id, days, start_time, end_time, created_at, updated_at")
        .eq("trainer_id", tid)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("load trainer_availability error:", error);
        return;
      }

      const normalized = (data ?? []).map((r: any) => ({
        ...r,
        days: Array.isArray(r.days) ? r.days.map((d: any) => Number(d)) : [],
      }));
      setItems(normalized as AvailabilityRow[]);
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
        { event: "*", schema: "public", table: "trainer_availability", filter: `trainer_id=eq.${trainerId}` },
        (payload) => {
          const norm = (r: any) => ({
            ...r,
            days: Array.isArray(r.days) ? r.days.map((d: any) => Number(d)) : [],
          });
          if (payload.eventType === "INSERT") {
            setItems((prev) => [...prev, norm(payload.new) as AvailabilityRow]);
          } else if (payload.eventType === "UPDATE") {
            setItems((prev) =>
              prev.map((it) => (it.id === (payload.new as AvailabilityRow).id ? (norm(payload.new) as AvailabilityRow) : it))
            );
          } else if (payload.eventType === "DELETE") {
            setItems((prev) => prev.filter((it) => it.id !== (payload.old as AvailabilityRow).id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [trainerId, load]);

  // CRUD helpers
  const upsert = useCallback(async (row: {
    id?: string;
    trainer_id: string;
    category: string;
    days: number[];
    start_time: string; // "HH:MM:SS"
    end_time: string;   // "HH:MM:SS"
  }) => {
    if (row.id) {
      const { data, error } = await supabase
        .from("trainer_availability")
        .update({
          trainer_id: row.trainer_id,
          category: row.category,
          days: row.days,
          start_time: row.start_time,
          end_time: row.end_time,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .select()
        .single();

      if (error) throw error;
      return data as AvailabilityRow;
    } else {
      const { data, error } = await supabase
        .from("trainer_availability")
        .insert({
          trainer_id: row.trainer_id,
          category: row.category,
          days: row.days,
          start_time: row.start_time,
          end_time: row.end_time,
        })
        .select()
        .single();

      if (error) throw error;
      return data as AvailabilityRow;
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from("trainer_availability").delete().eq("id", id);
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
