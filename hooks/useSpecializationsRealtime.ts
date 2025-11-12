// useSpecializationsRealtime.ts
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@lib/supabase";

export type ServiceDbStatus = "pending" | "approved" | "pending_delete";
export type ServiceStatus = "Pending Verify" | "Verified" | "Pending Delete";

const mapDbToUi = (s?: ServiceDbStatus | null): ServiceStatus => {
  switch (s) {
    case "approved":
      return "Verified";
    case "pending_delete":
      return "Pending Delete";
    default:
      return "Pending Verify";
  }
};

export interface TrainerCertificate {
  url: string;
  type: string;
  title?: string;
}

export interface TrainerServiceItem {
  id: string;
  trainer_id: string;
  category_id: string;
  category_name?: string;
  status: ServiceStatus;
  certificate?: TrainerCertificate;
  price?: number | null; // ✅ tambahkan
}

type SC = { name: string };
type SCMaybe = SC | SC[] | null | undefined;

const getCategoryName = (sc: SCMaybe) => {
  if (!sc) return undefined;
  return Array.isArray(sc) ? sc[0]?.name : sc.name;
};

export function useSpecializationsRealtime(trainerId?: string) {
  const [items, setItems] = useState<TrainerServiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (tid: string) => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from("trainer_specializations")
          .select("id, trainer_id, category_id, status, certificate, price, service_categories(name)")
          .eq("trainer_id", tid);

        if (error) {
          console.error("load trainer_specializations error", error);
          return;
        }

        setItems(
          (data ?? []).map((row) => ({
            id: row.id,
            trainer_id: row.trainer_id,
            category_id: row.category_id,
            category_name: getCategoryName(row.service_categories),
            certificate: row.certificate as TrainerCertificate | undefined,
            status: mapDbToUi(row.status as ServiceDbStatus),
            price: row.price ?? null,
          }))
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!trainerId) return;
    load(trainerId);

    const channel = supabase
      .channel(`realtime-trainer-specs-${trainerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trainer_specializations",
          filter: `trainer_id=eq.${trainerId}`,
        },
        () => {
          load(trainerId); // ✅ detect insert/update/delete
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [trainerId, load]);

  return {
    items,
    loading,
    reload: (tid?: string) => {
      const id = tid || trainerId;
      if (id) return load(id);
    },
  };
}
