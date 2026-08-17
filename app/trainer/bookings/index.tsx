// app/trainer/bookings/index.tsx
import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@hooks/useTheme";
import { useTrainerBookingsRealtime } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import BookingProgressCard from "@components/trainer/BookingProgressCard";
import { TAB_BAR_SPACER_HEIGHT } from "@components/trainer/TrainerTabBar";
import { useTranslation } from "@lib/i18n/useTranslation";
import { C } from "@components/auth/AuthTokens";

type Tab = "active" | "completed" | "cancelled";

export default function TrainerBookingsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { bookings, loading, reload } = useTrainerBookingsRealtime();
  const { reschedDraft } = useRescheduleDraft();
  const [tab, setTab] = useState<Tab>("active");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    if (tab === "active") return bookings.filter((b) => ["ongoing", "upcoming", "pending_payment"].includes(b.status_group));
    if (tab === "completed") return bookings.filter((b) => b.status_group === "completed");
    return bookings.filter((b) => b.status_group === "cancelled");
  }, [bookings, tab]);

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, paddingTop: 50 }}>
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: "800", paddingHorizontal: 20, marginBottom: 16 }}>
        {t("bookings", "title").toUpperCase()}
      </Text>

      <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 20, marginBottom: 16 }}>
        {([
          { key: "active", labelKey: "active" },
          { key: "completed", labelKey: "completed" },
          { key: "cancelled", labelKey: "cancelled" },
        ] as const).map((pill) => {
          const active = tab === pill.key;
          return (
            <TouchableOpacity
              key={pill.key}
              onPress={() => setTab(pill.key)}
              style={{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, backgroundColor: active ? "#E7CA66" : colors.surface, borderWidth: 1, borderColor: active ? "#E7CA66" : colors.border }}
            >
              <Text style={{ color: active ? "#1C1C1C" : colors.subtext, fontWeight: "700" }}>{t("bookings", pill.labelKey)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator color="#E7CA66" style={{ marginTop: 20 }} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACER_HEIGHT }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {filtered.length === 0 ? (
            <Text style={{ color: colors.subtext, fontStyle: "italic", marginTop: 20 }}>{t("bookings", "noBookings")}</Text>
          ) : (
            filtered.map((b) => (
              <BookingProgressCard key={b.id} booking={b} colors={colors} isReschedulePending={reschedDraft?.bookingId === b.id} />
            ))
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}
