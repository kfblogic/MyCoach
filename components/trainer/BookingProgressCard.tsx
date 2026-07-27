// components/trainer/BookingProgressCard.tsx
import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import type { TrainerHistoryBooking } from "@hooks/trainer/useTrainerBookingsRealtime";
import { getGroupStyleByHash } from "@components/auth/categoryGroupStyle";
import { goToBookingDetail } from "@lib/trainer/bookingNavigation";
import { useTranslation } from "@lib/i18n/useTranslation";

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

export function sessionProgress(b: { sessions: { status?: string }[]; status_group: string }) {
  const total = b.sessions.length || 1;
  const done = b.sessions.filter((s) => ["completed", "ongoing"].includes((s.status ?? "").toLowerCase())).length;
  return { done: b.status_group === "completed" ? total : Math.min(done, total), total };
}

export function ProgressBar({ done, total, color }: { done: number; total: number; color: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 4, marginTop: 8 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i < done ? color : "#3A3A3A" }} />
      ))}
    </View>
  );
}

type Props = {
  booking: TrainerHistoryBooking;
  colors: any;
  isReschedulePending?: boolean;
  categoryColor?: string;
};

export default function BookingProgressCard({ booking, colors, isReschedulePending, categoryColor }: Props) {
  const { t } = useTranslation();
  const { done, total } = sessionProgress(booking);
  const nextSession = booking.sessions.find(
    (s) => (s.status ?? "").toLowerCase() !== "completed" && (s.status ?? "").toLowerCase() !== "cancelled"
  );
  // "Booking Confirmation" = belum ada satu pun sesi yang dikonfirmasi.
  // Begitu sebagian sudah dikonfirmasi, badge berubah jadi "Pending Confirmation"
  // (sesuai 2 varian badge di Figma) — bukan tetap merah "Booking Confirmation".
  const liveSessions = booking.sessions.filter((s) => (s.status ?? "").toLowerCase() !== "cancelled");
  const pendingCount = liveSessions.filter((s) => (s.status ?? "").toLowerCase() === "pending_confirmation").length;
  const isPendingConfirm = pendingCount > 0;
  const isAllPending = pendingCount > 0 && pendingCount === liveSessions.length;
  const { Icon: CatIcon, fg: hashedColor } = getGroupStyleByHash(booking.category_id || booking.category_name || booking.id);
  const catColor = categoryColor ?? hashedColor;

  return (
    <TouchableOpacity
      onPress={() => goToBookingDetail(booking.id, booking.status_group)}
      style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 10 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <Image
          source={{ uri: booking.customer_avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(booking.customer_name)}&background=2b2b2b&color=facc15` }}
          style={{ width: 24, height: 24, borderRadius: 12 }}
        />
        <Text style={{ color: colors.text, fontSize: 12, flex: 1 }} numberOfLines={1}>
          {memberNamesLabel(booking, t)}
        </Text>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CatIcon size={14} color={catColor} />
          <Text style={{ color: catColor, fontWeight: "700" }}>{booking.category_name ?? t("common", "training")}</Text>
        </View>
        <Text style={{ color: colors.subtext, fontSize: 12 }}>{memberCountLabel(booking, t)}</Text>
      </View>
      <Text style={{ color: colors.subtext, fontSize: 12 }}>
        {booking.status_group === "completed" ? t("common", "completedIn") : t("common", "nextSession")}
      </Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
        {nextSession ? `${nextSession.date} ${nextSession.time}` : booking.first_date ?? "-"}
      </Text>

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
    </TouchableOpacity>
  );
}
