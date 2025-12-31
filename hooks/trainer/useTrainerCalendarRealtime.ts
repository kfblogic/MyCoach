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
  return `${String(parseInt(h || "0", 10)).toString().padStart(2, "0")}:${String(
    parseInt((m || "0").slice(0, 2), 10)
  )
    .toString()
    .padStart(2, "0")}`;
};
const toDateTime = (date: string, time: string) =>
  new Date(`${date}T${normalizeHM(time)}:00`);

// Di dalam file useTrainerCalendarRealtime.ts, dekat type Session
const isSessionActive = (s: Session) => {
  const st = (s.status ?? "upcoming").toString();
  return !["completed", "cancelled", "cancel_pending"].includes(st);
};


type Session = {
  date: string;
  time: string;
  status?: "upcoming" | "ongoing" | "completed" | "cancelled" | "cancel_pending" | string;
};

export type TrainerCalendarRow = {
  id: string;
  status_raw: string;
  status_group: "ongoing" | "upcoming";
  customer_id: string;
  customer_name: string;
  trainer_id: string;
  category_id: string | null;
  category_name: string | null;
  service_category_session_minutes?: number | null; // ⬅️ baru
  sessions: Session[];
  first_date: string | null;
  next_at: number;
};


// helper: apakah booking punya sesi aktif (upcoming/ongoing) dari hari ini ke depan
const hasActiveFutureSessions = (sessions: Session[]): boolean => {
  if (!Array.isArray(sessions) || !sessions.length) return false;
  const t = todayStr();
  return sessions.some((s) => {
    const date = s.date;
    const st = s.status ?? "upcoming";
    if (!date) return false;
    if (date < t) return false;
    // anggap aktif kalau bukan cancelled / cancel_pending / completed
    if (st === "cancelled" || st === "cancel_pending" || st === "completed") return false;
    return true;
  });
};

export function useTrainerCalendar() {
  const [rows, setRows] = useState<TrainerCalendarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const trainerIdRef = useRef<string | null>(null);

  const ensureOngoingIfToday = useCallback(async (bookings: any[]) => {
    const t = todayStr();

    const toUpdate = bookings.filter((b) => {
      const sessions: Session[] = Array.isArray(b.sessions) ? b.sessions : [];
      if (!sessions.length) return false;

      const hasTodayNotCompleted = sessions.some(
        (s) =>
          s.date === t &&
          (s.status ?? "upcoming") !== "completed" &&
          (s.status ?? "upcoming") !== "cancelled"
      );

      const hasTodayOngoing = sessions.some(
        (s) => s.date === t && (s.status ?? "upcoming") === "ongoing"
      );

      return hasTodayNotCompleted && !hasTodayOngoing;
    });

    if (!toUpdate.length) return;

    await Promise.all(
      toUpdate.map((b) => {
        const sessions: Session[] = Array.isArray(b.sessions) ? b.sessions : [];
        const newSessions = sessions.map((s) =>
          s.date === t &&
            (s.status ?? "upcoming") !== "completed" &&
            (s.status ?? "upcoming") !== "cancelled"
            ? { ...s, status: "ongoing" }
            : s
        );

        return supabase
          .from("bookings")
          .update({
            sessions: newSessions,
            updated_at: new Date().toISOString(),
          })
          .eq("id", b.id)
          .eq("trainer_id", trainerIdRef.current);
      })
    ).catch((e) =>
      logErrorToServer({ error: e, tag: "useTrainerCalendar: ensureOngoingIfToday" })
    );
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

      // ambil booking milik trainer (tanpa kolom status)
      const { data: bRows, error: bErr } = await supabase
        .from("bookings")
        .select("id, customer_id, trainer_id, service_category_id, sessions, created_at")
        .eq("trainer_id", trainerId)
        .order("created_at", { ascending: false });

      if (bErr) {
        logErrorToServer({
          error: bErr,
          tag: "useTrainerCalendar: load trainer bookings",
        });
        setRows([]);
        return;
      }

      const rowsRaw = bRows ?? [];

      // hanya bookings yang punya sesi aktif (upcoming/ongoing) dari hari ini ke depan
      const onlyActive = rowsRaw.filter((b: any) =>
        hasActiveFutureSessions((Array.isArray(b.sessions) ? b.sessions : []) as Session[])
      );

      // Auto-switch ke 'ongoing' pada sesi hari ini bila belum
      await ensureOngoingIfToday(onlyActive);

      // join customer names & kategori
      // join customer names & kategori
      const customerIds = Array.from(
        new Set(onlyActive.map((b: any) => b.customer_id))
      ).filter(Boolean) as string[];

      const catIds = Array.from(
        new Set(
          onlyActive
            .map((b: any) => b.service_category_id)
            .filter(Boolean)
        )
      ) as string[];

      const [{ data: profiles }, { data: cats }] = await Promise.all([
        customerIds.length
          ? supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", customerIds)
          : Promise.resolve({ data: [] as any[] }),
        catIds.length
          ? supabase
            .from("service_categories")
            .select("id, name, session_minutes") // ⬅️ ambil durasi
            .in("id", catIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const nameByCustomer = new Map<string, string>(
        (profiles ?? []).map((p: any) => [p.id, p.full_name || "Customer"])
      );

      const catById = new Map<
        string,
        { name: string; session_minutes: number | null }
      >(
        (cats ?? []).map((c: any) => [
          c.id,
          {
            name: c.name || "Category",
            session_minutes:
              typeof c.session_minutes === "number" ? c.session_minutes : null,
          },
        ])
      );

      const t = todayStr();
      const mapped: TrainerCalendarRow[] = (onlyActive ?? [])
        .map((b: any) => {
          const sessions: Session[] = Array.isArray(b.sessions)
            ? b.sessions
            : [];

          const firstDate = sessions.length
            ? [...sessions]
              .map((s) => s.date)
              .filter(Boolean)
              .sort()[0] ?? null
            : null;

          const hasToday = sessions.some((s) => s.date === t);

          const hasTodayActive = sessions.some(
            (s) =>
              s.date === t &&
              (s.status ?? "upcoming") !== "completed" &&
              (s.status ?? "upcoming") !== "cancelled"
          );

          const status_group: "ongoing" | "upcoming" =
            hasToday && hasTodayActive ? "ongoing" : "upcoming";

          const futureCandidates = sessions
            .filter((s) => s.date >= t)
            .map((s) => toDateTime(s.date, s.time).getTime());

          const next_at = futureCandidates.length
            ? Math.min(...futureCandidates)
            : firstDate
              ? toDateTime(
                firstDate,
                sessions.find((s) => s.date === firstDate)?.time || "00:00"
              ).getTime()
              : Number.MAX_VALUE;

          const catInfo = b.service_category_id
            ? catById.get(b.service_category_id)
            : undefined;

          return {
            id: b.id,
            status_raw: status_group,
            status_group,
            trainer_id: b.trainer_id,
            customer_id: b.customer_id,
            customer_name: nameByCustomer.get(b.customer_id) || "Customer",
            category_id: b.service_category_id ?? null,
            category_name: catInfo ? catInfo.name : null,
            service_category_session_minutes:
              catInfo?.session_minutes ?? null, // ⬅️ properti baru DIISI
            sessions,
            first_date: firstDate,
            next_at,
          };
        })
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
          {
            event: "*",
            schema: "public",
            table: "bookings",
            filter: `trainer_id=eq.${trainerId}`,
          },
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
    (r.sessions || [])
      .filter(isSessionActive) // ⬅️ hanya sesi yang masih aktif
      .forEach((s) => {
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

    // Ambil sessions lalu set semua sesi yg belum completed/cancelled jadi cancel_pending
    const { data: booking, error: bErr } = await supabase
      .from("bookings")
      .select("sessions")
      .eq("id", bookingId)
      .eq("trainer_id", trainerId)
      .maybeSingle();

    if (bErr || !booking) {
      return { ok: false, error: bErr?.message || "Booking not found" };
    }

    const sessions: Session[] = Array.isArray(booking.sessions)
      ? booking.sessions
      : [];

    const newSessions = sessions.map((s) => {
      const st = s.status ?? "upcoming";
      if (st === "completed" || st === "cancelled") return s;
      return { ...s, status: "cancel_pending" };
    });

    const { error } = await supabase
      .from("bookings")
      .update({
        sessions: newSessions,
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
