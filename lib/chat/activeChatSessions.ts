// lib/chat/activeChatSessions.ts
// Satu aturan "booking ini masih layak dichat", dipakai daftar chat customer
// maupun trainer. Sebelumnya dua hook menyalin fungsi yang sama dan sama-sama
// hanya menghitung status `upcoming`/`ongoing` — akibatnya booking yang baru
// dibuat (`pending_confirmation`) tidak memunculkan lawan bicara sama sekali,
// padahal justru di titik itu customer perlu bertanya ("Ask Availability" di
// Coach Profile mengarah ke chat).
const CLOSED = new Set(["cancelled", "canceled", "rejected", "completed", "expired"]);

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function hasActiveChatSessions(sessions: any[]): boolean {
  if (!Array.isArray(sessions) || !sessions.length) return false;
  const t = todayStr();
  return sessions.some((s) => {
    const date = s?.date as string | undefined;
    if (!date || date < t) return false;
    return !CLOSED.has(String(s?.status ?? "upcoming").toLowerCase());
  });
}
