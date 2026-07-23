// lib/trainer/bookingNavigation.ts
import { router } from "expo-router";

// Cancelled bookings punya layar detail sendiri (full-screen, tanpa tab Detail/Session/Attachments —
// lihat app/trainer/booking-cancelled/[bookingId].tsx). Booking status lain masuk ke shell tabbed baru.
export function goToBookingDetail(bookingId: string, statusGroup: string) {
  if (statusGroup === "cancelled") {
    router.push({ pathname: "/trainer/booking-cancelled/[bookingId]", params: { bookingId } });
    return;
  }
  router.push({ pathname: "/trainer/booking-detail/[bookingId]", params: { bookingId } });
}
