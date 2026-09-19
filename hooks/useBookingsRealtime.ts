// hooks/useBookingsRealtime.ts
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export type BookingRow = {
  id: string;
  customer_id: string;
  trainer_id: string;
  sessions: { date: string; time: string }[]; // kamu simpan begini di app
  address: { name?: string; phone?: string; address?: string } | null;
  notes?: string | null;
  created_at: string;
};

export type HistoryGroup = "pending_payment" | "completed" | "ongoing" | "upcoming" | "cancelled";

export type EnrichedBooking = {
  id: string;
  status_raw: string;
  status_group: HistoryGroup;
  coach_name: string;
  coach_avatar: string | null;
  coach_id: string;
  booking_type: string | null;
  total_participants: number;
  category_id: string | null   // diambil dari service_categories (approved)
  category_names: string[];
  sessions: { date: string; time: string, status: string }[];
  first_date: string | null;  // YYYY-MM-DD (sesi terawal)
  address: { name?: string; phone?: string; address?: string } | null;
  notes?: string | null;
  total_amount: number;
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

const isPendingPaymentStatus = (status?: string | null) => {
  if (!status) return false;
  return ["pending", "pending_payment", "authorize", "challenge"].includes(status.toLowerCase());
};

function groupFromSessions(sessions: any[]): HistoryGroup {
  const today = todayStr();

  const normalized = (sessions ?? []).map((s) => ({
    date: s?.date as string,
    status: (s?.status as string) ?? "",
  }));

  const isCancelled = (st: string) =>
    st === "cancelled" || st === "cancel_pending";

  const hasTodayActive = normalized.some(
    (s) => s.date === today && !isCancelled(s.status) && s.status !== "completed"
  );
  if (hasTodayActive) return "ongoing";

  const hasFutureActive = normalized.some(
    (s) => s.date > today && !isCancelled(s.status) && s.status !== "completed"
  );
  if (hasFutureActive) return "upcoming";

  const allCompleted =
    normalized.length > 0 &&
    normalized.every((s) => s.status === "completed");
  if (allCompleted) return "completed";

  const hasAnyCancelled = normalized.some((s) => isCancelled(s.status));
  if (hasAnyCancelled) return "cancelled";

  // fallback: kalau sudah lewat semua dan tidak ada info status → completed
  return "completed";
}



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
        .select("id, customer_id, trainer_id, service_category_id, sessions, address, notes, created_at, booking_type, members")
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

      const rows = bRows ?? [];
      const trainerIds = Array.from(new Set(rows.map((b) => b.trainer_id)));
      if (rows.length === 0 || trainerIds.length === 0) {
        setBookings([]);
        return;
      }

      // profiles (coach name & avatar bila mau dipakai nanti)
      const { data: profiles, error: pErr } = await supabase
        .from("profiles_public")
        .select("id, full_name, avatar_url")
        .in("id", trainerIds);
      if (pErr)         
        logErrorToServer({
        error: pErr,
        tag: "useBookingsRealtime:loadProfiles(error load profiles)"
      })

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
            tag: "useBookingsRealtime:loadServiceCategories(error load categories)"
          })
        } else {
          (cats ?? []).forEach((c: any) => catNameMap.set(c.id, c.name || "Category"));
        }
      }

      const nameByTrainer = new Map<string, string>(
        (profiles ?? []).map((p: any) => [p.id, p.full_name || "Coach"])
      );
      const avatarByTrainer = new Map<string, string | null>(
        (profiles ?? []).map((p: any) => [p.id, p.avatar_url ?? null])
      );

      // Ambil data payments
      const bookingIds = rows.map((b: any) => b.id);
      const { data: payRows, error: payErr } = await supabase
        .from("payments")
        .select("booking_id, total_amount, status, created_at")
        .in("booking_id", bookingIds)
        .order("created_at", { ascending: false });

      if (payErr) {
        logErrorToServer({
          error: payErr,
          tag: "useBookingsRealtime: load payment",
        });
      }

      const latestPaymentByBooking = new Map<string, any>();
      (payRows ?? []).forEach((p: any) => {
        if (!latestPaymentByBooking.has(p.booking_id)) {
          latestPaymentByBooking.set(p.booking_id, p);
        }
      });

      const mapped: EnrichedBooking[] = rows.map((b: any) => {
        const first = minSessionDate(b.sessions ?? []);
        const baseGroup = groupFromSessions(b.sessions ?? []);
        const catId: string | null = b.service_category_id ?? null;
        const catName = catId ? catNameMap.get(catId) : undefined;

        const latestPayment = latestPaymentByBooking.get(b.id);
        const paymentStatus = latestPayment?.status ?? null;
        
        let isExpired = false;
        if (latestPayment && isPendingPaymentStatus(paymentStatus)) {
          const diffMs = new Date().getTime() - new Date(latestPayment.created_at).getTime();
          if (diffMs >= 60 * 60 * 1000) { // 1 jam
            isExpired = true;
          }
        }

        const statusGroup: HistoryGroup =
          baseGroup === "upcoming" && isPendingPaymentStatus(paymentStatus)
            ? (isExpired ? "cancelled" : "pending_payment")
            : baseGroup;

        const total = Number(latestPayment?.total_amount ?? 0);

        return {
          id: b.id,
          status_raw: statusGroup,
          status_group: statusGroup,
          coach_name: nameByTrainer.get(b.trainer_id) || "Coach",
          coach_avatar: avatarByTrainer.get(b.trainer_id) ?? null,
          booking_type: (b as any).booking_type ?? null,
          total_participants:
            1 + (Array.isArray((b as any).members?.member_ids) ? (b as any).members.member_ids.length : 0),
          coach_id: b.trainer_id,
          category_id: catId,
          category_names: catName ? [catName] : [],
          sessions: b.sessions ?? [],
          first_date: first,
          address: b.address ?? null,
          notes: b.notes ?? null,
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

    // Realtime channel: filter bookings=customer_id supaya tidak ikut kebanjiran
    // perubahan booking customer lain (dulu tanpa filter -> dengar SEMUA baris).
    let ch: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId || cancelled) return;

      ch = supabase
        .channel(`rt-customer-bookings-${userId}-${Math.random()}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "bookings", filter: `customer_id=eq.${userId}` },
          // muat ulang agar join ke profiles/specs juga ikut update
          () => load()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "payments" },
          () => load()
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (ch) supabase.removeChannel(ch);
    };
  }, [load]);

  // pengelompokan siap pakai
  const completed = useMemo(() => bookings.filter(b => b.status_group === "completed"), [bookings]);
  const ongoing   = useMemo(() => bookings.filter(b => b.status_group === "ongoing"),   [bookings]);
  const upcoming  = useMemo(() => bookings.filter(b => b.status_group === "upcoming"),  [bookings]);
  const pending_payment = useMemo(() => bookings.filter(b => b.status_group === "pending_payment"), [bookings]);
  const cancelled = useMemo(() => bookings.filter(b => b.status_group === "cancelled"), [bookings]);

  return { bookings, completed, ongoing, upcoming, pending_payment, cancelled, loading, reload: load };
}
