// components/trainer/BookingProgressCard.tsx
import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import type { TrainerHistoryBooking } from "@hooks/trainer/useTrainerBookingsRealtime";
import { getGroupStyleByHash } from "@components/auth/categoryGroupStyle";
import { getCategoryAccent, getCategoryIcon, hasCategoryIcon } from "@lib/icons/categoryIcon";
import { goToBookingDetail } from "@lib/trainer/bookingNavigation";
import { sessionProgress, ProgressBar } from "@ui/BookingProgress";
import { useTranslation } from "@lib/i18n/useTranslation";
import { formatSessionDate } from "@lib/formatSessionDate";

type T = ReturnType<typeof useTranslation>["t"];

export function memberCountLabel(b: TrainerHistoryBooking, t: T) {
  const ids = b.members?.member_ids ?? [];
  if (ids.length > 2) return t("common", "group");
  if (ids.length === 2) return t("common", "couple");
  return t("common", "single");
}

export function memberNamesLabel(b: TrainerHistoryBooking, t: T) {
  const extra = (b.members?.member_ids?.length ?? 0) - 1;
  if (extra <= 0) return b.customer_name;
  if (extra === 1) return `${b.customer_name} ${t("common", "andOneOther")}`;
  return `${b.customer_name} ${t("common", "andMore").replace("{n}", String(extra))}`;
}

export { sessionProgress, ProgressBar } from "@ui/BookingProgress";

type Props = {
  booking: TrainerHistoryBooking;
  colors: any;
  isReschedulePending?: boolean;
  categoryColor?: string;
  // Member Detail sudah punya header nama+avatar sendiri di atas kartu — baris nama
  // di sini jadi redundan dan tidak ada di Figma "Members Details" (beda dari tab
  // Bookings yang menampilkan banyak customer sekaligus, jadi nama tetap perlu di sana).
  hideMemberNames?: boolean;
  // Figma "Members Details" & Bookings tab menampilkan tombol "Confirm Reschedule"
  // langsung di kartu saat isReschedulePending — sebelumnya cuma badge pasif tanpa aksi.
  onConfirmReschedule?: () => void;
  confirmingReschedule?: boolean;
};

export default function BookingProgressCard({ booking, colors, isReschedulePending, categoryColor, hideMemberNames, onConfirmReschedule, confirmingReschedule }: Props) {
  const { t } = useTranslation();
  const { done, total } = sessionProgress(booking);
  const nextSession = booking.sessions.find(
    (s) => (s.status ?? "").toLowerCase() !== "completed" && (s.status ?? "").toLowerCase() !== "cancelled"
  );
  // Untuk booking selesai maupun batal, sesi yang relevan adalah yang terakhir
  // — bukan sesi aktif berikutnya, yang memang tidak ada.
  const isClosed = booking.status_group === "completed" || booking.status_group === "cancelled";
  const shownSession = isClosed
    ? booking.sessions[booking.sessions.length - 1] ?? nextSession
    : nextSession;
  // "Booking Confirmation" = belum ada satu pun sesi yang dikonfirmasi.
  // Begitu sebagian sudah dikonfirmasi, badge berubah jadi "Pending Confirmation"
  // (sesuai 2 varian badge di Figma) — bukan tetap merah "Booking Confirmation".
  const liveSessions = booking.sessions.filter((s) => (s.status ?? "").toLowerCase() !== "cancelled");
  const pendingCount = liveSessions.filter((s) => (s.status ?? "").toLowerCase() === "pending_confirmation").length;
  const isPendingConfirm = pendingCount > 0;
  const isAllPending = pendingCount > 0 && pendingCount === liveSessions.length;
  // Kategori yang dikenal memakai badge + warna aksen resminya (sama dengan sisi
  // customer). getGroupStyleByHash cuma cadangan untuk nama kategori tak dikenal —
  // sebelumnya selalu dipakai, jadi "Fitness" bisa tampil hijau berikon peta.
  const knownCategory = hasCategoryIcon(booking.category_name);
  const { Icon: HashIcon, fg: hashedColor } = getGroupStyleByHash(
    booking.category_id || booking.category_name || booking.id
  );
  const CategoryBadge = getCategoryIcon(booking.category_name);
  const catColor =
    categoryColor ?? (knownCategory ? getCategoryAccent(booking.category_name).main : hashedColor);

  return (
    <TouchableOpacity
      onPress={() => goToBookingDetail(booking.id, booking.status_group)}
      style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 10 }}
    >
      {!hideMemberNames && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <Image
            source={{ uri: booking.customer_avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(booking.customer_name)}&background=2b2b2b&color=facc15` }}
            style={{ width: 24, height: 24, borderRadius: 12 }}
          />
          <Text style={{ color: colors.text, fontSize: 12, flex: 1 }} numberOfLines={1}>
            {memberNamesLabel(booking, t)}
          </Text>
        </View>
      )}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {knownCategory ? (
            <CategoryBadge width={20} height={20} />
          ) : (
            <HashIcon size={14} color={catColor} />
          )}
          <Text style={{ color: catColor, fontWeight: "700" }}>{booking.category_name ?? t("common", "training")}</Text>
        </View>
        <Text style={{ color: colors.subtext, fontSize: 12 }}>{memberCountLabel(booking, t)}</Text>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ color: colors.subtext, fontSize: 12 }}>
          {/* Booking batal tidak punya sesi berikutnya: `nextSession` selalu
              kosong, jadi kartunya jatuh ke first_date dan tetap melabelinya
              "Sesi Berikutnya" — tanggal yang tidak akan pernah terjadi.
              Cacat yang sama sudah diperbaiki di kartu booking customer. */}
          {booking.status_group === "completed"
            ? t("common", "completedIn")
            : booking.status_group === "cancelled"
              ? t("common", "cancelledOn")
              : t("common", "nextSession")}
        </Text>
        <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
          {/* Dulu "2026-08-12 09:30" — ISO mentah, satu-satunya di aplikasi. */}
          {shownSession
            ? formatSessionDate(shownSession.date, shownSession.time)
            : booking.first_date
              ? formatSessionDate(booking.first_date, "")
              : "-"}
        </Text>
      </View>

      {isPendingConfirm && (
        <View style={{ alignSelf: "flex-start", marginTop: 8, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: isAllPending ? "#302423" : "#2F2821" }}>
          <Text style={{ color: isAllPending ? "#E56D61" : "#E0974D", fontSize: 11, fontWeight: "600" }}>
            {t("common", isAllPending ? "bookingConfirmation" : "pendingConfirmation")}
          </Text>
        </View>
      )}
      {isReschedulePending && (
        <View style={{ alignSelf: "flex-start", marginTop: 8, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: "#302423" }}>
          <Text style={{ color: "#E56D61", fontSize: 11, fontWeight: "600" }}>{t("common", "reschedulingConfirmation")}</Text>
        </View>
      )}

      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
        <Text style={{ color: colors.subtext, fontSize: 11 }}>{t("common", "session")}</Text>
        <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{done} / {total}</Text>
      </View>
      <ProgressBar done={done} total={total} color={catColor} />

      {isReschedulePending && onConfirmReschedule && (
        <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 10 }}>
          <TouchableOpacity
            onPress={onConfirmReschedule}
            disabled={confirmingReschedule}
            style={{ backgroundColor: "#3D3417", borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8, opacity: confirmingReschedule ? 0.6 : 1 }}
          >
            <Text style={{ color: "#EFD36A", fontWeight: "700", fontSize: 12 }}>
              {confirmingReschedule ? "..." : t("common", "confirmReschedule")}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}
