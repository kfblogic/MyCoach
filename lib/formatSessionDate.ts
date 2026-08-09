// lib/formatSessionDate.ts
// Format tanggal+jam sesi ala Figma ("25 June 2026 13.00"). Dipakai di
// booking-cancelled/[bookingId].tsx & bookings/index.tsx (list booking).
/**
 * Format rentang sesi ala Figma Home ("4 Jun 2026 10.30 - 12.30") — bulan
 * disingkat dan jam selesai dihitung dari durasi. Booking lama belum menyimpan
 * durasi di dalam `sessions[]`, jadi fallback-nya 60 menit.
 */
export function formatSessionRange(date: string, time: string, durationMinutes?: number | null): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  if (!y || !m || !d || !Number.isFinite(hh)) return `${date} ${time}`;
  const start = new Date(y, m - 1, d, hh, mm || 0);
  const end = new Date(start.getTime() + (durationMinutes && durationMinutes > 0 ? durationMinutes : 60) * 60000);
  const dateLabel = start.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
  const clock = (dt: Date) => `${String(dt.getHours()).padStart(2, "0")}.${String(dt.getMinutes()).padStart(2, "0")}`;
  return `${dateLabel} ${clock(start)} - ${clock(end)}`;
}

export function formatSessionDate(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return `${date} ${time}`;
  const dt = new Date(y, m - 1, d);
  const dateLabel = dt.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
  const timeLabel = time.slice(0, 5).replace(":", ".");
  return `${dateLabel} ${timeLabel}`;
}
