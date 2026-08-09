// hooks/useSpecializationsRealtime.ts
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export type ServiceDbStatus = "pending" | "approved" | "pending_delete";
export type ServiceStatus = "Pending Verify" | "Verified" | "Pending Delete";

const mapDbToUi = (s?: ServiceDbStatus | null): ServiceStatus => {
  switch (s) {
    case "approved": return "Verified";
    case "pending_delete": return "Pending Delete";
    default: return "Pending Verify";
  }
};

export interface TrainerCertificate { url: string; type: string; title?: string; }

export interface TrainerServiceItem {
  id: string;
  trainer_id: string;
  category_id: string;
  category_name?: string;           // <- string | undefined (bukan null)
  status: ServiceStatus;
  certificate?: TrainerCertificate;
  price?: number | null;
  session_minutes?: number | null;
  is_active: boolean;
}

type SCRow = { name?: string | null; session_minutes?: number | null };
type SCMaybe = SCRow | SCRow[] | null | undefined;

const getCategoryName = (sc: SCMaybe) =>
  Array.isArray(sc) ? sc[0]?.name : sc?.name;

const getSessionMinutes = (sc: SCMaybe) =>
  Array.isArray(sc) ? sc[0]?.session_minutes : sc?.session_minutes;

export function useSpecializationsRealtime(trainerId?: string) {
  const [items, setItems] = useState<TrainerServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(async (tid: string) => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("trainer_specializations")
        .select("id, trainer_id, category_id, status, certificate, price, is_active, service_categories(name, session_minutes)")
        .eq("trainer_id", tid);

      if (error) {
        logErrorToServer({
          error: error,
          tag: "useSpecializationsRealtime: load database"
        })
        return;
      }

      const next: TrainerServiceItem[] = (data ?? []).map((row: any) => {
        const name = getCategoryName(row.service_categories) ?? undefined; // <- penting: null → undefined
        const minutes = getSessionMinutes(row.service_categories) ?? 60;

        return {
          id: String(row.id),
          trainer_id: String(row.trainer_id),
          category_id: String(row.category_id),
          category_name: name,                                  // tipe sekarang pas
          certificate: row.certificate as TrainerCertificate | undefined,
          status: mapDbToUi(row.status as ServiceDbStatus),
          price: typeof row.price === "number" ? row.price : null,
          session_minutes: typeof minutes === "number" ? minutes : 60,
          is_active: row.is_active !== false,
        };
      });

      setItems(next);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!trainerId) return;
    load(trainerId);
    const channel = supabase
      .channel(`realtime-trainer-specs-${trainerId}-${instanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trainer_specializations", filter: `trainer_id=eq.${trainerId}` },
        () => load(trainerId)
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [trainerId, load]);

  const setActive = useCallback(async (id: string, active: boolean) => {
    const { error } = await supabase
      .from("trainer_specializations")
      .update({ is_active: active })
      .eq("id", id);
    if (error) throw error;
  }, []);

  return {
    items,
    loading,
    reload: (tid?: string) => {
      const id = tid || trainerId;
      if (id) return load(id);
    },
    setActive,
  };
}
