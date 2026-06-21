export type StatusGroup = "pending_payment" | "pending_confirmation" | "completed" | "ongoing" | "upcoming" | "cancelled";

export const pad2 = (n: number) => String(n).padStart(2, "0");

export const toDateTime = (date: string, time: string) =>
  new Date(`${date}T${time.slice(0, 5)}:00`);

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

export const parseDate = (s: string) => {
  if (!s) return null;
  const [y, m, d] = s.split("-").map((n) => Number(n));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

export const toISOLocal = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export function statusGroupFromBookingSessions(
  bookingStatus: string | null | undefined,
  sessions: { date: string; time: string; status?: string }[]
): StatusGroup {
  if ((bookingStatus || "").toLowerCase() === "pending_payment") return "pending_payment";

  const today = todayStr();

  const hasCompleted = sessions.some((s) => s.status === "completed");
  const hasCancelled = sessions.some((s) => s.status === "cancelled" || s.status === "cancel_pending");
  const hasActiveToday = sessions.some(
    (s) => s.date === today && (!s.status || s.status === "upcoming" || s.status === "ongoing")
  );

  if (hasCancelled && !hasCompleted && !hasActiveToday) return "cancelled";
  if (hasActiveToday) return "ongoing";
  if (hasCompleted) return "completed";
  // Semua sesi masih pending_confirmation → trainer belum konfirmasi
  const allPending = sessions.length > 0 && sessions.every((s) => s.status === "pending_confirmation");
  if (allPending) return "pending_confirmation";
  return "upcoming";
}

export const buildRangeMarks = (start?: string, end?: string) => {
  const marks: Record<string, any> = {};
  if (!start && !end) return marks;

  const s = start ? parseDate(start) : null;
  const e = end ? parseDate(end) : null;

  if (s && !e) {
    const k = toISOLocal(s);
    marks[k] = { startingDay: true, endingDay: true, color: "#E7CA66", textColor: "#000" };
    return marks;
  }

  if (!s || !e) return marks;

  const startD = new Date(Math.min(s.getTime(), e.getTime()));
  const endD = new Date(Math.max(s.getTime(), e.getTime()));

  startD.setHours(12, 0, 0, 0);
  endD.setHours(12, 0, 0, 0);

  const cur = new Date(startD);
  while (cur.getTime() <= endD.getTime()) {
    const iso = toISOLocal(cur);
    const isStart = iso === toISOLocal(startD);
    const isEnd = iso === toISOLocal(endD);

    marks[iso] = {
      ...(isStart ? { startingDay: true } : {}),
      ...(isEnd ? { endingDay: true } : {}),
      color: "#E7CA66",
      textColor: "#000",
    };

    cur.setDate(cur.getDate() + 1);
    cur.setHours(12, 0, 0, 0);
  }

  return marks;
};
