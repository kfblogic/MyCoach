// app/customer/bookings/index.tsx — Figma_Customer/Bookings/Bookings/*.png
import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Image, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { CategoryIcon } from "@lib/icons/categoryIcon";
import { ProgressBar, sessionProgress } from "@ui/BookingProgress";
import { CategoryLoader } from "@ui/CategoryLoader";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";
import { useBookingsRealtime, type EnrichedBooking } from "@hooks/useBookingsRealtime";
import { formatSessionDate } from "@lib/formatSessionDate";

const TABS = [
  { key: "active", label: "Active" },
  { key: "need_payment", label: "Need Payment" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

function typeLabel(b: EnrichedBooking): string {
  const t = (b.booking_type ?? "single").toLowerCase();
  if (t === "couple") return "Couple";
  if (t === "group") return "Group";
  if (t === "corporate") return "Corporate";
  return "Single";
}

/** Badge status mengikuti keadaan sesi, bukan sekadar status_group. */
function statusBadge(b: EnrichedBooking): { label: string; color: string; bg: string } | null {
  const active = b.sessions.filter((s) => (s.status ?? "").toLowerCase() !== "cancelled");
  if (!active.length) return null;
  const pending = active.filter((s) => (s.status ?? "").toLowerCase() === "pending_confirmation");
  if (!pending.length) return null;
  if (pending.length === active.length) {
    return { label: "Pending Coach Confirmation", color: "#EFD36A", bg: "#312E24" };
  }
  return { label: "Pending Confirmation", color: "#E0974D", bg: "#2F2821" };
}

function BookingCard({ booking, tab }: { booking: EnrichedBooking; tab: TabKey }) {
  const { done, total } = sessionProgress(booking);
  const badge = statusBadge(booking);
  const categoryName = booking.category_names[0] ?? "Training";

  const next = booking.sessions.find(
    (s) => !["completed", "cancelled"].includes((s.status ?? "").toLowerCase())
  );
  const last = booking.sessions[booking.sessions.length - 1];
  const isDone = tab === "completed";
  const shown = isDone ? last : next ?? booking.sessions[0];

  const open = () => router.push(`/customer/booking-detail/${booking.id}` as never);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={open}
      style={{
        backgroundColor: C.surface,
        borderRadius: cw(3.5),
        padding: cw(3.8),
        marginBottom: hp("1.6%"),
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2.5) }}>
        <CategoryIcon name={categoryName} size={cw(8)} />
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.textPrimary }}>
          {categoryName}
        </Text>
        <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary }}>{typeLabel(booking)}</Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginTop: cw(2) }}>
        <Image
          source={{ uri: booking.coach_avatar || DEFAULT_AVATAR }}
          style={{ width: cw(5), height: cw(5), borderRadius: cw(2.5), backgroundColor: C.surfaceAlt }}
        />
        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary }}>
          {booking.coach_name}
        </Text>
      </View>

      {badge ? (
        <View
          style={{
            alignSelf: "flex-start",
            backgroundColor: badge.bg,
            borderRadius: cw(1.8),
            paddingHorizontal: cw(2.4),
            paddingVertical: cw(1.2),
            marginTop: cw(2.2),
          }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(2.7), color: badge.color }}>{badge.label}</Text>
        </View>
      ) : null}

      {shown ? (
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(2.4) }}>
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3), color: C.textSecondary }}>
            {isDone ? "Completed in" : "Next Session"}
          </Text>
          <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textPrimary }}>
            {formatSessionDate(shown.date, shown.time)}
          </Text>
        </View>
      ) : null}

      {tab === "need_payment" ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={open}
          style={{
            alignSelf: "flex-end",
            backgroundColor: C.primary,
            borderRadius: cw(2.2),
            paddingHorizontal: cw(5),
            paddingVertical: cw(2.4),
            marginTop: cw(3),
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.2), color: C.bg }}>Pay Now</Text>
        </TouchableOpacity>
      ) : tab === "completed" || tab === "cancelled" ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() =>
            router.push({ pathname: "/customer/trainer/detail", params: { id: booking.coach_id } })
          }
          style={{
            alignSelf: "flex-end",
            backgroundColor: C.primary,
            borderRadius: cw(2.2),
            paddingHorizontal: cw(5),
            paddingVertical: cw(2.4),
            marginTop: cw(3),
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.2), color: C.bg }}>Book Again</Text>
        </TouchableOpacity>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(3) }}>
            <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary }}>Session</Text>
            <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textPrimary }}>
              {done} / {total}
            </Text>
          </View>
          <ProgressBar done={done} total={total} color={C.primary} />
        </>
      )}
    </TouchableOpacity>
  );
}

export default function CustomerBookings() {
  const { completed, ongoing, upcoming, pending_payment, cancelled, loading, reload } = useBookingsRealtime();
  const [tab, setTab] = useState<TabKey>("active");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const rows = useMemo<EnrichedBooking[]>(() => {
    if (tab === "active") return [...ongoing, ...upcoming];
    if (tab === "need_payment") return pending_payment;
    if (tab === "completed") return completed;
    return cancelled;
  }, [tab, ongoing, upcoming, pending_payment, completed, cancelled]);

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView edges={["top"]}>
        <Text
          style={{
            fontFamily: F.heading,
            fontSize: cw(7.5),
            color: C.textPrimary,
            letterSpacing: 0.5,
            paddingHorizontal: wp("5%"),
            paddingTop: hp("1.5%"),
            paddingBottom: hp("1.5%"),
          }}
        >
          BOOKINGS
        </Text>
      </SafeAreaView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: wp("5%"), gap: cw(2.5) }}
        style={{ flexGrow: 0, marginBottom: hp("1.6%") }}
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              activeOpacity={0.85}
              onPress={() => setTab(t.key)}
              style={{
                backgroundColor: active ? C.primarySurface : C.surface,
                borderRadius: cw(2.5),
                paddingHorizontal: cw(4.5),
                paddingVertical: cw(2.4),
              }}
            >
              <Text
                style={{
                  fontFamily: F.bodySemiBold,
                  fontSize: cw(3.3),
                  color: active ? C.primary : C.textSecondary,
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingBottom: TAB_BAR_SPACER_HEIGHT }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {loading && rows.length === 0 ? (
          <View style={{ marginTop: hp("6%") }}>
            <CategoryLoader size={150} label="Memuat pesananmu..." />
          </View>
        ) : rows.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.3),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: hp("10%"),
            }}
          >
            No bookings in this tab yet.
          </Text>
        ) : (
          rows.map((b) => <BookingCard key={b.id} booking={b} tab={tab} />)
        )}
      </ScrollView>
    </View>
  );
}
