// lib/formatSessionDate.ts
// Format tanggal+jam sesi ala Figma ("25 June 2026 13.00"). Dipakai di
// booking-cancelled/[bookingId].tsx & bookings/index.tsx (list booking).
export function formatSessionDate(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return `${date} ${time}`;
  const dt = new Date(y, m - 1, d);
  const dateLabel = dt.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" });
  const timeLabel = time.slice(0, 5).replace(":", ".");
  return `${dateLabel} ${timeLabel}`;
}
