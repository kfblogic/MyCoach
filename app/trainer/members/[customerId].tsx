// app/trainer/members/[customerId].tsx
import React, { useMemo, useState } from "react";
import { View, Text, Image, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import { useTheme } from "@hooks/useTheme";
import { useTrainerBookingsRealtime } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import BookingProgressCard from "@components/trainer/BookingProgressCard";

export default function MemberDetailScreen() {
  const { colors } = useTheme();
  const { customerId, name, avatar } = useLocalSearchParams<{ customerId: string; name?: string; avatar?: string }>();
  const { bookings, loading, reload } = useTrainerBookingsRealtime();
  const { reschedDraft } = useRescheduleDraft();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const memberBookings = useMemo(() => bookings.filter((b) => b.customer_id === customerId), [bookings, customerId]);
  const active = useMemo(() => memberBookings.filter((b) => ["ongoing", "upcoming"].includes(b.status_group)), [memberBookings]);
  const history = useMemo(() => memberBookings.filter((b) => b.status_group === "completed"), [memberBookings]);

  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="back" title="Bookings" hideChat />

      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 14, padding: 14, marginTop: 40, marginBottom: 20, borderWidth: 1, borderColor: colors.border }}>
        <Image
          source={{ uri: (avatar as string) || `https://ui-avatars.com/api/?name=${encodeURIComponent((name as string) || "Member")}&background=2b2b2b&color=facc15` }}
          style={{ width: 48, height: 48, borderRadius: 24, marginRight: 12 }}
        />
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>{name ?? "Member"}</Text>
      </View>

      {loading ? (
        <ActivityIndicator color="#E7CA66" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 10 }}>{active.length} Active Bookings</Text>
          {active.length === 0 ? (
            <Text style={{ color: colors.subtext, fontSize: 13, fontStyle: "italic", marginBottom: 16 }}>Tidak ada booking aktif.</Text>
          ) : (
            active.map((b) => (
              <BookingProgressCard key={b.id} booking={b} colors={colors} isReschedulePending={reschedDraft?.bookingId === b.id} />
            ))
          )}

          <Text style={{ color: colors.text, fontWeight: "700", marginTop: 12, marginBottom: 10 }}>History</Text>
          {history.length === 0 ? (
            <Text style={{ color: colors.subtext, fontSize: 13, fontStyle: "italic" }}>Belum ada riwayat.</Text>
          ) : (
            history.map((b) => <BookingProgressCard key={b.id} booking={b} colors={colors} />)
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}
