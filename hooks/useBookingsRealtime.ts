// hooks/useBookingsRealtime.ts
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@lib/supabase";

export type BookingRow = {
  id: string;
  customer_id: string;
  trainer_id: string;
  status: string; // paid | pending_payment | cancelled | expired | refunded | cod_pending | ...
  sessions: { date: string; time: string }[]; // kamu simpan begini di app
  address: { name?: string; phone?: string; address?: string } | null;
  notes?: string | null;
  created_at: string;
};

export type HistoryGroup = "completed" | "ongoing" | "upcoming" | "cancelled";

export type EnrichedBooking = {
  id: string;
  status_raw: string;
  status_group: HistoryGroup;
  coach_name: string;
  coach_id: string;
  category_id: string | null   // diambil dari service_categories (approved)
  category_names: string[];
  sessions: { date: string; time: string }[];
  first_date: string | null;  // YYYY-MM-DD (sesi terawal)
  address: { name?: string; phone?: string; address?: string } | null;
  notes?: string | null;
  created_at: string;
};

// ===== helpers =====
const tz = "Asia/Jakarta"; // mengikuti kebutuhan
const todayStr = () => {
  const d = new Date();
  // normalisasi ke YYYY-MM-DD (lokal)
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const toDate = (s?: string | null) =>
  s ? new Date(`${s}T00:00:00`) : null;

const minSessionDate = (sessions: { date: string }[]) => {
  if (!sessions?.length) return null;
  const sorted = [...sessions]
    .map((s) => s.date)
    .filter(Boolean)
    .sort(); // YYYY-MM-DD lexicographically ok
  return sorted[0] ?? null;
};

const groupFromStatusAndDates = (
  status: string,
  sessions: { date: string }[]
): HistoryGroup => {
  // Aturan sederhana:
  // - ongoing: ada sesi di HARI INI
  // - upcoming: ada sesi >= HARI INI (dan tidak ada sesi hari ini)
  // - completed: semua sesi < HARI INI atau status cancelled/expired/refunded
  const t = todayStr();

  const hasToday = sessions.some((s) => s.date === t);
  if (hasToday) return "ongoing";

  // status failover ke completed bila sudah jelas final
   if (["cancelled", "expired", "refunded"].includes(status)) return "cancelled";

  const hasFutureOrToday = sessions.some((s) => s.date >= t);
  if (hasFutureOrToday) return "upcoming";

  return "completed";
};

export function useBookingsRealtime() {
  const [bookings, setBookings] = useState<EnrichedBooking[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      // user login
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) {
        setBookings([]);
        return;
      }

      // ambil bookings milik customer saat ini
      const { data: bRows, error: bErr } = await supabase
        .from("bookings")
        .select("id, customer_id, trainer_id, service_category_id, status, sessions, address, notes, created_at")
        .eq("customer_id", userId)
        .order("created_at", { ascending: false });

      if (bErr) {
        logErrorToServer({
          error: bErr,
          tag: "useBookingsRealtime:loadBookings(error load bookings)"
        })
        setBookings([]);
        return;
      }

      const trainerIds = Array.from(new Set((bRows ?? []).map((b) => b.trainer_id)));
      if (trainerIds.length === 0) {
        setBookings([]);
        return;
      }

      // profiles (coach name & avatar bila mau dipakai nanti)
      const { data: profiles, error: pErr } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", trainerIds);
      if (pErr)         
        logErrorToServer({
        error: pErr,
        tag: "useBookingsRealtime:loadProfiles(error load profiles)"
      })

      const catIds = Array.from(
        new Set(
          (bRows ?? [])
            .map((b: any) => b.service_category_id)
            .filter((x: string | null | undefined) => !!x)
        )
      ) as string[];

      const catNameMap = new Map<string, string>();
      if (catIds.length) {
        const { data: cats, error: cErr } = await supabase
          .from("service_categories")
          .select("id, name")
          .in("id", catIds);
        if (cErr) {
          logErrorToServer({
            error: cErr,
            tag: "useBookingsRealtime:loadServiceCategories(error load categories)"
          })
        } else {
          (cats ?? []).forEach((c: any) => catNameMap.set(c.id, c.name || "Category"));
        }
      }

      const nameByTrainer = new Map<string, string>(
        (profiles ?? []).map((p: any) => [p.id, p.full_name || "Coach"])
      );

      const mapped: EnrichedBooking[] = (bRows ?? []).map((b: any) => {
        const first = minSessionDate(b.sessions ?? []);
        const statusGroup = groupFromStatusAndDates(b.status, b.sessions ?? []);
        const catId: string | null = b.service_category_id ?? null;
        const catName = catId ? catNameMap.get(catId) : undefined;

        return {
          id: b.id,
          status_raw: b.status,
          status_group: statusGroup,
          coach_name: nameByTrainer.get(b.trainer_id) || "Coach",
          coach_id: b.trainer_id,
          category_id: catId,
          category_names: catName ? [catName] : [],
          sessions: b.sessions ?? [],
          first_date: first,
          address: b.address ?? null,
          notes: b.notes ?? null,
          created_at: b.created_at,
        };
      });

      setBookings(mapped);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    // Realtime channel: dengarkan semua perubahan bookings milik user
    const ch = supabase
      .channel("realtime-customer-bookings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        // muat ulang agar join ke profiles/specs juga ikut update
        () => load()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  // pengelompokan siap pakai
  const completed = useMemo(() => bookings.filter(b => b.status_group === "completed"), [bookings]);
  const ongoing   = useMemo(() => bookings.filter(b => b.status_group === "ongoing"),   [bookings]);
  const upcoming  = useMemo(() => bookings.filter(b => b.status_group === "upcoming"),  [bookings]);
  const cancelled = useMemo(() => bookings.filter(b => b.status_group === "cancelled"), [bookings]);

  return { bookings, completed, ongoing, upcoming, cancelled, loading, reload: load };
}
