// app/trainer/members/[customerId].tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, Image, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { PhoneIcon, UserFigmaIcon as UserIcon, CalendarIcon as CalendarDaysIcon } from "@lib/icons";
import HeaderActions from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTrainerBookingsRealtime } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import BookingProgressCard from "@components/trainer/BookingProgressCard";
import { C, F } from "@components/auth/AuthTokens";

// BookingProgressCard cuma butuh `colors` sebagai prop (bukan useTheme() sendiri) —
// literal dark ini yang membuat Member Detail forced-dark tanpa menyentuh komponennya
// (dipakai juga di tab Bookings yang di luar scope Home).
const darkColors = {
  text: C.textPrimary,
  subtext: C.textSecondary,
  surface: C.surface,
  border: C.border,
};

type CustomerProfile = {
  full_name: string | null;
  phone: string | null;
  gender: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string | null;
};

const formatJoined = (d: string | null) => {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return "-";
  }
};

export default function MemberDetailScreen() {
  const { customerId, name, avatar } = useLocalSearchParams<{ customerId: string; name?: string; avatar?: string }>();
  const { bookings, loading, reload } = useTrainerBookingsRealtime();
  const { reschedDraft, confirming: confirmingReschedule, confirmReschedule } = useRescheduleDraft(() => reload());
  const [refreshing, setRefreshing] = useState(false);

  const doConfirmReschedule = async () => {
    if (!reschedDraft?.targetDate || !reschedDraft?.targetTime) return;
    const res = await confirmReschedule({ date: reschedDraft.targetDate, time: reschedDraft.targetTime });
    if (!res.ok) {
      showAppAlert({ type: "error", title: "Gagal", message: res.error || "Tidak bisa mengonfirmasi jadwal ulang." });
    }
  };
  const [profile, setProfile] = useState<CustomerProfile | null>(null);

  const loadProfile = useCallback(async () => {
    if (!customerId) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("full_name, phone, gender, bio, avatar_url, created_at")
      .eq("id", customerId)
      .maybeSingle();
    if (error) {
      logErrorToServer({ error, tag: "MemberDetailScreen:loadProfile" });
      return;
    }
    setProfile(data as CustomerProfile | null);
  }, [customerId]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([reload(), loadProfile()]);
    setRefreshing(false);
  };

  const memberBookings = useMemo(() => bookings.filter((b) => b.customer_id === customerId), [bookings, customerId]);
  const active = useMemo(() => memberBookings.filter((b) => ["ongoing", "upcoming"].includes(b.status_group)), [memberBookings]);
  const history = useMemo(() => memberBookings.filter((b) => b.status_group === "completed"), [memberBookings]);

  const stats = useMemo(() => {
    let totalSessions = 0;
    let completedSessions = 0;
    memberBookings.forEach((b) => {
      b.sessions.forEach((s) => {
        totalSessions++;
        if (s.status === "completed") completedSessions++;
      });
    });
    return { totalBookings: memberBookings.length, totalSessions, completedSessions };
  }, [memberBookings]);

  const displayName = profile?.full_name || (name as string) || "Member";
  const displayAvatar = profile?.avatar_url || (avatar as string) || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=2b2b2b&color=facc15`;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="back" hideChat forceDark />

      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 14, padding: 14, marginTop: 40, marginBottom: 16 }}>
        <Image source={{ uri: displayAvatar }} style={{ width: 48, height: 48, borderRadius: 24, marginRight: 12 }} />
        <Text style={{ color: C.textPrimary, fontSize: 16, fontWeight: "700" }}>{displayName}</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={C.primary} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {/* CUSTOMER DETAIL — tambahan di luar Figma (diminta eksplisit), data dari profiles */}
          <View style={{ backgroundColor: C.surface, borderRadius: 14, padding: 14, marginBottom: 16 }}>
            <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: 15, marginBottom: 10 }}>Customer Detail</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <PhoneIcon size={14} color={C.textSecondary} />
              <Text style={{ color: C.textSecondary, fontSize: 13 }}>{profile?.phone || "-"}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <UserIcon size={14} color={C.textSecondary} />
              <Text style={{ color: C.textSecondary, fontSize: 13 }}>{profile?.gender || "-"}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <CalendarDaysIcon size={14} color={C.textSecondary} />
              <Text style={{ color: C.textSecondary, fontSize: 13 }}>Bergabung {formatJoined(profile?.created_at ?? null)}</Text>
            </View>
            {profile?.bio ? (
              <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 10, fontStyle: "italic" }}>{profile.bio}</Text>
            ) : null}
          </View>

          {/* STATS — ringkas riwayat booking bersama trainer ini */}
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
            {[
              { label: "Booking", value: stats.totalBookings },
              { label: "Total Sesi", value: stats.totalSessions },
              { label: "Selesai", value: stats.completedSessions },
            ].map((s) => (
              <View key={s.label} style={{ flex: 1, backgroundColor: C.surface, borderRadius: 12, paddingVertical: 12, alignItems: "center" }}>
                <Text style={{ color: C.primary, fontSize: 18, fontWeight: "800" }}>{s.value}</Text>
                <Text style={{ color: C.textSecondary, fontSize: 10, marginTop: 2 }}>{s.label}</Text>
              </View>
            ))}
          </View>

          <Text style={{ color: C.textPrimary, fontWeight: "700", marginBottom: 10 }}>{active.length} Active Bookings</Text>
          {active.length === 0 ? (
            <Text style={{ color: C.textSecondary, fontSize: 13, fontStyle: "italic", marginBottom: 16 }}>Tidak ada booking aktif.</Text>
          ) : (
            active.map((b) => {
              const isRescheduleTarget = reschedDraft?.bookingId === b.id;
              return (
                <BookingProgressCard
                  key={b.id}
                  booking={b}
                  colors={darkColors}
                  hideMemberNames
                  isReschedulePending={isRescheduleTarget}
                  onConfirmReschedule={isRescheduleTarget ? doConfirmReschedule : undefined}
                  confirmingReschedule={confirmingReschedule}
                />
              );
            })
          )}

          <Text style={{ color: C.textPrimary, fontWeight: "700", marginTop: 12, marginBottom: 10 }}>History</Text>
          {history.length === 0 ? (
            <Text style={{ color: C.textSecondary, fontSize: 13, fontStyle: "italic" }}>Belum ada riwayat.</Text>
          ) : (
            history.map((b) => (
              <BookingProgressCard key={b.id} booking={b} colors={darkColors} hideMemberNames />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}
