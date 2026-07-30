import React, { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { MegaphoneIcon } from "react-native-heroicons/solid";
import HeaderActions from "@ui/BackChatHeader";
import { useNotifications, type AppNotification } from "@hooks/useNotifications";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";

function formatWhen(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date} ${time}`;
}

function NotificationRow({ item }: { item: AppNotification }) {
  const openBooking = () => {
    if (!item.booking_id) return;
    // TEMPORARY: /customer/booking-detail/[bookingId] lands in Fase 3. Until then
    // point at the existing activity screen so this is never a dead link.
    router.push("/customer/activity" as never);
  };

  return (
    <TouchableOpacity
      activeOpacity={item.booking_id ? 0.85 : 1}
      disabled={!item.booking_id}
      onPress={openBooking}
      style={{
        flexDirection: "row",
        gap: wp("3%"),
        backgroundColor: C.surface,
        borderRadius: cw(3.5),
        padding: cw(4),
        marginBottom: hp("1.4%"),
      }}
    >
      <MegaphoneIcon size={cw(5)} color={C.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.7), color: C.textPrimary }}>
          {item.title}
        </Text>
        {item.message ? (
          <Text
            numberOfLines={2}
            style={{
              fontFamily: F.body,
              fontSize: cw(3.2),
              color: C.textSecondary,
              marginTop: cw(1),
              lineHeight: cw(4.6),
            }}
          >
            {item.message}
          </Text>
        ) : null}
        <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textMuted, marginTop: cw(1.5) }}>
          {formatWhen(item.created_at)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function CustomerNotifications() {
  const { notifications, loading, reload } = useNotifications({ role: "customer" });
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" title="Notification" />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp("5%"),
          paddingTop: hp("13%"),
          paddingBottom: TAB_BAR_SPACER_HEIGHT,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {loading && notifications.length === 0 ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: hp("6%") }} />
        ) : notifications.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.4),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: hp("10%"),
            }}
          >
            No notifications yet.
          </Text>
        ) : (
          notifications.map((n) => <NotificationRow key={n.id} item={n} />)
        )}
      </ScrollView>
    </View>
  );
}
