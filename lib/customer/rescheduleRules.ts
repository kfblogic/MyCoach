// lib/customer/rescheduleRules.ts
// Aturan boleh-tidaknya customer mengubah jadwal satu sesi.

/**
 * Sama dengan MIN_LEAD_HOURS di daftar slot & validasi checkout, dan selaras
 * dengan window notifikasi konfirmasi trainer (auto-cancel T-30 menit).
 * Mengubah nilai ini tanpa mengubah keduanya akan membuat customer bisa memilih
 * jam yang lalu ditolak di tempat lain.
 */
export const MIN_RESCHEDULE_LEAD_HOURS = 1;

export type ReschedulableSession = { date: string; time: string; status?: string };

/**
 * Sesi hanya bisa diubah kalau belum berjalan/selesai/batal DAN masih lebih dari
 * lead time dari sekarang. Guard ini juga harus ditegakkan di sisi server —
 * pemeriksaan di UI saja adalah lubang yang klasik.
 */
export function canRescheduleSession(s: ReschedulableSession, now: Date = new Date()): boolean {
  const status = (s.status ?? "").toLowerCase();
  if (["completed", "cancelled", "ongoing", "in_progress", "cancel_pending"].includes(status)) return false;

  const hm = s.time.length >= 5 ? s.time.slice(0, 5) : "00:00";
  const start = new Date(`${s.date}T${hm}:00`);
  if (Number.isNaN(start.getTime())) return false;

  const diffHours = (start.getTime() - now.getTime()) / (1000 * 60 * 60);
  return diffHours >= MIN_RESCHEDULE_LEAD_HOURS;
}
