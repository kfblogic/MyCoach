// hooks/useTrainerCalendar.ts
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@lib/supabase";

// ===== Helpers waktu =====
const todayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const normalizeHM = (s: string) => {
  if (!s) return "00:00";
  const up = s.trim().toUpperCase();
  if (up.endsWith("AM") || up.endsWith("PM")) {
    let [hm, ap] = up.split(" ");
    let [h, m] = hm.split(":").map((n) => parseInt(n || "0", 10));
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  const [h, m] = s.split(":");
  return `${String(parseInt(h || "0", 10)).padStart(2, "0")}:${String(parseInt((m || "0").slice(0, 2), 10)).padStart(2, "0")}`;
};
const toDateTime = (date: string, time: string) => new Date(`${date}T${normalizeHM(time)}:00`);

type Session = { date: string; time: string };

export type TrainerCalendarRow = {
  id: string;
  status_raw: string;                    // paid | ongoing | pending_payment | ...
  status_group: "ongoing" | "upcoming";  // hanya 2 grup untuk halaman ini
  customer_id: string;
  customer_name: string;
  trainer_id: string;
  category_id: string | null;
  category_name: string | null;
  sessions: Session[];
  first_date: string | null;
  next_at: number; // timestamp sesi terdekat (>= today) atau hari ini
};

export function useTrainerCalendar() {
  const [rows, setRows] = useState<TrainerCalendarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const trainerIdRef = useRef<string | null>(null);

  const ensureOngoingIfToday = useCallback(async (items: any[]) => {
    const t = todayStr();
    const needsUpdate = items.filter((b) => {
      const hasToday = (b.sessions ?? []).some((s: Session) => s.date === t);
      return hasToday && b.status !== "ongoing";
    });

    if (!needsUpdate.length) return;

    // Amankan: update hanya milik trainer yang login
    await Promise.all(
      needsUpdate.map((b) =>
        supabase
          .from("bookings")
          .update({ status: "ongoing", updated_at: new Date().toISOString() })
          .eq("id", b.id)
          .eq("trainer_id", trainerIdRef.current)
      )
    ).catch((e) => logErrorToServer({error: e,tag: "useTrainerCalendar: ensureOngoingIfToday"}));
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      // siapa trainer yang login
      const { data: auth } = await supabase.auth.getUser();
      const trainerId = auth.user?.id ?? null;
      trainerIdRef.current = trainerId;
      if (!trainerId) {
        setRows([]);
        return;
      }

      // ambil booking milik trainer (semua status), lalu olah sendiri
      const { data: bRows, error: bErr } = await supabase
        .from("bookings")
        .select("id, customer_id, trainer_id, service_category_id, status, sessions, created_at")
        .eq("trainer_id", trainerId)
        .order("created_at", { ascending: false });

      if (bErr) {
        logErrorToServer({
          error: bErr,
          tag: "useTrainerCalendar: load trainer bookings"
        })
        setRows([]);
        return;
      }

      const onlyActive = (bRows ?? []).filter(
        (b: any) => !["cancelled", "expired", "refunded"].includes(b.status)
      );

      // Auto-switch ke 'ongoing' bila hari pertama = hari ini
      await ensureOngoingIfToday(onlyActive);

      // join customer names
      const customerIds = Array.from(new Set(onlyActive.map((b: any) => b.customer_id)));
      const catIds = Array.from(
        new Set(
          onlyActive.map((b: any) => b.service_category_id).filter(Boolean)
        )
      ) as string[];

      const [{ data: profiles }, { data: cats }] = await Promise.all([
        customerIds.length
          ? supabase.from("profiles").select("id, full_name").in("id", customerIds)
          : Promise.resolve({ data: [] }),
        catIds.length
          ? supabase.from("service_categories").select("id, name").in("id", catIds)
          : Promise.resolve({ data: [] }),
      ]);

      const nameByCustomer = new Map<string, string>(
        (profiles ?? []).map((p: any) => [p.id, p.full_name || "Customer"])
      );
      const catNameMap = new Map<string, string>(
        (cats ?? []).map((c: any) => [c.id, c.name || "Category"])
      );

      const t = todayStr();
      const mapped: TrainerCalendarRow[] = (onlyActive ?? [])
        .map((b: any) => {
          const sessions: Session[] = Array.isArray(b.sessions) ? b.sessions : [];
          const firstDate = sessions.length
            ? [...sessions].map((s) => s.date).filter(Boolean).sort()[0] ?? null
            : null;

          const hasToday = sessions.some((s) => s.date === t);
          const hasFutureOrToday = sessions.some((s) => s.date >= t);

          // Kelompok hanya ongoing/upcoming
          const status_group: "ongoing" | "upcoming" =
            hasToday ? "ongoing" : "upcoming";

          // Ambil sesi terdekat (>= today), kalau semua < today tapi status non-final, fallback ke first
          const futureCandidates = sessions
            .filter((s) => s.date >= t)
            .map((s) => toDateTime(s.date, s.time).getTime());
          const next_at = futureCandidates.length
            ? Math.min(...futureCandidates)
            : (firstDate ? toDateTime(firstDate, sessions.find(s => s.date === firstDate)?.time || "00:00").getTime() : Number.MAX_VALUE);

          return {
            id: b.id,
            status_raw: b.status,
            status_group,
            trainer_id: b.trainer_id,
            customer_id: b.customer_id,
            customer_name: nameByCustomer.get(b.customer_id) || "Customer",
            category_id: b.service_category_id ?? null,
            category_name: b.service_category_id ? (catNameMap.get(b.service_category_id) || null) : null,
            sessions,
            first_date: firstDate,
            next_at,
          };
        })
        // Filter tegas: hanya yang memang punya sesi hari ini / mendatang
        .filter((row) => row.status_group === "ongoing" || row.status_group === "upcoming")
        // Sort by waktu terdekat
        .sort((a, b) => a.next_at - b.next_at);

      setRows(mapped);
    } finally {
      setLoading(false);
    }
  }, [ensureOngoingIfToday]);

  useEffect(() => {
    load();

    // realtime untuk booking milik trainer ini
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const trainerId = auth.user?.id;
      if (!trainerId) return;

      channel = supabase
        .channel("realtime-trainer-calendar")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "bookings", filter: `trainer_id=eq.${trainerId}` },
          () => load()
        )
        .subscribe();
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [load]);

  // Marking untuk kalender (hijau ongoing, emas upcoming)
  const markedDates = useMemo(() => {
    const t = todayStr();
    const marks: Record<string, any> = {};
    rows.forEach((r) => {
      r.sessions.forEach((s) => {
        const isToday = s.date === t;
        const color = isToday ? "#22c55e" : "#E7CA66";
        marks[s.date] = {
          ...(marks[s.date] || {}),
          marked: true,
          dotColor: color,
        };
      });
    });
    return marks;
  }, [rows]);

  const requestCancel = useCallback(async (bookingId: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    // Hanya ubah milik trainer sendiri; simpan jejak di notes
    const { error } = await supabase
      .from("bookings")
      .update({
        status: "cancel_pending",
        notes: `Cancel requested by trainer at ${new Date().toISOString()}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId)
      .eq("trainer_id", trainerId);

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  return { rows, markedDates, loading, reload: load, requestCancel };
}
