import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { svgIcon } from "@lib/icons";
import AnnouncementSvg from "@icons/announcement.svg";

const AnnouncementIcon = svgIcon(AnnouncementSvg);
import { useNotifications, type AppNotification } from "@hooks/useNotifications";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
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
    if (!item.is_read) {
      supabase.from("notifications").update({ is_read: true }).eq("id", item.id).then();
    }
    if (!item.booking_id) return;
    router.push(`/customer/booking-detail/${item.booking_id}` as never);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={openBooking}
      style={{
        flexDirection: "row",
        gap: cw(3.4),
        backgroundColor: C.surface,
        borderRadius: cw(3.2),
        paddingVertical: cw(3.6),
        paddingHorizontal: cw(3.6),
        marginBottom: hp("1.2%"),
        opacity: item.is_read ? 0.6 : 1,
      }}
    >
      <AnnouncementIcon size={cw(4.4)} color={C.textPrimary} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(4), color: C.textPrimary }}>{item.title}</Text>
        {item.message ? (
          <Text
            numberOfLines={2}
            style={{
              fontFamily: F.body,
              fontSize: cw(3.4),
              color: C.textSecondary,
              marginTop: cw(1),
              lineHeight: cw(4.8),
            }}
          >
            {item.message}
          </Text>
        ) : null}
        <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textMuted, marginTop: cw(1.6) }}>
          {formatWhen(item.created_at)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function CustomerNotifications() {
  const { notifications, loading, reload, removeLocal } = useNotifications({ role: "customer" });
  const headerTop = useHeaderContentTop();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const readIds = useMemo(
    () => notifications.filter((n) => n.is_read).map((n) => n.id),
    [notifications]
  );

  const handleDeleteAllRead = () => {
    if (!readIds.length) return;
    showAppAlert({
      type: "warning",
      title: "Hapus Notifikasi Terbaca",
      message: "Hapus semua notifikasi yang sudah kamu baca?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus",
          style: "destructive",
          onPress: async () => {
            const ids = readIds;
            ids.forEach(removeLocal);
            const { error } = await supabase.from("notifications").delete().in("id", ids);
            if (error) {
              showAppAlert({ type: "error", title: "Gagal", message: "Tidak bisa menghapus notifikasi." });
            }
          },
        },
      ],
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions
        backTo="back"
        title="Notification"
        forceDark
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: cw(4.3),
          paddingTop: headerTop,
          paddingBottom: TAB_BAR_SPACER_HEIGHT,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {readIds.length > 0 && (
          <TouchableOpacity onPress={handleDeleteAllRead} activeOpacity={0.8} style={{ marginBottom: hp("1.4%") }}>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textMuted, textAlign: "right" }}>
              Hapus semua yang sudah dibaca ({readIds.length})
            </Text>
          </TouchableOpacity>
        )}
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
