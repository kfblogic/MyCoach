// hooks/useTrainerAvailabilityRealtime.ts
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export type BookingTypeKey = "single" | "couple" | "group" | "corporate";
/** `type` = booking_type huruf kecil. Baris lama tanpa `type` dianggap "single" oleh pembaca. */
export type SessionPackage = { type?: BookingTypeKey; sessions: number; price: number };
export type PricesByType = Partial<Record<BookingTypeKey, number>>;

export type AvailabilityRow = {
  id: string;
  trainer_id: string;
  service_category_id?: string | null;
  days: number[];
  start_time: string;
  end_time: string;
  booking_types?: string[] | null;
  session_packages?: SessionPackage[] | any;
  prices_by_type?: PricesByType | null;
  session_duration_minutes?: number | null;
  created_at?: string;
  updated_at?: string;
};

type UpsertPayload = {
  id?: string;
  trainer_id: string;
  service_category_id?: string | null;
  days: number[];
  start_time: string;
  end_time: string;
  booking_types?: string[];
  session_packages?: SessionPackage[];
  prices_by_type?: PricesByType;
  session_duration_minutes?: number;
};


export function useTrainerAvailabilityRealtime(trainerId?: string) {
  const [items, setItems] = useState<AvailabilityRow[]>([]);
  const [loading, setLoading] = useState(true);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const normalizeRow = (r: any): AvailabilityRow => ({
    ...r,
    days: Array.isArray(r.days) ? r.days.map((d: any) => Number(d)) : [],
    booking_types: Array.isArray(r.booking_types)
      ? r.booking_types.map((t: any) => String(t))
      : [],
    session_packages: r.session_packages ?? [],
    prices_by_type: r.prices_by_type && typeof r.prices_by_type === "object" ? r.prices_by_type : {},
  });

  const load = useCallback(async (tid: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("trainer_availability")
        .select(
          "id, trainer_id, service_category_id, days, start_time, end_time, booking_types, session_packages, prices_by_type, session_duration_minutes, created_at, updated_at"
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
      .channel(`rt-trainer-availability-${trainerId}:${instanceId}`)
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

  const upsert = useCallback(async (row: UpsertPayload) => {
    const payload = {
      trainer_id: row.trainer_id,
      service_category_id: row.service_category_id ?? null,
      days: row.days,
      start_time: row.start_time,
      end_time: row.end_time,
      booking_types: row.booking_types ?? [],
      session_packages: row.session_packages ?? [], // ✅ NEW
      prices_by_type: row.prices_by_type ?? {},
      session_duration_minutes: row.session_duration_minutes ?? 60,
      updated_at: new Date().toISOString(),
    };

    if (row.id) {
      const { data, error } = await supabase
        .from("trainer_availability")
        .update(payload)
        .eq("id", row.id)
        .select(
          "id, trainer_id, service_category_id, days, start_time, end_time, booking_types, session_packages, prices_by_type, session_duration_minutes, created_at, updated_at"
        )
        .single();

      if (error) throw error;
      return normalizeRow(data);
    }

    const { data, error } = await supabase
      .from("trainer_availability")
      .insert({
        ...payload,
        updated_at: undefined, // insert biar default aja (opsional)
      })
      .select(
        "id, trainer_id, service_category_id, days, start_time, end_time, booking_types, session_packages, session_duration_minutes, created_at, updated_at"
      )
      .single();

    if (error) throw error;
    return normalizeRow(data);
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
