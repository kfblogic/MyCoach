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
import { LinearGradient } from "expo-linear-gradient";
import HeaderActions, { useHeaderContentTop } from "my-coach/components/ui/BackChatHeader";
import {
  ClockIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ArrowPathRoundedSquareIcon,
  TrashIcon,
} from "react-native-heroicons/solid";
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
import { useTheme } from "@hooks/useTheme";
import { goToBookingDetail } from "@lib/trainer/bookingNavigation";
import { useTranslation } from "@lib/i18n/useTranslation";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ACTION_WIDTH = SCREEN_WIDTH * 0.5; // setengah baris

type FilterType = "all" | NotificationType;

type DisplayNotification = {
  id: string;
  type: NotificationType;
  subject: string;
  customer: string;
  category: string;
  dateLabel: string;
  booking_id?: string;
  is_read: boolean;
};

function getIcon(type: NotificationType) {
  switch (type) {
    case "upcoming":
    case "booking_confirmed":
    case "pending_confirm_reminder":
    case "new_booking_request":
      return <ClockIcon size={wp(6)} color="#E7CA66" />;
    case "ongoing":
    case "training_done":
      return <CheckCircleIcon size={wp(6)} color="#C79B44" />;
    case "canceled":
    case "booking_rejected":
    case "booking_cancelled":
      return <ExclamationCircleIcon size={wp(6)} color="#B8860B" />;
    case "rescheduled":
      return <ArrowPathRoundedSquareIcon size={wp(6)} color="#E7CA66" />;
    default:
      return <ClockIcon size={wp(6)} color="#E7CA66" />;
  }
}

// Label badge terjemahan — sebelumnya menampilkan nilai enum mentah dari DB
// (mis. "PENDING_CONFIRM_REMINDER") apa adanya, tidak terbaca & tidak ikut bahasa.
function statusLabel(t: ReturnType<typeof useTranslation>["t"], type: NotificationType): string {
  switch (type) {
    case "upcoming":
      return t("notification", "statusUpcoming");
    case "ongoing":
      return t("notification", "statusOngoing");
    case "canceled":
      return t("notification", "statusCanceled");
    case "rescheduled":
      return t("notification", "statusRescheduled");
    case "booking_confirmed":
      return t("notification", "statusBookingConfirmed");
    case "booking_rejected":
      return t("notification", "statusBookingRejected");
    case "booking_cancelled":
      return t("notification", "statusBookingCancelled");
    case "training_done":
      return t("notification", "statusTrainingDone");
    case "pending_confirm_reminder":
      return t("notification", "statusPendingConfirmReminder");
    case "new_booking_request":
      return t("notification", "statusNewBookingRequest");
    default:
      return String(type).toUpperCase();
  }
}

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
  const { colors } = useTheme();
  const { t } = useTranslation();
  const headerTop = useHeaderContentTop();
  const [activeFilter, setActiveFilter] = React.useState<FilterType>("all");

  const { notifications, loading, error, removeLocal, reload } = useNotifications({
    role: "trainer",
  });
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
          category: data.service_category_name || "Personal Coaching",
          dateLabel: buildDateLabel(n),
          booking_id: n.booking_id || data.booking_id,
          is_read: n.is_read,
        };
      }),
    [notifications]
  );

  const filteredNotifications =
    activeFilter === "all"
      ? displayNotifications
      : displayNotifications.filter((n) => n.type === activeFilter);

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
        <Text
          style={{ fontSize: wp(3.2), marginLeft: 6 }}
          className="text-white font-semibold"
        >
          {t("notification", "delete")}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <LinearGradient
      colors={colors.gradient}
      style={{ flex: 1, paddingBottom: hp(1) }}
    >
      <StatusBar style="light" />

      {/* HEADER (absolute - lihat BackChatHeader.tsx) */}
      <HeaderActions
        backTo="/trainer/"
        title={t("notification", "title")}
        showChatDot={true}
        onPressChat={() =>
          router.push("/trainer/message/TrainerChatList")
        }
      />

      {/* FILTER */}
      <View style={{ paddingTop: headerTop }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: wp(4) }}
        >
          {[
            { key: "all", label: t("notification", "filterAll") },
            { key: "upcoming", label: t("notification", "filterUpcoming") },
            { key: "ongoing", label: t("notification", "filterOngoing") },
            { key: "canceled", label: t("notification", "filterCanceled") },
            { key: "rescheduled", label: t("notification", "filterRescheduled") },
          ].map((f) => {
            const isActive = activeFilter === (f.key as FilterType);
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setActiveFilter(f.key as FilterType)}
                className={`rounded-full mr-3 border ${
                  isActive
                    ? "border-[#E7CA66] bg-[#1C1B1B]"
                    : "border-neutral-700 bg-[#0D0D0D]"
                }`}
                style={{
                  paddingVertical: hp(1.2),
                  paddingHorizontal: wp(4),
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={{ fontSize: wp(3.6) }}
                  className={`${
                    isActive
                      ? "text-[#E7CA66] font-semibold"
                      : "text-neutral-300"
                  }`}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {readIds.length > 0 && (
        <TouchableOpacity
          onPress={handleDeleteAllRead}
          activeOpacity={0.8}
          style={{ paddingHorizontal: wp(4), marginTop: hp(1) }}
        >
          <Text style={{ fontSize: wp(3.2) }} className="text-neutral-400 self-end">
            {t("notification", "deleteAllRead")} ({readIds.length})
          </Text>
        </TouchableOpacity>
      )}

      {/* LIST */}
      <ScrollView
        style={{ marginTop: hp(1.5), paddingHorizontal: wp(4) }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        {loading && (
          <Text
            style={{ fontSize: wp(3.2) }}
            className="text-neutral-400 text-center mt-4"
          >
            {t("notification", "loading")}
          </Text>
        )}

        {error && !loading && (
          <Text
            style={{ fontSize: wp(3.2) }}
            className="text-red-400 text-center mt-4"
          >
            {error}
          </Text>
        )}

        {!loading && filteredNotifications.length === 0 && !error && (
          <Text
            style={{ fontSize: wp(3.2) }}
            className="text-neutral-500 text-center mt-4"
          >
            {t("notification", "empty")}
          </Text>
        )}

        {filteredNotifications.map((item) => {
          const isRescheduled = item.type === "rescheduled";
          const displayType: NotificationType = isRescheduled
            ? "upcoming"
            : item.type;

          return (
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
                    // Notifikasi yang sudah dibaca sedikit diredam opacity-nya
                    opacity: item.is_read ? 0.6 : 1,
                  }}
                  className="bg-[#0F0F0F] border border-neutral-800"
                >
                  {/* ROW TOP */}
                  <View className="flex-row items-start gap-3">
                    <View
                      style={{
                        width: wp(10),
                        height: wp(10),
                        borderRadius: wp(2.5),
                      }}
                      className="bg-[#1C1B1B] items-center justify-center"
                    >
                      {getIcon(displayType)}
                    </View>

                    {/* TEXT */}
                    <View className="flex-1">
                      <Text
                        style={{ fontSize: wp(4) }}
                        className="text-[#E7CA66] font-semibold"
                        numberOfLines={1}
                      >
                        {item.subject}
                      </Text>

                      <Text
                        style={{ fontSize: wp(3.45) }}
                        className="text-neutral-200 mt-[2px]"
                        numberOfLines={1}
                      >
                        {item.customer}
                      </Text>
                      <Text
                        style={{ fontSize: wp(3.2) }}
                        className="text-neutral-400"
                        numberOfLines={1}
                      >
                        {item.category}
                      </Text>
                    </View>
                  </View>

                  {/* DATE + BADGES */}
                  <View className="flex-row items-center justify-between mt-2.5">
                    <Text
                      style={{ fontSize: wp(3) }}
                      className="text-neutral-500"
                    >
                      {item.dateLabel}
                    </Text>

                    <View className="flex-row items-center gap-2">
                      <View
                        style={{
                          borderWidth: 1,
                          borderRadius: wp(1.8),
                          paddingVertical: hp(0.25),
                          paddingHorizontal: wp(2.8),
                        }}
                        className={
                          displayType === "upcoming" || displayType === "pending_confirm_reminder" || displayType === "new_booking_request"
                            ? "border-[#E7CA66] bg-[#1B1A17]"
                            : displayType === "ongoing" || displayType === "booking_confirmed" || displayType === "training_done"
                            ? "border-[#4AAFFF] bg-[#1B1A17]"
                            : displayType === "canceled" || displayType === "booking_rejected" || displayType === "booking_cancelled"
                            ? "border-[#D9534F] bg-[#1B1A17]"
                            : "border-[#D9534F] bg-[#1B1A17]"
                        }
                      >
                        <Text
                          style={{ fontSize: wp(2.7) }}
                          className={
                            displayType === "upcoming" || displayType === "pending_confirm_reminder" || displayType === "new_booking_request"
                              ? "text-[#E7CA66] font-bold"
                              : displayType === "ongoing" || displayType === "booking_confirmed" || displayType === "training_done"
                              ? "text-[#4AAFFF] font-bold"
                              : "text-[#D9534F] font-bold"
                          }
                        >
                          {statusLabel(t, displayType)}
                        </Text>
                      </View>

                      {isRescheduled && (
                        <View
                          style={{
                            borderWidth: 1,
                            borderRadius: wp(1.8),
                            paddingVertical: hp(0.25),
                            paddingHorizontal: wp(2.8),
                          }}
                          className="border-[#C79B44] bg-[#1C1B1B]"
                        >
                          <Text
                            style={{ fontSize: wp(2.65) }}
                            className="text-[#C79B44] font-bold"
                          >
                            {t("notification", "statusRescheduled")}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </ReanimatedSwipeable>
          );
        })}

        <View style={{ height: hp(7) }} />
      </ScrollView>
    </LinearGradient>
  );
}
