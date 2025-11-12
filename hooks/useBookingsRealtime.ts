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

export type HistoryGroup = "completed" | "ongoing" | "upcoming";

export type EnrichedBooking = {
  id: string;
  status_raw: string;
  status_group: HistoryGroup;
  coach_name: string;
  coach_id: string;
  category_names: string[];   // diambil dari service_categories (approved)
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
  if (["cancelled", "expired", "refunded"].includes(status)) return "completed";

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
        .select("id, customer_id, trainer_id, status, sessions, address, notes, created_at")
        .eq("customer_id", userId)
        .order("created_at", { ascending: false });

      if (bErr) {
        console.error("load bookings error", bErr);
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
      if (pErr) console.error("load profiles error", pErr);

      // specializations (approved) + category names
      const { data: specs, error: sErr } = await supabase
        .from("trainer_specializations")
        .select(`
          trainer_id,
          status,
          service_categories ( id, name )
        `)
        .in("trainer_id", trainerIds);
      if (sErr) console.error("load specs error", sErr);

      const nameByTrainer = new Map<string, string>(
        (profiles ?? []).map((p: any) => [p.id, p.full_name || "Coach"])
      );

      const categoriesByTrainer = new Map<string, string[]>();
      (specs ?? []).forEach((row: any) => {
        if (row.status !== "approved" || !row.service_categories) return;
        const list = categoriesByTrainer.get(row.trainer_id) ?? [];
        list.push(String(row.service_categories.name));
        categoriesByTrainer.set(row.trainer_id, Array.from(new Set(list)));
      });

      const mapped: EnrichedBooking[] = (bRows ?? []).map((b: any) => {
        const cats = categoriesByTrainer.get(b.trainer_id) ?? [];
        const first = minSessionDate(b.sessions ?? []);
        const statusGroup = groupFromStatusAndDates(b.status, b.sessions ?? []);

        return {
          id: b.id,
          status_raw: b.status,
          status_group: statusGroup,
          coach_name: nameByTrainer.get(b.trainer_id) || "Coach",
          coach_id: b.trainer_id,
          category_names: cats,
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
  const completed = useMemo(
    () => bookings.filter((b) => b.status_group === "completed"),
    [bookings]
  );
  const ongoing = useMemo(
    () => bookings.filter((b) => b.status_group === "ongoing"),
    [bookings]
  );
  const upcoming = useMemo(
    () => bookings.filter((b) => b.status_group === "upcoming"),
    [bookings]
  );

  return { bookings, completed, ongoing, upcoming, loading, reload: load };
}
