import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@lib/supabase";

export type HistoryGroup = "completed" | "ongoing" | "upcoming" | "cancelled";

export type TrainerHistoryBooking = {
  id: string;
  status_raw: string;
  status_group: HistoryGroup;

  customer_id: string;
  customer_name: string;
  customer_avatar_url: string | null;

  category_id: string | null;
  category_name: string | null;

  sessions: { date: string; time: string; status?: string }[];
  first_date: string | null; // YYYY-MM-DD

  total_amount: number;
  created_at: string;
};

// ===== helpers =====
const todayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const minSessionDate = (sessions: { date: string }[]) => {
  if (!sessions?.length) return null;
  const sorted = [...sessions]
    .map((s) => s.date)
    .filter(Boolean)
    .sort(); // YYYY-MM-DD aman
  return sorted[0] ?? null;
};

const groupFromSessions = (
  sessions: { date: string; status?: string }[]
): HistoryGroup => {
  const t = todayStr();
  if (!Array.isArray(sessions) || !sessions.length) return "completed";

  const norm = sessions.map((s) => ({
    date: s.date,
    status: (s.status ?? "").toLowerCase(),
  }));

  const hasOngoing = norm.some((s) => s.status === "ongoing");
  if (hasOngoing) return "ongoing";

  const hasTodayActive = norm.some(
    (s) =>
      s.date === t &&
      s.status !== "cancelled" &&
      s.status !== "cancel_pending" &&
      s.status !== "completed"
  );
  if (hasTodayActive) return "ongoing";

  const hasFutureActive = norm.some(
    (s) =>
      s.date > t &&
      s.status !== "cancelled" &&
      s.status !== "cancel_pending" &&
      s.status !== "completed"
  );
  if (hasFutureActive) return "upcoming";

  const allCancelled = norm.every(
    (s) => s.status === "cancelled" || s.status === "cancel_pending"
  );
  if (allCancelled) return "cancelled";

  const anyCancelled = norm.some(
    (s) => s.status === "cancelled" || s.status === "cancel_pending"
  );
  if (anyCancelled) return "cancelled";

  return "completed";
};

export function useTrainerBookingsRealtime() {
  const [bookings, setBookings] = useState<TrainerHistoryBooking[]>([]);
  const [loading, setLoading] = useState(true);
  let userId: string | undefined;

  const load = useCallback(async () => {
    try {
      setLoading(true);

      // user login (trainer)
      const { data: auth } = await supabase.auth.getUser();
      userId = auth.user?.id;
      if (!userId) {
        setBookings([]);
        return;
      }

      // ambil bookings di mana trainer_id = user (coach)
      const { data: bRows, error: bErr } = await supabase
        .from("bookings")
        .select(
          "id, customer_id, trainer_id, service_category_id, sessions, created_at"
        )
        .eq("trainer_id", userId)
        .order("created_at", { ascending: false });

      if (bErr) {
        logErrorToServer({
          error: bErr,
          tag: "useTrainerBookingsRealtime: load trainer",
        });
        setBookings([]);
        return;
      }

      const rows = bRows ?? [];
      if (!rows.length) {
        setBookings([]);
        return;
      }

      // Ambil profile customer
      const customerIds = Array.from(new Set(rows.map((b: any) => b.customer_id)));
      const { data: profiles, error: pErr } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", customerIds);

      if (pErr) {
        logErrorToServer({
          error: pErr,
          tag: "useTrainerBookingsRealtime: load profiles",
        });
      }

      const nameByCustomer = new Map<string, string>();
      const avatarByCustomer = new Map<string, string | null>();

      (profiles ?? []).forEach((p: any) => {
        nameByCustomer.set(p.id, p.full_name || "Customer");
        avatarByCustomer.set(p.id, p.avatar_url || null);
      });

      // Ambil category name
      const catIds = Array.from(
        new Set(
          rows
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
            tag: "useTrainerBookingsRealtime: load service_categories",
          });
        } else {
          (cats ?? []).forEach((c: any) =>
            catNameMap.set(c.id, c.name || "Training")
          );
        }
      }

      // Ambil payment (total_amount per booking)
      const bookingIds = rows.map((b: any) => b.id);
      const { data: payRows, error: payErr } = await supabase
        .from("payments")
        .select("booking_id, total_amount")
        .in("booking_id", bookingIds);

      if (payErr) {
        logErrorToServer({
          error: payErr,
          tag: "useTrainerBookingsRealtime: load payment",
        });
      }

      const amountByBooking = new Map<string, number>();
      (payRows ?? []).forEach((p: any) => {
        amountByBooking.set(p.booking_id, Number(p.total_amount ?? 0));
      });

      // mapping akhir
      const mapped: TrainerHistoryBooking[] = rows.map((b: any) => {
        const sessions = (b.sessions ?? []) as {
          date: string;
          time: string;
          status?: string;
        }[];
        const first = minSessionDate(sessions);
        const statusGroup = groupFromSessions(sessions);
        const catId: string | null = b.service_category_id ?? null;
        const catName = catId ? catNameMap.get(catId) ?? null : null;
        const total = amountByBooking.get(b.id) ?? 0;

        return {
          id: b.id,
          status_raw: statusGroup,
          status_group: statusGroup,

          customer_id: b.customer_id,
          customer_name: nameByCustomer.get(b.customer_id) || "Customer",
          customer_avatar_url: avatarByCustomer.get(b.customer_id) ?? null,

          category_id: catId,
          category_name: catName,

          sessions,
          first_date: first,
          total_amount: total,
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

    const ch = supabase
      .channel("realtime-trainer-bookings")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookings",
          // NB: filter pakai trainer_id di server, userId di luar bisa aja undefined,
          // kalau mau aman, bisa diisi setelah getUser juga.
        },
        () => load()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  // grouping siap pakai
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
  const cancelled = useMemo(
    () => bookings.filter((b) => b.status_group === "cancelled"),
    [bookings]
  );

  return {
    bookings,
    completed,
    ongoing,
    upcoming,
    cancelled,
    loading,
    reload: load,
  };
}
