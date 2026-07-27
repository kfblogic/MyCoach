// app/trainer/bookings/index.tsx
// Screen baru "Bookings" (Figma_Trainer/Bookings/Bookings/Active,Cancelled,
// Completed.png) — list booking (bukan per-sesi seperti history/index.tsx)
// dikelompokkan tab Active/Completed/Cancelled. Figma nunjukin ini sebagai
// item bottom-nav baru, tapi app ini gak punya bottom-tab bar — entry point
// dipasang sebagai menu card di dashboard trainer (app/trainer/index.tsx),
// sesuai catatan plan.md sendiri ("Masuk dari: Home > History atau
// Schedule"). Tap kartu Active/Completed -> bottom-sheet detail booking
// existing (schedule/index.tsx, via param openBookingId); tap kartu
// Cancelled -> booking-cancelled/[bookingId].tsx existing (reuse, bukan
// shell baru, konsisten sama keputusan fase 1-5 sebelumnya).
import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, FlatList, ActivityIndicator, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeftIcon, LockClosedIcon } from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { useTrainerBookingsRealtime, type TrainerHistoryBooking } from "@hooks/trainer/useTrainerBookingsRealtime";
import { formatSessionDate } from "@lib/formatSessionDate";

type Tab = "active" | "completed" | "cancelled";
type SessionRow = { date: string; time: string; status?: string };

const getInitials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

const typeLabel = (bookingType: string) => {
  if (bookingType === "couple") return "Couple";
  if (bookingType === "group") return "Group";
  return "Single";
};

// ponytail: warna kategori di-hash dari nama (bukan mapping ikon per-kategori
// spesifik) — tetap variatif secara visual seperti Figma tanpa perlu tabel
// mapping baru yang bisa basi kalau kategori bertambah.
const CATEGORY_COLORS = ["#EFD36A", "#8D6AFF", "#499FE8", "#2AC659", "#E0974D"];
const categoryColor = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return CATEGORY_COLORS[hash % CATEGORY_COLORS.length];
};

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const nextSession = (sessions: SessionRow[]): SessionRow | null => {
  const t = todayStr();
  const upcoming = sessions
    .filter((s) => s.status !== "cancelled" && s.status !== "cancel_pending" && s.status !== "completed")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return upcoming.find((s) => s.date >= t) ?? upcoming[0] ?? null;
};

const lastCompletedSession = (sessions: SessionRow[]): SessionRow | null => {
  const done = sessions.filter((s) => s.status === "completed").sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  return done[0] ?? null;
};

// "Booking Confirmation" = belum pernah dikonfirmasi sama sekali (semua sesi
// masih pending_confirmation). "Pending Confirmation" = sebagian pending
// (mis. sesi tambahan baru). Reschedule-pending TIDAK dimodelkan di sini —
// state itu cuma draft lokal (AsyncStorage) per-booking yang sedang
// direschedule, bukan flag persisten di DB (lihat context.md), jadi gak
// bisa dideteksi dari list semua booking.
const activeBadge = (sessions: SessionRow[]): { label: string; color: string; surface: string } | null => {
  if (!sessions.length) return null;
  const pending = sessions.filter((s) => s.status === "pending_confirmation").length;
  if (pending === 0) return null;
  if (pending === sessions.length) return { label: "Booking Confirmation", color: "#E56D61", surface: "#302423" };
  return { label: "Pending Confirmation", color: "#EFD36A", surface: "#312E24" };
};

function ProgressBar({ done, total }: { done: number; total: number }) {
  const segs = Math.max(total, 1);
  return (
    <View style={{ flexDirection: "row", gap: 4, marginTop: 6 }}>
      {Array.from({ length: segs }).map((_, i) => (
        <View
          key={i}
          style={{
            flex: 1, height: 4, borderRadius: 2,
            backgroundColor: i < done ? "#EFD36A" : "#2E2A1E",
          }}
        />
      ))}
    </View>
  );
}

function BookingCard({
  booking, tab, onPress, cardBg, cardBorder, textPrimary, textSub,
}: {
  booking: TrainerHistoryBooking; tab: Tab; onPress: () => void;
  cardBg: string; cardBorder: string; textPrimary: string; textSub: string;
}) {
  const total = booking.sessions.length;
  const done = booking.sessions.filter((s) => s.status === "completed").length;
  const catColor = categoryColor(booking.category_name || "Training");
  const badge = tab === "active" ? activeBadge(booking.sessions) : null;
  const next = tab === "active" ? nextSession(booking.sessions) : null;
  const lastDone = tab === "completed" ? lastCompletedSession(booking.sessions) : null;

  return (
    <TouchableOpacity
      onPress={onPress} activeOpacity={0.85}
      style={{ backgroundColor: cardBg, borderColor: cardBorder, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
        <View style={{
          width: 34, height: 34, borderRadius: 17, backgroundColor: "#E7CA6622",
          alignItems: "center", justifyContent: "center", marginRight: 10,
        }}>
          <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 12 }}>{getInitials(booking.customer_name)}</Text>
        </View>
        <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 13, flex: 1 }} numberOfLines={1}>
          {booking.customer_name}
        </Text>
        <Text style={{ color: textSub, fontSize: 11, fontWeight: "600" }}>{typeLabel(booking.booking_type)}</Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: badge ? 8 : 4 }}>
        <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: catColor }} />
        <Text style={{ color: catColor, fontWeight: "700", fontSize: 13 }}>{booking.category_name || "Training"}</Text>
      </View>

      {badge && (
        <View style={{
          alignSelf: "flex-start", backgroundColor: badge.surface, borderRadius: 999,
          paddingHorizontal: 10, paddingVertical: 3, marginBottom: 8,
        }}>
          <Text style={{ color: badge.color, fontSize: 11, fontWeight: "700" }}>{badge.label}</Text>
        </View>
      )}

      {tab === "active" && next && (
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={{ color: textSub, fontSize: 12 }}>Next Session</Text>
          <Text style={{ color: textPrimary, fontSize: 12, fontWeight: "600" }}>{formatSessionDate(next.date, next.time)}</Text>
        </View>
      )}

      {tab === "completed" && lastDone && (
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={{ color: textSub, fontSize: 12 }}>Completed in</Text>
          <Text style={{ color: textPrimary, fontSize: 12, fontWeight: "600" }}>{formatSessionDate(lastDone.date, lastDone.time)}</Text>
        </View>
      )}

      {tab !== "cancelled" && total > 0 && (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: textSub, fontSize: 12 }}>Session</Text>
            <Text style={{ color: textPrimary, fontSize: 12, fontWeight: "700" }}>{done} / {total}</Text>
          </View>
          <ProgressBar done={done} total={total} />
        </>
      )}
    </TouchableOpacity>
  );
}

export default function TrainerBookings() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const { status: verifStatus, loading: verifLoading } = useVerificationStatus();
  const { pending_payment, ongoing, upcoming, completed, cancelled, loading, reload } = useTrainerBookingsRealtime();
  const [tab, setTab] = useState<Tab>("active");
  const [refreshing, setRefreshing] = useState(false);

  const isLight = theme === "light";
  const cardBg = isLight ? "#F9FAFB" : "#1A1A1A";
  const cardBorder = isLight ? "#E5E7EB" : "#2A2A2A";
  const textPrimary = isLight ? "#0a0a0a" : "#FFFFFF";
  const textSub = isLight ? "#6B7280" : "#888";

  const active = useMemo(() => {
    const list = [...pending_payment, ...ongoing, ...upcoming];
    return list.sort((a, b) => {
      const an = nextSession(a.sessions);
      const bn = nextSession(b.sessions);
      if (!an && !bn) return 0;
      if (!an) return 1;
      if (!bn) return -1;
      return (an.date + an.time).localeCompare(bn.date + bn.time);
    });
  }, [pending_payment, ongoing, upcoming]);

  const listByTab: Record<Tab, TrainerHistoryBooking[]> = { active, completed, cancelled };
  const data = listByTab[tab];

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const openBooking = (b: TrainerHistoryBooking) => {
    // Active: schedule/index.tsx bottom-sheet (aksi per-sesi lengkap — hanya
    // load booking yang masih punya sesi aktif/future, cocok utk tab ini).
    // Completed: schedule TIDAK memuat booking yang seluruh sesinya sudah
    // selesai, jadi reuse history/index.tsx (SessionDetailModal + Coach
    // Notes/Evaluasi/Health Assessment/Foto Sesi yang sudah dibangun disana).
    // Cancelled: full-screen detail existing.
    if (tab === "cancelled") {
      router.push(`/trainer/booking-cancelled/${b.id}`);
    } else if (tab === "completed") {
      router.push({ pathname: "/trainer/history", params: { openBookingId: b.id } });
    } else {
      router.push({ pathname: "/trainer/schedule", params: { openBookingId: b.id } });
    }
  };

  if (!verifLoading && verifStatus !== "approved") {
    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }}>
        <LinearGradient colors={colors.gradient} style={{ flex: 1, padding: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: 18 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/trainer")}
              style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
            >
              <ArrowLeftIcon size={wp("5.5%")} color="#D6B24E" />
            </TouchableOpacity>
            <Text className="text-[#E7CA66] font-extrabold text-xl ml-3">Bookings</Text>
          </View>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#F59E0B18", borderWidth: 1, borderColor: "#F59E0B40", marginBottom: 16 }}>
              <LockClosedIcon size={32} color="#F59E0B" />
            </View>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: "center" }}>Butuh Verifikasi</Text>
            <Text style={{ color: colors.subtext, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 19 }}>
              Selesaikan verifikasi akun trainer untuk mengakses daftar booking.
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/trainer/profile/verify")}
              style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 30, backgroundColor: "#E7CA66" }}
            >
              <Text style={{ color: "#111", fontWeight: "800", fontSize: 13 }}>Verifikasi Sekarang</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }}>
      <LinearGradient colors={colors.gradient} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: wp("5%"), paddingTop: hp("1%") }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/trainer")}
              style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
            >
              <ArrowLeftIcon size={wp("5.5%")} color="#D6B24E" />
            </TouchableOpacity>
            <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: 20, marginLeft: 12 }}>Bookings</Text>
          </View>

          <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
            {([
              { key: "active" as Tab, label: "Active", count: active.length },
              { key: "completed" as Tab, label: "Completed", count: completed.length },
              { key: "cancelled" as Tab, label: "Cancelled", count: cancelled.length },
            ]).map((t) => {
              const isActive = tab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  style={{
                    flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: "center",
                    backgroundColor: isActive ? "#E7CA66" : cardBg,
                    borderWidth: 1, borderColor: isActive ? "#E7CA66" : cardBorder,
                  }}
                >
                  <Text style={{ color: isActive ? "#111" : textSub, fontWeight: "700", fontSize: 12 }}>
                    {t.label} ({t.count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {loading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color="#E7CA66" />
          </View>
        ) : (
          <FlatList
            data={data}
            keyExtractor={(b) => b.id}
            contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingBottom: hp("4%"), flexGrow: 1 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" />}
            renderItem={({ item }) => (
              <BookingCard
                booking={item} tab={tab} onPress={() => openBooking(item)}
                cardBg={cardBg} cardBorder={cardBorder} textPrimary={textPrimary} textSub={textSub}
              />
            )}
            ListEmptyComponent={
              <View style={{ alignItems: "center", justifyContent: "center", paddingTop: hp("10%") }}>
                <Text style={{ color: textSub, fontSize: 13 }}>Belum ada booking di sini.</Text>
              </View>
            }
          />
        )}
      </LinearGradient>
    </SafeAreaView>
  );
}
