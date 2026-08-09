// app/trainer/notifications/index.tsx
import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TouchableWithoutFeedback,
  Dimensions,
  RefreshControl,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { MegaphoneIcon } from "react-native-heroicons/outline";
import { TrashIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { router } from "expo-router";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";

import {
  useNotifications,
  type AppNotification,
  type NotificationType,
} from "@hooks/useNotifications";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
import { goToBookingDetail } from "@lib/trainer/bookingNavigation";
import { useTrainerChatList } from "@hooks/trainer/useTrainerChatList";
import { useTranslation } from "@lib/i18n/useTranslation";
import { C, F } from "@components/auth/AuthTokens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ACTION_WIDTH = SCREEN_WIDTH * 0.5; // setengah baris

type DisplayNotification = {
  id: string;
  type: NotificationType;
  subject: string;
  customer: string;
  category: string | null;
  dateLabel: string;
  booking_id?: string;
  is_read: boolean;
};

// helper label tanggal tetap sama
function buildDateLabel(n: AppNotification): string {
  const data = n.data || {};

  if (n.type === "canceled") {
    if (data.session_date && data.session_time) {
      return `${data.session_date} • ${data.session_time}`;
    }
  }

  if (Array.isArray(data.sessions) && data.sessions.length > 0) {
    const s0 = data.sessions[0];
    if (s0?.date && s0?.time) {
      const t = (s0.time as string).slice(0, 5);
      return `${s0.date} • ${t}`;
    }
  }

  try {
    const d = new Date(n.created_at);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  } catch {}

  return n.created_at;
}

export default function TrainerNotificationScreen() {
  const { t } = useTranslation();

  const { notifications, loading, error, removeLocal, reload } = useNotifications({
    role: "trainer",
  });
  const { chats } = useTrainerChatList();
  const hasUnreadChat = chats.some((c) => c.unread > 0);
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const displayNotifications: DisplayNotification[] = useMemo(
    () =>
      notifications.map((n) => {
        const data = n.data || {};

        return {
          id: n.id,
          type: n.type,
          subject: n.title,
          customer: data.customer_name || "Customer",
          // Jangan mengarang nama kategori: notifikasi lama (dibuat sebelum trigger
          // menyertakan service_category_name) dulu selalu tampil "Personal Coaching"
          // walau bookingnya Fitness.
          category: data.service_category_name || null,
          dateLabel: buildDateLabel(n),
          booking_id: n.booking_id || data.booking_id,
          is_read: n.is_read,
        };
      }),
    [notifications]
  );

  const handleDelete = async (id: string) => {
    // Optimistic: langsung hilangkan dulu
    removeLocal(id);

    try {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id);

      if (error) {
        console.error(error);
        showAppAlert({ type: "error", title: "Gagal", message: "Tidak bisa menghapus notifikasi." });
        // kalau gagal, ideally fetch ulang; minimal kasih info ke user
      }
      // realtime DELETE tetap akan datang tapi sudah tidak ada di list -> no-op
    } catch (e) {
      console.error(e);
      showAppAlert({ type: "error", title: "Gagal", message: "Terjadi kesalahan saat menghapus notifikasi." });
    }
  };

  const readIds = useMemo(
    () => displayNotifications.filter((n) => n.is_read).map((n) => n.id),
    [displayNotifications]
  );

  const handleDeleteAllRead = () => {
    if (!readIds.length) return;
    showAppAlert({
      type: "warning",
      title: t("notification", "deleteAllReadTitle"),
      message: t("notification", "deleteAllReadConfirm"),
      actions: [
        { label: t("notification", "cancel"), style: "cancel" },
        {
          label: t("notification", "delete"),
          style: "destructive",
          onPress: async () => {
            const ids = readIds;
            ids.forEach(removeLocal);
            const { error } = await supabase.from("notifications").delete().in("id", ids);
            if (error) {
              console.error(error);
              showAppAlert({ type: "error", title: "Gagal", message: "Tidak bisa menghapus notifikasi." });
            }
          },
        },
      ],
    });
  };

  // actions di kanan, lebar setengah card
  const renderRightActions = (id: string) => (
    <View
      style={{
        width: ACTION_WIDTH,
        marginLeft: 8,
        height: "100%",
        justifyContent: "center",
        alignItems: "flex-end",
      }}
    >
      <TouchableOpacity
        onPress={() => handleDelete(id)}
        activeOpacity={0.9}
        style={{
          height: "85%",
          width: "100%",
          borderRadius: wp(2.5),
          backgroundColor: "#dc2626",
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "row",
        }}
      >
        <TrashIcon size={wp(5)} color="#fff" />
        <Text style={{ fontSize: wp(3.2), marginLeft: 6, color: "#fff", fontWeight: "600" }}>
          {t("notification", "delete")}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingBottom: hp(1) }}>
      <StatusBar style="light" />

      {/* HEADER */}
      <View style={{ paddingTop: hp(9), paddingBottom: hp(2) }}>
        <HeaderActions
          backTo="/trainer/"
          title={t("notification", "title")}
          showChatDot={hasUnreadChat}
          onPressChat={() => router.push("/trainer/message/TrainerChatList")}
          forceDark
        />
      </View>

      {readIds.length > 0 && (
        <TouchableOpacity
          onPress={handleDeleteAllRead}
          activeOpacity={0.8}
          style={{ paddingHorizontal: wp(4), marginBottom: hp(1) }}
        >
          <Text style={{ fontSize: wp(3.2), color: C.textMuted, textAlign: "right" }}>
            {t("notification", "deleteAllRead")} ({readIds.length})
          </Text>
        </TouchableOpacity>
      )}

      {/* LIST — flat, 1 ikon generik untuk semua tipe, sesuai Figma (tanpa filter/badge) */}
      <ScrollView
        style={{ marginTop: hp(0.5), paddingHorizontal: wp(4) }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
      >
        {loading && (
          <Text style={{ fontSize: wp(3.2), color: C.textSecondary, textAlign: "center", marginTop: hp(2), fontFamily: F.body }}>
            {t("notification", "loading")}
          </Text>
        )}

        {error && !loading && (
          <Text style={{ fontSize: wp(3.2), color: C.error, textAlign: "center", marginTop: hp(2) }}>
            {error}
          </Text>
        )}

        {!loading && displayNotifications.length === 0 && !error && (
          <Text style={{ fontSize: wp(3.2), color: C.textMuted, textAlign: "center", marginTop: hp(2), fontFamily: F.body }}>
            {t("notification", "empty")}
          </Text>
        )}

        {displayNotifications.map((item) => (
          <ReanimatedSwipeable
            key={item.id}
            // hanya aksi di kanan (geser ke kiri)
            overshootRight={false}
            overshootLeft={false}
            friction={2}
            leftThreshold={0}
            rightThreshold={ACTION_WIDTH / 2}
            renderRightActions={() => renderRightActions(item.id)}
          >
            <TouchableWithoutFeedback onPress={() => {
              // Set status menjadi sudah dibaca di database
              if (!item.is_read) {
                supabase.from("notifications")
                  .update({ is_read: true })
                  .eq("id", item.id)
                  .then(); // kita jalankan asinkron tanpa menahan navigasi
              }

              if (item.booking_id) {
                const cancelled =
                  item.type === "canceled" || item.type === "booking_cancelled";
                goToBookingDetail(item.booking_id, cancelled ? "cancelled" : "active");
              } else {
                router.push("/trainer/history");
              }
            }}>
              <View
                style={{
                  paddingVertical: hp(1.6),
                  paddingHorizontal: wp(3.2),
                  borderRadius: wp(2.5),
                  marginBottom: hp(1.1),
                  backgroundColor: C.surface,
                  // Notifikasi yang sudah dibaca sedikit diredam opacity-nya
                  opacity: item.is_read ? 0.6 : 1,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <View
                    style={{
                      width: wp(10),
                      height: wp(10),
                      borderRadius: wp(2.5),
                      backgroundColor: C.surfaceAlt,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MegaphoneIcon size={wp(5)} color={C.textSecondary} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: wp(4), color: C.textPrimary, fontWeight: "700" }} numberOfLines={1}>
                      {item.subject}
                    </Text>
                    <Text style={{ fontSize: wp(3.4), color: C.textSecondary, marginTop: 2, fontFamily: F.body }} numberOfLines={2}>
                      {item.category ? `${item.customer} • ${item.category}` : item.customer}
                    </Text>
                    <Text style={{ fontSize: wp(3), color: C.textMuted, marginTop: 6 }}>
                      {item.dateLabel}
                    </Text>
                  </View>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </ReanimatedSwipeable>
        ))}

        <View style={{ height: hp(7) }} />
      </ScrollView>
    </View>
  );
}
