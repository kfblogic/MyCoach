// hooks/useTrainingSessionReportsRealtime.ts
import { useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";

export type TrainingSessionReport = {
  id: string;
  booking_id: string;
  trainer_id: string;
  customer_id: string;
  session_date: string;       // YYYY-MM-DD
  session_time: string;       // HH:MM:SS
  session_index: number | null;
  duration_minutes: number | null;
  calories_burned: number | null;
  trainings: string[] | null;
  needs: string[] | null;
  feedback: string | null;
  photo_path: string[] | null;
  created_at: string;
  updated_at: string;
};

type UseTrainingSessionReportsOpts = {
  bookingId?: string | null;
  trainerId?: string | null;
  customerId?: string | null;
};

export function useTrainingSessionReportsRealtime(
  opts: UseTrainingSessionReportsOpts
) {
  const { bookingId, trainerId, customerId } = opts;

  const [reports, setReports] = useState<TrainingSessionReport[]>([]);
  const [loading, setLoading] = useState<boolean>(!!bookingId);
  const [error, setError] = useState<string | null>(null);
  // suffix instance-id — dipakai bareng di banyak layar (history, gym hub,
  // activity, profile-preview) yang bisa mounted bersamaan saat nav, channel
  // keyed-bookingId/trainerId/customerId saja masih collide.
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  // query builder helper
  const buildQuery = () => {
    let q = supabase
      .from("training_session_reports")
      .select(
        "id, booking_id, trainer_id, customer_id, session_date, session_time, session_index, duration_minutes, calories_burned, trainings, needs, feedback, photo_path, created_at, updated_at"
      );

    if (bookingId) q = q.eq("booking_id", bookingId);
    if (trainerId) q = q.eq("trainer_id", trainerId);
    if (customerId) q = q.eq("customer_id", customerId);

    // urutkan dari terbaru ke lama
    q = q
      .order("session_date", { ascending: false })
      .order("session_time", { ascending: false });

    return q;
  };

  useEffect(() => {
    // kalau ga ada bookingId / filter sama sekali, kosongin saja
    if (!bookingId && !trainerId && !customerId) {
      setReports([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchInitial = async () => {
      setLoading(true);
      setError(null);
      try {
        const query = buildQuery();
        const { data, error } = await query;
        if (cancelled) return;

        if (error) {
          console.error("useTrainingSessionReportsRealtime fetch error", error);
          setError(error.message || "Error fetching session reports");
          setReports([]);
          setLoading(false);
          return;
        }

        const mapped =
          (data ?? []).map((r: any): TrainingSessionReport => ({
            ...r,
            trainings: (r.trainings ?? null) as string[] | null,
            needs: (r.needs ?? null) as string[] | null,
            photo_path: (r.photo_path ?? null) as string[] | null,
          })) || [];

        setReports(mapped);
        setLoading(false);
      } catch (e: any) {
        if (cancelled) return;
        console.error("useTrainingSessionReportsRealtime exception", e);
        setError(e?.message || "Unknown error");
        setReports([]);
        setLoading(false);
      }
    };

    fetchInitial();

    // realtime subscription
    const channel = supabase
      .channel(
        `training_session_reports:${bookingId || trainerId || customerId || "all"}:${instanceId}`
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "training_session_reports",
          ...(bookingId ? { filter: `booking_id=eq.${bookingId}` } : {}),
        },
        (payload) => {
          setReports((current) => {
            const next = [...current];

            if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
              const newRow = payload.new as any;
              const mapped: TrainingSessionReport = {
                ...newRow,
                trainings: (newRow.trainings ?? null) as string[] | null,
                needs: (newRow.needs ?? null) as string[] | null,
                photo_path: (newRow.photo_path ?? null) as string[] | null,
              };

              const idx = next.findIndex((r) => r.id === mapped.id);
              if (idx >= 0) {
                next[idx] = mapped;
              } else {
                next.unshift(mapped); // masuk paling depan
              }
            } else if (payload.eventType === "DELETE") {
              const oldRow = payload.old as any;
              const id = oldRow.id as string;
              const idx = next.findIndex((r) => r.id === id);
              if (idx >= 0) next.splice(idx, 1);
            }

            // sort ulang
            next.sort((a, b) => {
              const da = `${a.session_date}T${a.session_time}`;
              const db = `${b.session_date}T${b.session_time}`;
              return db.localeCompare(da);
            });

            return next;
          });
        }
      )
      .subscribe(() => {});

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [bookingId, trainerId, customerId]);

  return { reports, loading, error };
}
