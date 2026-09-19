import { useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";

export type PackageSessionRow = {
  id: string;
  customer_id: string;
  trainer_id: string;
  service_category_id: string | null;
  package_sessions: number;
  remaining_sessions: number;
  payment_status: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  booking_type: string;
};

export type PackageSessionVM = {
  id: string;
  sessions: number;
  remaining: number;
  coach: { id: string; name: string; avatar_url?: string | null };
  training_name: string;
  booking_type: string;
  bought_at?: string;
  /** Dipakai layar Package Sessions untuk mencocokkan booking "Next Session". */
  service_category_id: string | null;
};

const asText = (v: any) => (v == null ? "" : String(v));

const DEAD_UUID = "00000000-0000-0000-0000-000000000000";

export function useCustomerPackageSessionsRealtime() {
  const [items, setItems] = useState<PackageSessionVM[]>([]);
  const [loading, setLoading] = useState(true);
  const loadSeq = useRef(0);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = async () => {
    const seq = ++loadSeq.current;

    const { data: auth } = await supabase.auth.getUser();
    const user = auth?.user;
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    // Phase 1 (FAST) — only package rows
    const { data: rows, error } = await supabase
      .from("customer_package_session")
      .select("id, customer_id, trainer_id, service_category_id, package_sessions, remaining_sessions, payment_status, is_active, created_at, updated_at, booking_type")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });

    if (seq !== loadSeq.current) return;
    if (error) {
      setItems([]);
      setLoading(false);
      return;
    }

    const base = (rows ?? []) as PackageSessionRow[];

    const fastVM: PackageSessionVM[] = base
      .filter((r) => r.is_active && Number(r.remaining_sessions ?? 0) > 0)
      .map((r) => ({
        id: String(r.id),
        sessions: Number(r.package_sessions ?? 0),
        remaining: Number(r.remaining_sessions ?? 0),
        coach: { id: String(r.trainer_id), name: "Coach", avatar_url: null },
        training_name: "Training",
        booking_type: (r.booking_type === "couple" ? "couple" : "single"), // default cepat, nanti di-enrich
        bought_at: r.created_at,
        service_category_id: r.service_category_id ? String(r.service_category_id) : null,
      }));

    setItems(fastVM);
    setLoading(false);

    // Phase 2 (ENRICH) — run in background, update if still latest seq
    const trainerIds = Array.from(new Set(base.map((r) => String(r.trainer_id)).filter(Boolean)));
    const scIds = Array.from(
      new Set(base.map((r) => (r.service_category_id ? String(r.service_category_id) : "")).filter(Boolean))
    );

    // fetch profiles + categories + availability PARALLEL
    const [profilesRes, catsRes] = await Promise.all([
  supabase
    .from("profiles_public")
    .select("id, full_name, avatar_url")
    .in("id", trainerIds.length ? trainerIds : [DEAD_UUID]),
  supabase
    .from("service_categories")
    .select("id, name")
    .in("id", scIds.length ? scIds : [DEAD_UUID]),
]);


    if (seq !== loadSeq.current) return;

    const profileMap = new Map<string, { name: string; avatar_url?: string | null }>();
    (profilesRes.data ?? []).forEach((p: any) => {
      profileMap.set(String(p.id), {
        name: asText(p.full_name) || "Coach",
        avatar_url: p.avatar_url ?? null,
      });
    });

    const catMap = new Map<string, string>();
    (catsRes.data ?? []).forEach((c: any) => catMap.set(String(c.id), asText(c.name) || "Training"));


    setItems((prev) =>
  prev.map((p) => {
    const row = base.find((r) => String(r.id) === p.id);
    if (!row) return p;

    const coach = profileMap.get(String(row.trainer_id)) ?? { name: "Coach", avatar_url: null };
    const training_name = row.service_category_id
      ? catMap.get(String(row.service_category_id)) ?? "Training"
      : "Training";

    return {
      ...p,
      coach: { id: String(row.trainer_id), name: coach.name, avatar_url: coach.avatar_url ?? null },
      training_name,
      booking_type: row.booking_type === "couple" ? "couple" : "single", // ✅
    };
  })
);

  };

  useEffect(() => {
    let channel: any;

    load();

    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;
      if (!user) return;

      channel = supabase
        .channel(`rt_customer_package_session_${user.id}:${instanceId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "customer_package_session",
            filter: `customer_id=eq.${user.id}`,
          },
          () => load()
        )
        .subscribe();
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { packages: items, loading, reload: load };
}
