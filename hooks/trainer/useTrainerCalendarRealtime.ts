import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@lib/supabase";
import { formatSessionDate } from "@lib/formatSessionDate";

// ===== Helpers =====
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
  return `${String(parseInt(h || "0", 10)).padStart(2, "0")}:${String(
    parseInt((m || "0").slice(0, 2), 10)
  ).padStart(2, "0")}`;
};
const toDateTime = (date: string, time: string) =>
  new Date(`${date}T${normalizeHM(time)}:00`);

// ===== Status Types =====
export type SessionStatus =
  | "pending_confirmation"
  | "upcoming"
  | "ongoing"
  | "in_progress"
  | "waiting_customer_confirm"
  | "completed"
  | "cancelled"
  | "cancel_pending"
  | string;

export type StatusGroup =
  | "pending_confirmation"
  | "ongoing"
  | "upcoming"
  | "in_progress"
  | "waiting_customer_confirm";

type Session = {
  date: string;
  time: string;
  status?: SessionStatus;
  started_at?: string;
};

const isSessionActive = (s: Session) => {
  const st = (s.status ?? "upcoming").toString();
  return !["completed", "cancelled", "cancel_pending"].includes(st);
};

const computeStatusGroup = (sessions: Session[], today: string): StatusGroup => {
  const active = sessions.filter(isSessionActive);
  if (active.some((s) => s.status === "in_progress")) return "in_progress";
  if (active.some((s) => s.date === today && s.status === "ongoing")) return "ongoing";
  if (active.some((s) => s.status === "waiting_customer_confirm")) return "waiting_customer_confirm";
  if (active.some((s) => s.status === "pending_confirmation")) return "pending_confirmation";
  return "upcoming";
};

// Sesi aktif paling awal (urut waktu) yang masih bisa dijalankan trainer.
// Mengabaikan sesi selesai/batal/menunggu konfirmasi customer.
const isActionableStatus = (st?: SessionStatus) =>
  !["completed", "cancelled", "cancel_pending", "waiting_customer_confirm", "pending_confirmation"].includes(
    (st ?? "upcoming").toString()
  );

export const firstActionableSession = (sessions: Session[]): Session | null => {
  const actionable = (sessions || []).filter((s) => s.date && isActionableStatus(s.status));
  if (!actionable.length) return null;
  return [...actionable].sort(
    (a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime()
  )[0];
};

const sessionMatches = (s: Session, date: string, time: string) =>
  s.date === date && normalizeHM(s.time) === normalizeHM(time);

// Shared fetch helper — avoids repeating auth + booking query in every action
async function fetchBookingForTrainer(
  bookingId: string,
  trainerId: string,
  select = "sessions, customer_id"
): Promise<{ booking: any | null; fetchError: string | null }> {
  const { data, error } = await supabase
    .from("bookings")
    .select(select)
    .eq("id", bookingId)
    .eq("trainer_id", trainerId)
    .maybeSingle();
  if (error || !data) return { booking: null, fetchError: error?.message ?? "Booking not found" };
  return { booking: data, fetchError: null };
}

export type BookingAddress = {
  name: string;
  phone: string;
  address: string;
  latitude: number;
  longitude: number;
};

export type TrainerCalendarRow = {
  id: string;
  status_raw: string;
  status_group: StatusGroup;
  customer_id: string;
  customer_name: string;
  trainer_id: string;
  category_id: string | null;
  category_name: string | null;
  service_category_session_minutes?: number | null;
  sessions: Session[];
  first_date: string | null;
  next_at: number;
  has_pending_sessions: boolean;
  address: BookingAddress | null;
};

const hasActiveFutureSessions = (sessions: Session[]): boolean => {
  if (!Array.isArray(sessions) || !sessions.length) return false;
  const t = todayStr();
  return sessions.some((s) => {
    if (!s.date) return false;
    if (["completed", "cancelled", "cancel_pending"].includes(s.status ?? "upcoming")) return false;
    return s.date >= t;
  });
};

export function useTrainerCalendar() {
  const [rows, setRows] = useState<TrainerCalendarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const trainerIdRef = useRef<string | null>(null);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  // Auto-convert upcoming → ongoing on the day of the session.
  // ONLY touches "upcoming" sessions — never "pending_confirmation".
  const ensureOngoingIfToday = useCallback(async (bookings: any[]) => {
    const t = todayStr();
    const toUpdate = bookings.filter((b) => {
      const sessions: Session[] = Array.isArray(b.sessions) ? b.sessions : [];
      if (!sessions.length) return false;
      const hasTodayUpcoming = sessions.some((s) => s.date === t && s.status === "upcoming");
      const hasTodayOngoing = sessions.some((s) => s.date === t && s.status === "ongoing");
      return hasTodayUpcoming && !hasTodayOngoing;
    });
    if (!toUpdate.length) return;
    await Promise.all(
      toUpdate.map((b) => {
        const sessions: Session[] = Array.isArray(b.sessions) ? b.sessions : [];
        const newSessions = sessions.map((s) =>
          s.date === t && s.status === "upcoming" ? { ...s, status: "ongoing" } : s
        );
        return supabase
          .from("bookings")
          .update({ sessions: newSessions, updated_at: new Date().toISOString() })
          .eq("id", b.id)
          .eq("trainer_id", trainerIdRef.current);
      })
    );
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const { data: auth } = await supabase.auth.getUser();
      const trainerId = auth.user?.id ?? null;
      trainerIdRef.current = trainerId;
      if (!trainerId) { setRows([]); return; }

      const { data: bRows, error: bErr } = await supabase
        .from("bookings")
        .select("id, customer_id, trainer_id, service_category_id, sessions, address, created_at")
        .eq("trainer_id", trainerId)
        .order("created_at", { ascending: false });

      if (bErr) {
        logErrorToServer({ error: bErr, tag: "useTrainerCalendar: load trainer bookings" });
        setRows([]);
        return;
      }

      const rowsRaw = bRows ?? [];
      const onlyActive = rowsRaw.filter((b: any) =>
        hasActiveFutureSessions((Array.isArray(b.sessions) ? b.sessions : []) as Session[])
      );

      await ensureOngoingIfToday(onlyActive);

      const customerIds = Array.from(new Set(onlyActive.map((b: any) => b.customer_id))).filter(Boolean) as string[];
      const catIds = Array.from(new Set(onlyActive.map((b: any) => b.service_category_id).filter(Boolean))) as string[];

      const [{ data: profiles }, { data: cats }] = await Promise.all([
        customerIds.length
          ? supabase.from("profiles").select("id, full_name").in("id", customerIds)
          : Promise.resolve({ data: [] as any[] }),
        catIds.length
          ? supabase.from("service_categories").select("id, name, session_minutes").in("id", catIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const nameByCustomer = new Map<string, string>(
        (profiles ?? []).map((p: any) => [p.id, p.full_name || "Customer"])
      );
      const catById = new Map<string, { name: string; session_minutes: number | null }>(
        (cats ?? []).map((c: any) => [
          c.id,
          { name: c.name || "Category", session_minutes: typeof c.session_minutes === "number" ? c.session_minutes : null },
        ])
      );

      const t = todayStr();
      const mapped: TrainerCalendarRow[] = (onlyActive ?? [])
        .map((b: any) => {
          const sessions: Session[] = Array.isArray(b.sessions) ? b.sessions : [];
          const firstDate = sessions.length
            ? [...sessions].map((s) => s.date).filter(Boolean).sort()[0] ?? null
            : null;
          const status_group = computeStatusGroup(sessions, t);
          const futureCandidates = sessions.filter((s) => s.date >= t).map((s) => toDateTime(s.date, s.time).getTime());
          const next_at = futureCandidates.length
            ? Math.min(...futureCandidates)
            : firstDate
            ? toDateTime(firstDate, sessions.find((s) => s.date === firstDate)?.time || "00:00").getTime()
            : Number.MAX_VALUE;
          const catInfo = b.service_category_id ? catById.get(b.service_category_id) : undefined;
          const has_pending_sessions = sessions.some((s) => s.status === "pending_confirmation");

          return {
            id: b.id,
            status_raw: status_group,
            status_group,
            trainer_id: b.trainer_id,
            customer_id: b.customer_id,
            customer_name: nameByCustomer.get(b.customer_id) || "Customer",
            category_id: b.service_category_id ?? null,
            category_name: catInfo ? catInfo.name : null,
            service_category_session_minutes: catInfo?.session_minutes ?? null,
            sessions,
            first_date: firstDate,
            next_at,
            has_pending_sessions,
            address: b.address ?? null,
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
    let channel: ReturnType<typeof supabase.channel> | null = null;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const trainerId = auth.user?.id;
      if (!trainerId) return;
      channel = supabase
        .channel(`realtime-trainer-calendar:${instanceId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `trainer_id=eq.${trainerId}` }, () => load())
        .subscribe();
    })();
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [load]);

  const markedDates = useMemo(() => {
    const t = todayStr();
    const marks: Record<string, any> = {};
    rows.forEach((r) => {
      (r.sessions || []).filter(isSessionActive).forEach((s) => {
        const isToday = s.date === t;
        const isPending = s.status === "pending_confirmation";
        const color = isToday ? "#22c55e" : isPending ? "#F59E0B" : "#E7CA66";
        marks[s.date] = { ...(marks[s.date] || {}), marked: true, dotColor: color };
      });
    });
    return marks;
  }, [rows]);

  // ===== ACTIONS =====

  const confirmBooking = useCallback(async (bookingId: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    const { booking, fetchError } = await fetchBookingForTrainer(bookingId, trainerId);
    if (fetchError || !booking) return { ok: false, error: fetchError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    // Trainer confirms → pending_confirmation becomes upcoming (not ongoing yet)
    const newSessions = sessions.map((s) =>
      s.status === "pending_confirmation" ? { ...s, status: "upcoming" } : s
    );

    const { error } = await supabase
      .from("bookings")
      .update({ sessions: newSessions, updated_at: new Date().toISOString() })
      .eq("id", bookingId);
    if (error) return { ok: false, error: error.message };

    if (booking.customer_id) {
      try {
      await supabase.from("notifications").insert({
        user_id: booking.customer_id,
        role: "customer",
        type: "booking_confirmed",
        title: "Booking Dikonfirmasi Trainer",
        message: "Trainer telah mengkonfirmasi dan siap memulai sesi latihan Anda.",
        data: { booking_id: bookingId, trainer_id: trainerId },
        is_read: false,
      });
      } catch (_) {}
    }
    return { ok: true };
  }, []);

  // Konfirmasi SATU sesi pending_confirmation → upcoming (per-sesi, bukan seluruh booking)
  const confirmSession = useCallback(async (bookingId: string, sessionDate: string, sessionTime: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    const { booking, fetchError } = await fetchBookingForTrainer(bookingId, trainerId);
    if (fetchError || !booking) return { ok: false, error: fetchError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const newSessions = sessions.map((s) =>
      sessionMatches(s, sessionDate, sessionTime) && s.status === "pending_confirmation"
        ? { ...s, status: "upcoming" }
        : s
    );

    const { error } = await supabase
      .from("bookings")
      .update({ sessions: newSessions, updated_at: new Date().toISOString() })
      .eq("id", bookingId);
    if (error) return { ok: false, error: error.message };

    if (booking.customer_id) {
      try {
        await supabase.from("notifications").insert({
          user_id: booking.customer_id,
          role: "customer",
          type: "booking_confirmed",
          title: "Sesi Dikonfirmasi Trainer",
          message: `Sesi ${formatSessionDate(sessionDate, normalizeHM(sessionTime))} telah dikonfirmasi trainer.`,
          data: { booking_id: bookingId, session_date: sessionDate, session_time: sessionTime },
          is_read: false,
        });
      } catch (_) {}
    }
    return { ok: true };
  }, []);

  // Tolak SATU sesi pending_confirmation → cancelled (per-sesi)
  const rejectSession = useCallback(async (bookingId: string, sessionDate: string, sessionTime: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    const { booking, fetchError } = await fetchBookingForTrainer(bookingId, trainerId);
    if (fetchError || !booking) return { ok: false, error: fetchError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const newSessions = sessions.map((s) =>
      sessionMatches(s, sessionDate, sessionTime) && s.status === "pending_confirmation"
        ? { ...s, status: "cancelled" }
        : s
    );

    const { error } = await supabase
      .from("bookings")
      .update({ sessions: newSessions, updated_at: new Date().toISOString() })
      .eq("id", bookingId);
    if (error) return { ok: false, error: error.message };

    if (booking.customer_id) {
      try {
        await supabase.from("notifications").insert({
          user_id: booking.customer_id,
          role: "customer",
          type: "booking_rejected",
          title: "Sesi Ditolak Trainer",
          message: `Sesi ${formatSessionDate(sessionDate, normalizeHM(sessionTime))} tidak dapat diterima trainer.`,
          data: { booking_id: bookingId, session_date: sessionDate, session_time: sessionTime },
          is_read: false,
        });
      } catch (_) {}
    }
    return { ok: true };
  }, []);

  const rejectBooking = useCallback(async (bookingId: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    const { booking, fetchError } = await fetchBookingForTrainer(bookingId, trainerId);
    if (fetchError || !booking) return { ok: false, error: fetchError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const newSessions = sessions.map((s) =>
      s.status === "pending_confirmation" ? { ...s, status: "cancelled" } : s
    );

    const { error } = await supabase
      .from("bookings")
      .update({ sessions: newSessions, updated_at: new Date().toISOString() })
      .eq("id", bookingId);
    if (error) return { ok: false, error: error.message };

    if (booking.customer_id) {
      try {
      await supabase.from("notifications").insert({
        user_id: booking.customer_id,
        role: "customer",
        type: "booking_rejected",
        title: "Booking Ditolak Trainer",
        message: "Trainer tidak dapat menerima sesi latihan ini.",
        data: { booking_id: bookingId },
        is_read: false,
      });
      } catch (_) {}
    }
    return { ok: true };
  }, []);

  const startSession = useCallback(async (bookingId: string, sessionDate: string, sessionTime: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    // Guard 1: hanya boleh ada 1 sesi in_progress per trainer (lintas booking)
    // Server-side filter: only fetch bookings that contain at least one in_progress session
    const { data: allBookings } = await supabase
      .from("bookings")
      .select("id, sessions")
      .eq("trainer_id", trainerId)
      .filter("sessions", "cs", JSON.stringify([{ status: "in_progress" }]));
    const hasOtherInProgress = (allBookings ?? []).some((b: any) => {
      const ss: Session[] = Array.isArray(b.sessions) ? b.sessions : [];
      return ss.some(
        (s) => s.status === "in_progress" && !(b.id === bookingId && sessionMatches(s, sessionDate, sessionTime))
      );
    });
    if (hasOtherInProgress) {
      return { ok: false, error: "Masih ada sesi lain yang sedang berlangsung. Selesaikan dulu sebelum memulai sesi baru." };
    }

    const { booking, fetchError: bookingError } = await fetchBookingForTrainer(bookingId, trainerId, "sessions");
    if (bookingError || !booking) return { ok: false, error: bookingError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const normTime = normalizeHM(sessionTime);

    // Guard 2: hanya sesi aktif paling awal (urut waktu) yang boleh dimulai
    const first = firstActionableSession(sessions);
    if (!first || !sessionMatches(first, sessionDate, sessionTime)) {
      return { ok: false, error: "Selesaikan sesi sebelumnya dulu. Sesi harus dijalankan berurutan sesuai waktu." };
    }

    const target = sessions.find((s) => sessionMatches(s, sessionDate, sessionTime));
    if (!target || target.status !== "ongoing") {
      return { ok: false, error: "Sesi belum bisa dimulai (belum memasuki jadwal hari ini)." };
    }

    const newSessions = sessions.map((s) =>
      sessionMatches(s, sessionDate, sessionTime) && s.status === "ongoing"
        ? { ...s, status: "in_progress", started_at: new Date().toISOString() }
        : s
    );

    const { error } = await supabase
      .from("bookings")
      .update({ sessions: newSessions, updated_at: new Date().toISOString() })
      .eq("id", bookingId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const cancelWithin1Hour = useCallback(async (bookingId: string, sessionDate: string, sessionTime: string) => {
    const sessionDT = toDateTime(sessionDate, sessionTime);
    const now = new Date();
    const diffMs = sessionDT.getTime() - now.getTime();
    if (diffMs <= 60 * 60 * 1000) {
      return { ok: false, error: "Pembatalan hanya dapat dilakukan lebih dari 1 jam sebelum pelatihan" };
    }

    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    const { booking, fetchError } = await fetchBookingForTrainer(bookingId, trainerId);
    if (fetchError || !booking) return { ok: false, error: fetchError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const normTime = normalizeHM(sessionTime);
    const newSessions = sessions.map((s) =>
      s.date === sessionDate && normalizeHM(s.time) === normTime ? { ...s, status: "cancelled" } : s
    );

    const { error } = await supabase
      .from("bookings")
      .update({
        sessions: newSessions,
        notes: `Dibatalkan trainer pada ${new Date().toISOString()}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId);
    if (error) return { ok: false, error: error.message };

    if (booking.customer_id) {
      try {
      await supabase.from("notifications").insert({
        user_id: booking.customer_id,
        role: "customer",
        type: "canceled",
        title: "Sesi Dibatalkan Trainer",
        message: `Sesi ${formatSessionDate(sessionDate, normalizeHM(sessionTime))} dibatalkan oleh trainer.`,
        data: { booking_id: bookingId, session_date: sessionDate, session_time: sessionTime },
        is_read: false,
      });
      } catch (_) {}
    }
    return { ok: true };
  }, []);

  const confirmAdditionalSessions = useCallback(async (bookingId: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    const { booking, fetchError } = await fetchBookingForTrainer(bookingId, trainerId);
    if (fetchError || !booking) return { ok: false, error: fetchError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const newSessions = sessions.map((s) =>
      s.status === "pending_confirmation" ? { ...s, status: "upcoming" } : s
    );

    const { error } = await supabase
      .from("bookings")
      .update({ sessions: newSessions, updated_at: new Date().toISOString() })
      .eq("id", bookingId);
    if (error) return { ok: false, error: error.message };

    if (booking.customer_id) {
      try {
      await supabase.from("notifications").insert({
        user_id: booking.customer_id,
        role: "customer",
        type: "upcoming",
        title: "Tambahan Sesi Dikonfirmasi",
        message: "Trainer telah mengkonfirmasi sesi tambahan Anda.",
        data: { booking_id: bookingId },
        is_read: false,
      });
      } catch (_) {}
    }
    return { ok: true };
  }, []);

  const requestCancel = useCallback(async (bookingId: string) => {
    const { data: auth } = await supabase.auth.getUser();
    const trainerId = auth.user?.id;
    if (!trainerId) return { ok: false, error: "Not authenticated" };

    const { booking, fetchError } = await fetchBookingForTrainer(bookingId, trainerId, "sessions");
    if (fetchError || !booking) return { ok: false, error: fetchError ?? "Booking not found" };

    const sessions: Session[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const newSessions = sessions.map((s) => {
      const st = s.status ?? "upcoming";
      if (["completed", "cancelled"].includes(st)) return s;
      return { ...s, status: "cancel_pending" };
    });

    const { error } = await supabase
      .from("bookings")
      .update({
        sessions: newSessions,
        notes: `Cancel diminta trainer pada ${new Date().toISOString()}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId)
      .eq("trainer_id", trainerId);

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  return {
    rows,
    markedDates,
    loading,
    reload: load,
    requestCancel,
    confirmBooking,
    confirmSession,
    rejectSession,
    rejectBooking,
    startSession,
    cancelWithin1Hour,
    confirmAdditionalSessions,
  };
}
