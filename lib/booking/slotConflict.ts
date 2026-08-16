// lib/booking/slotConflict.ts
//
// Sesi mana yang membuat sebuah jam dianggap terpakai.
//
// Status hidup PER-SESI di dalam jsonb `bookings.sessions` — tabel `bookings`
// sendiri tidak punya kolom `status`. Menyaringnya di sisi server membuat
// PostgREST menolak seluruh permintaan, yang berarti nol bentrok terdeteksi dan
// customer bisa memesan jam yang sudah dipakai trainer.
const FREED = ["cancelled", "cancel_pending", "completed"];

/** True bila sesi ini masih memegang jamnya. Status tidak dikenal dianggap memegang. */
export function blocksSlot(status?: string | null): boolean {
  return !FREED.includes(String(status ?? ""));
}
