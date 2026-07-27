//app/trainer/index.tsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  RefreshControl,
  Animated,
  Alert,
} from "react-native";
import {
  UserGroupIcon,
  BellIcon,
  ChatBubbleOvalLeftIcon,
  PlayCircleIcon,
  ClockIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  PhoneIcon,
  MapPinIcon,
  UserCircleIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  CheckBadgeIcon,
  CalendarDaysIcon,
  LightBulbIcon,
  DocumentCheckIcon,
  LockClosedIcon,
  ClipboardDocumentListIcon,
} from "react-native-heroicons/solid";
import { StarIcon } from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import { LineChart } from "react-native-chart-kit";
import { useRouter } from "expo-router";
import { useProfile } from "@hooks/useProfile";
import { supabase } from "@lib/supabase";
import {
  useTrainerBookingsRealtime,
  type TrainerHistoryBooking,
} from "@hooks/trainer/useTrainerBookingsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import {
  CopilotStep,
  walkthroughable,
  useCopilot,
} from "react-native-copilot";
import TrainerAgreementModal from "@components/ui/TrainerAgreementModal";
import SkeletonLoader from "@components/ui/SkeletonLoader";
import Reanimated, { FadeIn } from "react-native-reanimated";
import { useTheme } from "@hooks/useTheme";

type VerificationStatus = "approved" | "pending" | "unverified";

function mapVerificationStatus(raw?: string | null): VerificationStatus {
  if (raw === "approved") return "approved";
  if (raw === "pending") return "pending";
  return "unverified";
}

const screenWidth = Dimensions.get("window").width - 60;

// Helpers tanggal & jam
function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${y}-${m}-${day}`;
}
function normalizeHM(s: string) {
  if (!s) return "00:00";
  const up = s.trim().toUpperCase();
  if (up.endsWith("AM") || up.endsWith("PM")) {
    let [hm, ap] = up.split(" ");
    let [h, m] = hm.split(":").map((n) => parseInt(n || "0", 10));
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return `${pad2(h)}:${pad2(m)}`;
  }
  const [h, m] = s.split(":");
  return `${pad2(parseInt(h || "0", 10))}:${pad2(
    parseInt((m || "0").slice(0, 2), 10)
  )}`;
}
function toDateTime(date: string, time: string) {
  return new Date(`${date}T${normalizeHM(time)}:00`);
}
function isWithinLastNDays(dateStr: string, n: number) {
  const d = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  const diff = (today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff < n;
}

type TrainerPointHistory = {
  id: string;
  points: number;
  amount: number;
  status: "in" | "out";
  type: "session_income" | "withdraw" | "adjustment";
  note: string | null;
  created_at: string;
};

function isSessionActive(s: any) {
  const st = (s?.status ?? "upcoming").toString();
  // aktif = bukan completed / cancelled / cancel_pending
  if (st === "completed" || st === "cancelled" || st === "cancel_pending") {
    return false;
  }
  return true;
}
const WalkthroughableTouchable = walkthroughable(TouchableOpacity);

interface CopilotProps {
  start: () => void;
  copilotEvents?: {
    on: (event: string, callback: () => void) => void;
    off: (event: string, callback: () => void) => void;
  };
}

const HomeScreen = () => {
  const [agreementVisible, setAgreementVisible] = useState(false);
  const router = useRouter();
  const { start, copilotEvents } = useCopilot();
  useEffect(() => {
    if (!copilotEvents) return;

    const stopListener = () => console.log("Panduan selesai");
    copilotEvents.on("stop", stopListener);

    return () => {
      copilotEvents.off("stop", stopListener);
    };
  }, [copilotEvents]);
  const [trainerPoints, setTrainerPoints] = React.useState<number | null>(null);
  const [trainerIncome, setTrainerIncome] = React.useState<number | null>(null);
  const [pointsHistory, setPointsHistory] = React.useState<
    TrainerPointHistory[]
  >([]);
  const [pointsLoading, setPointsLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = useState(false);

  const { loading, user, profile } = useProfile();
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const textClass = isLight ? "text-[#0a0a0a]" : "text-white";
  const subtextClass = isLight ? "text-gray-600" : "text-gray-400";
  const cardBorderStyle = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  };

  const [verificationStatus, setVerificationStatus] =
    React.useState<VerificationStatus>("unverified");
  const [verifLoading, setVerifLoading] = React.useState<boolean>(true);
  const { unreadCount } = useNotifications({ role: "trainer" });

  // ==== BOOKINGS REALTIME (income, sessions, customers, today) ====
  const { bookings, loading: bookingsLoading, reload: reloadBookings } = useTrainerBookingsRealtime();

  const today = todayStr();

  // total income semua booking trainer ini
  // total income dari bookings tetap boleh untuk chart
  const totalIncome = useMemo(
    () => bookings.reduce((sum, b) => sum + (b.total_amount || 0), 0),
    [bookings]
  );

  const points = trainerPoints ?? 0;

  // sessions hari ini: semua sesi yang date === today
  // dari booking yang status_group-nya ongoing / upcoming
  const sessionsToday = useMemo(
    () =>
      bookings
        .filter((b) => ["ongoing", "upcoming"].includes(b.status_group))
        .reduce(
          (count, b) =>
            count +
            b.sessions.filter((s) => s.date === today && isSessionActive(s))
              .length,
          0
        ),
    [bookings, today]
  );

  // jumlah customer unik
  const customersCount = useMemo(() => {
    const set = new Set<string>();
    bookings
      .filter((b) => ["completed", "ongoing", "upcoming"].includes(b.status_group))
      .forEach((b) => set.add(b.customer_id));
    return set.size;
  }, [bookings]);

  // Today’s next session: sesi terdekat hari ini (berdasarkan jam)
  const nextTodaySession = useMemo(() => {
    const now = new Date();
    type Entry = {
      booking: TrainerHistoryBooking;
      date: string;
      time: string;
    };

    const entries: Entry[] = [];

    bookings.forEach((b) => {
      // hanya sesi hari ini yang masih aktif
      b.sessions
        .filter((s) => s.date === today && isSessionActive(s))
        .forEach((s) => {
          entries.push({
            booking: b,
            date: s.date,
            time: s.time,
          });
        });
    });

    if (!entries.length) return null;

    entries.sort(
      (a, b) =>
        toDateTime(a.date, a.time).getTime() -
        toDateTime(b.date, b.time).getTime()
    );

    // ambil yang >= sekarang, kalau tidak ada, ambil yang pertama
    const upcoming = entries.find((e) => toDateTime(e.date, e.time) >= now);
    return upcoming || entries[0];
  }, [bookings, today]);

  // New customers: 3 customer terbaru berdasarkan booking terbaru
  const newCustomers = useMemo(() => {
    type NC = {
      customer_id: string;
      customer_name: string;
      avatar_url: string | null;
      latest: string; // created_at terakhir
      totalSessions: number;
    };

    const map = new Map<string, NC>();
    bookings
      .filter(
        (b) => ["ongoing", "upcoming"].includes(b.status_group) // ✅ hanya ongoing & upcoming
      )
      .forEach((b) => {
        const avatar = b.customer_avatar_url ?? null;
        const existing = map.get(b.customer_id);
        const latest = b.created_at;
        const sessionsCount = b.sessions.length;

        if (!existing) {
          map.set(b.customer_id, {
            customer_id: b.customer_id,
            customer_name: b.customer_name,
            avatar_url: avatar,
            latest,
            totalSessions: sessionsCount,
          });
        } else {
          if (latest > existing.latest) {
            existing.latest = latest;
          }
          existing.totalSessions += sessionsCount;
          if (!existing.avatar_url && avatar) {
            existing.avatar_url = avatar;
          }
        }
      });

    const arr = Array.from(map.values());
    arr.sort((a, b) => (a.latest < b.latest ? 1 : -1));
    return arr.slice(0, 3);
  }, [bookings]);

  // Weekly income chart (7 hari terakhir, termasuk hari ini)
  const weeklyChartData = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = pad2(d.getMonth() + 1);
      const day = pad2(d.getDate());
      const dateStr = `${y}-${m}-${day}`;

      const label = dayNames[d.getDay()];
      labels.push(label);

      const dailyIncome = bookings
        .filter((b) => b.created_at?.slice(0, 10) === dateStr)
        .reduce((sum, b) => sum + (b.total_amount || 0), 0);
      data.push(dailyIncome || 0);
    }

    return {
      labels,
      datasets: [{ data }],
    };
  }, [bookings]);

  const loadTrainerPoints = useCallback(async () => {
    if (!user?.id) return;
    try {
      // ambil saldo total_points & total_income dari trainer
      const { data: trainerRow, error: trainerErr } = await supabase
        .from("trainer")
        .select("total_points, total_income")
        .eq("id", user.id)
        .maybeSingle();

      if (trainerErr) {
        logErrorToServer({
          error: trainerErr,
          tag: "TrainerHomeScreen:load trainerpoints"
        });
      }

      if (trainerRow) {
        setTrainerPoints(trainerRow.total_points ?? 0);
        setTrainerIncome(trainerRow.total_income ?? 0);
      }

      // ambil history poin
      const { data: historyRows, error: histErr } = await supabase
        .from("trainer_points_history")
        .select("id, points, amount, status, type, note, created_at")
        .eq("trainer_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (histErr) {
        logErrorToServer({
          error: histErr,
          tag: "TrainerHomeScreen:load trainer_points_history"
        });
      }

      if (historyRows) {
        setPointsHistory(historyRows as TrainerPointHistory[]);
      }
    } catch (e) {
      logErrorToServer({
        error: e,
        tag: "TrainerHomeScreen:loadTrainerPoints(catch)"
      });
    } finally {
      setPointsLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    if (!user?.id) return;

    loadTrainerPoints();

    // DENGARKAN PERUBAHAN POIN & INCOME SECARA REALTIME
    const channel = supabase
      .channel(`rt-trainer-points-${user.id}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trainer",
          filter: `id=eq.${user.id}`,
        },
        () => { loadTrainerPoints(); }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trainer_points_history",
          filter: `trainer_id=eq.${user.id}`,
        },
        () => { loadTrainerPoints(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadTrainerPoints]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      loadTrainerPoints(),
      reloadBookings()
    ]);
    setRefreshing(false);
  }, [loadTrainerPoints, reloadBookings]);

  // ==== FETCH + REALTIME VERIFICATION STATUS (sama seperti sebelumnya) ====
  React.useEffect(() => {
    if (!user?.id) {
      setVerificationStatus("unverified");
      setVerifLoading(false);
      return;
    }

    let isMounted = true;

    const loadInitial = async () => {
      try {
        const { data, error } = await supabase
          .from("verifications")
          .select("status")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!isMounted) return;

        if (error && error.code !== "PGRST116") {
          logErrorToServer({
            error: error,
            tag: "HomeScreen(Trainer): loadInitial",
          });
          setVerificationStatus("unverified");
        } else if (!data) {
          setVerificationStatus("unverified");
        } else {
          setVerificationStatus(mapVerificationStatus(data.status));
        }
      } catch (e) {
        if (!isMounted) return;
        logErrorToServer({
          error: e,
          tag: "HomeScreen(Trainer): verification fetch",
        });
        setVerificationStatus("unverified");
      } finally {
        if (isMounted) setVerifLoading(false);
      }
    };

    loadInitial();

    const channel = supabase
      .channel(`trainer-verification-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "verifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (!isMounted) return;

          if (payload.eventType === "DELETE") {
            setVerificationStatus("unverified");
            return;
          }

          const nextStatus = mapVerificationStatus(
            (payload as any)?.new?.status
          );
          setVerificationStatus(nextStatus);
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: colors.bg }}>
        <Text className="text-lg" style={{ color: colors.accent }}>Loading profile...</Text>
      </View>
    );
  }

  const avatarBase = profile?.avatar_url || "https://i.pravatar.cc/150?img=15";
  const v = (profile as any)?.__cacheUpdatedAt ?? 0;
  const trainerAvatar = `${avatarBase}${avatarBase.includes("?") ? "&" : "?"}v=${v}`;

  const name =
    profile?.full_name || user?.user_metadata?.full_name || "Unknown";
  const email = user?.email || "No email";
  const phone = profile?.phone || "-";
  const address = profile?.address || "-";
  const gender = profile?.gender || "-";
  const bio = profile?.bio || "Belum ada bio.";

  const pointsDisplay = pointsLoading ? (
    <SkeletonLoader width={50} height={24} />
  ) : (
    <Reanimated.View entering={FadeIn.duration(400)}>
      <Text className="text-[#d6b25e] text-[20px] font-bold">{points}</Text>
    </Reanimated.View>
  );
  const sessionsDisplay = bookingsLoading ? (
    <SkeletonLoader width={30} height={24} />
  ) : (
    <Reanimated.View entering={FadeIn.duration(400)}>
      <Text className="text-[#d6b25e] text-[20px] font-bold">{sessionsToday}</Text>
    </Reanimated.View>
  );
  const customersDisplay = bookingsLoading ? (
    <SkeletonLoader width={30} height={24} />
  ) : (
    <Reanimated.View entering={FadeIn.duration(400)}>
      <Text className="text-[#d6b25e] text-[20px] font-bold">{customersCount}</Text>
    </Reanimated.View>
  );

  const items = [
    {
      label: "Points",
      valueDisplay: pointsDisplay,
      icon: StarIcon,
      route: "/trainer/withdraw",
    },
    {
      label: "Sessions",
      valueDisplay: sessionsDisplay,
      icon: ClockIcon,
      route: "/trainer/schedule",
    },
    {
      label: "Customers",
      valueDisplay: customersDisplay,
      icon: UserGroupIcon,
      route: "/trainer/history",
    },
  ];
  const firstName = name
    ? name.trim().split(" ")[0].replace(/^\w/, (c: string) => c.toUpperCase())
    : "";

  const isApproved = verificationStatus === "approved";
  const goVerifyFirst = () => {
    Alert.alert(
      "Verifikasi Diperlukan",
      "Selesaikan verifikasi akun trainer terlebih dahulu untuk mengakses fitur ini.",
      [
        { text: "Nanti", style: "cancel" },
        { text: "Verifikasi Sekarang", onPress: () => router.push("/trainer/profile/verify") },
      ]
    );
  };
  return (
    <LinearGradient
      colors={colors.gradient}
      style={{ flex: 1, paddingTop: 50 }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#E7CA66"
            colors={["#E7CA66"]}
          />
        }
      >
        {/* HEADER */}
        <View className="flex-row items-center justify-between px-6 mb-10 mt-2">
          {/* Text Section */}
          <View>
            <Text className="text-sm tracking-wider" style={{ color: colors.subtext }}>
              Welcome back,
            </Text>
            <Text className="text-[#E7CA66] text-[22px] font-bold tracking-wide">
              {firstName} 👋
            </Text>
          </View>

          {/* Icons Section */}
          <View className="flex-row items-center space-x-4">
            <CopilotStep
              text="Menu Pengaturan: berisi informasi profile trainer, spesialisasi, verifikasi data, dan pengaturan privasi akun."
              order={1}
              name="setting-menu"
            >
              <WalkthroughableTouchable
                onPress={() => router.push("/trainer/profile/")}
                style={{
                  backgroundColor: colors.iconSurface,
                  padding: 12,
                  marginRight: 8,
                  borderRadius: 9999,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Cog6ToothIcon color="#d6b25e" size={22} />
              </WalkthroughableTouchable>
            </CopilotStep>
            <CopilotStep
              text="Menu Notifikasi: menampilkan status booking customer: ongoing, upcoming, canceled, dan reschedule."
              order={2}
              name="notification-menu"
            >
              <WalkthroughableTouchable
                onPress={() => router.push("/trainer/notification/")}
                style={{
                  backgroundColor: colors.iconSurface,
                  padding: 12,
                  borderRadius: 9999,
                  position: "relative",
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <BellIcon color="#d6b25e" size={24} />
            {unreadCount > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  width: 10,
                  height: 10,
                  backgroundColor: "red",
                  borderRadius: 9999,
                }}
              />
            )}
              </WalkthroughableTouchable>
            </CopilotStep>
            <TouchableOpacity
              onPress={() => setAgreementVisible(true)}
              className="w-12 h-12 ml-2 rounded-2xl border flex items-center justify-center active:opacity-80"
              style={{ backgroundColor: colors.iconSurface, borderColor: colors.border }}
            >
              <DocumentCheckIcon size={23} color="#d6b25e" />
            </TouchableOpacity>

            <TrainerAgreementModal
              visible={agreementVisible}
              onClose={() => setAgreementVisible(false)}
            />
            <TouchableOpacity
              onPress={() => start()}
              className="w-12 h-12 ml-3 rounded-2xl bg-[#E7CA66] border border-neutral-600/20 flex items-center justify-center active:opacity-80"
            >
              <LightBulbIcon size={25} color="#1A1A1A" />
            </TouchableOpacity>
          </View>
        </View>

        {/* STATS: Points, Sessions, Customers */}
        <View
          className="rounded-3xl px-3 py-4 shadow-xl mx-6 mb-8 flex-row justify-between"
          style={{ overflow: "visible", ...cardBorderStyle, shadowColor: colors.shadow }}
        >
          {items.map((item, index) => {
            const Icon = item.icon;
            const isClickable = Boolean(item.route);

            // Tentukan copilot order dan name berdasarkan index
            const copilotOrder = index + 3; // 3, 4, 5
            const copilotName =
              index === 0
                ? "points-menu"
                : index === 1
                  ? "sessions-menu"
                  : "customers-menu";

            const copilotText =
              index === 0
                ? "Menu Points: menampilkan total poin yang dapat ditarik oleh trainer."
                : index === 1
                  ? "Menu Sessions: menampilkan jadwal sesi dan kalender booking trainer."
                  : "Menu Customers: menampilkan riwayat customer yang pernah melakukan booking.";

            return (
              <CopilotStep
                key={index}
                text={copilotText}
                order={copilotOrder}
                name={copilotName}
              >
                <WalkthroughableTouchable
                  disabled={!isClickable}
                  onPress={() => {
                    if (item.route) router.push(item.route);
                  }}
                  activeOpacity={isClickable ? 0.8 : 1}
                  style={{
                    flex: 1,
                    marginHorizontal: 4,
                    backgroundColor: colors.surfaceAlt,
                    padding: 16,
                    borderRadius: 16,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: colors.border,
                    opacity: !isClickable ? 0.4 : 1,
                    shadowColor: colors.shadow,
                    shadowOpacity: isLight ? 0.12 : 0.4,
                    shadowRadius: 6,
                  }}
                >
                  <View
                    className="p-2 rounded-2xl mb-2"
                    style={{
                      backgroundColor: "rgba(214,178,94,0.1)",
                      shadowColor: "#d6b25e",
                      shadowOpacity: 0.2,
                      shadowRadius: 4,
                    }}
                  >
                    <Icon color="#d6b25e" size={22} />
                  </View>

                  {item.valueDisplay}

                  <Text className="text-[12px] mt-1 tracking-wide" style={{ color: colors.subtext }}>
                    {item.label}
                  </Text>
                </WalkthroughableTouchable>
              </CopilotStep>
            );
          })}
        </View>

        <View className="mx-6 p-5 rounded-3xl shadow-lg mb-6" style={{ ...cardBorderStyle, shadowColor: colors.shadow }}>
          <CopilotStep
            text="Menu Edit Profile: untuk mengubah informasi akun, foto profil, dan detail trainer."
            order={6}
            name="edit-profile-menu"
          >
            <WalkthroughableTouchable
              onPress={() => router.push("/trainer/profile/edit")}
              style={{ width: "100%" }} // WAJIB agar Copilot bisa detect full area
            >
              {/* PROFILE OVERVIEW */}
              <View className="flex-row items-center mb-5">
                <Image
                  source={{ uri: trainerAvatar }}
                  className="w-20 h-20 rounded-full mr-4 border-2 border-[#d6b25e]"
                />

                <View className="flex-1">
                  <Text className={`${textClass} text-xl font-extrabold tracking-wide`}>
                    {name}
                  </Text>
                </View>
              </View>
            </WalkthroughableTouchable>
          </CopilotStep>

          <CopilotStep
            text="Gunakan tombol ini untuk melihat tampilan profil Anda seperti yang dilihat oleh customer."
            order={7}
            name="preview-profile-btn"
          >
            <WalkthroughableTouchable
              onPress={() => router.push("/trainer/profile-preview")}
              style={{
                width: "100%",
                marginTop: 20,
                borderRadius: 16,
              }}
            >
              <View className="bg-[#d6b25e] py-3 rounded-2xl items-center shadow shadow-black/40">
                <Text className="text-black font-extrabold tracking-wide text-base">
                  Preview Profile
                </Text>
              </View>
            </WalkthroughableTouchable>
          </CopilotStep>

          <View className="border-t mb-4" style={{ borderColor: colors.border }} />

          <View className="space-y-3">
            <View className="flex-row items-center">
              <EnvelopeIcon color="#d6b25e" size={18} />
              <Text className={`${subtextClass} text-sm ml-2`}>
                <Text className="text-[#d6b25e] font-semibold">Email: </Text>
                {email}
              </Text>
            </View>

            <View className="flex-row items-center">
              <PhoneIcon color="#d6b25e" size={18} />
              <Text className={`${subtextClass} text-sm ml-2`}>
                <Text className="text-[#d6b25e] font-semibold">Phone: </Text>
                {phone}
              </Text>
            </View>

            <View className="flex-row items-start">
              <MapPinIcon color="#d6b25e" size={18} />
              <Text className={`${subtextClass} text-sm ml-2 flex-1`}>
                <Text className="text-[#d6b25e] font-semibold">Address: </Text>
                {address}
              </Text>
            </View>

            <View className="flex-row items-center">
              <UserCircleIcon color="#d6b25e" size={18} />
              <Text className={`${subtextClass} text-sm ml-2`}>
                <Text className="text-[#d6b25e] font-semibold">Gender: </Text>
                {gender}
              </Text>
            </View>

            <View className="flex-row items-start">
              <DocumentTextIcon color="#d6b25e" size={18} />
              <Text className={`${subtextClass} text-sm ml-2 flex-1 leading-5`}>
                <Text className="text-[#d6b25e] font-semibold">Bio: </Text>
                {bio}
              </Text>
            </View>

            {/* VERIFICATION BADGE (REALTIME) */}
            <View className="flex-row items-center mt-2 space-x-2">
              {verifLoading ? (
                <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-[#444]/40">
                  <ClockIcon color="#d6b25e" size={16} />
                  <Text className="text-gray-300 ml-2 text-xs">
                    Checking verification...
                  </Text>
                </View>
              ) : verificationStatus === "approved" ? (
                <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-[#22c55e]/60">
                  <CheckBadgeIcon color="#22c55e" size={18} />
                  <Text className="text-green-400 ml-2 font-semibold text-sm">
                    Verified
                  </Text>
                </View>
              ) : verificationStatus === "pending" ? (
                <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-yellow-500/60">
                  <ExclamationTriangleIcon color="#facc15" size={18} />
                  <Text className="text-yellow-400 ml-2 font-semibold text-sm">
                    Pending Verification
                  </Text>
                </View>
              ) : (
                <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-red-500/60">
                  <ExclamationTriangleIcon color="#f87171" size={18} />
                  <Text className="text-red-400 ml-2 font-semibold text-sm">
                    Unverified
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* MENU GRID */}
        <View className="mx-6 mb-8">
          <Text className={`${textClass} text-lg font-semibold mb-4`}>
            Quick Access
          </Text>

          <View className="flex-row flex-wrap justify-between">
            {[
              {
                label: "Messages",
                icon: ChatBubbleOvalLeftIcon,
                route: "/trainer/message/TrainerChatList",
                copilotName: "messages-menu",
                copilotText:
                  "Menu Messages: untuk mengirim dan menerima pesan dengan customer.",
                copilotOrder: 8,
              },
              {
                label: "History",
                icon: ClockIcon,
                route: "/trainer/history",
                copilotName: "history-menu",
                copilotText:
                  "Menu History: berisi list booking yang sudah completed, canceled, ongoing, dan upcoming.",
                copilotOrder: 9,
                needsVerified: true,
              },
              {
                label: "Schedule",
                icon: CalendarDaysIcon,
                route: "/trainer/schedule",
                copilotName: "schedule-menu",
                copilotText:
                  "Menu Schedule: menampilkan booking yang ongoing dan upcoming. Trainer dapat menyelesaikan pesanan atau melakukan cancel booking.",
                copilotOrder: 10,
                needsVerified: true,
              },
              {
                label: "Availability",
                icon: PlayCircleIcon,
                route: "/trainer/availability",
                copilotName: "availability-menu",
                copilotText:
                  "Menu Availability: mengatur ketersediaan pelatihan trainer dengan menentukan tanggal, jam, serta mengaktifkan grup bookings.",
                copilotOrder: 11,
                needsVerified: true,
              },
              {
                label: "Kesehatan\nCustomer",
                icon: DocumentCheckIcon,
                route: "/trainer/customer-health",
                copilotName: "customer-health-menu",
                copilotText:
                  "Menu Kesehatan Customer: lihat data PAR-Q, gaya hidup, dan riwayat latihan semua customer yang pernah booking.",
                copilotOrder: 12,
                needsVerified: true,
              },
              {
                label: "Bookings",
                icon: ClipboardDocumentListIcon,
                route: "/trainer/bookings",
                copilotName: "bookings-menu",
                copilotText:
                  "Menu Bookings: daftar booking dikelompokkan Active, Completed, dan Cancelled.",
                copilotOrder: 13,
                needsVerified: true,
              },
            ].map((item, index) => {
              const Icon = item.icon;
              const locked = !!(item as any).needsVerified && !isApproved;
              return (
                <CopilotStep
                  key={index}
                  text={item.copilotText}
                  order={item.copilotOrder}
                  name={item.copilotName}
                >
                  <WalkthroughableTouchable
                    onPress={() => (locked ? goVerifyFirst() : router.push(item.route))}
                    style={{ width: "47%" }} // wajib biar Copilot bisa highlight benar
                  >
                    <View className="mb-4 p-4 rounded-2xl items-center shadow-md" style={{ ...cardBorderStyle, shadowColor: colors.shadow, opacity: locked ? 0.55 : 1 }}>
                      <Icon color="#d6b25e" size={28} />

                      <Text className={`${subtextClass} mt-2 font-semibold text-sm`}>
                        {item.label}
                      </Text>

                      {locked && (
                        <View style={{ position: "absolute", top: 8, right: 8, flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#0008", borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 }}>
                          <LockClosedIcon color="#f59e0b" size={12} />
                        </View>
                      )}
                    </View>
                  </WalkthroughableTouchable>
                </CopilotStep>
              );
            })}
          </View>
        </View>

        {/* TODAY’S SESSION (pakai data beneran) */}
        <View className="mx-6 p-5 rounded-3xl mb-8 shadow-lg" style={{ ...cardBorderStyle, shadowColor: colors.shadow }}>
          <View className="flex-row justify-between items-center mb-3">
            <Text className={`${textClass} font-semibold text-lg`}>
              Today’s Session
            </Text>
            <Text className={`${subtextClass} text-sm`}>
              {nextTodaySession ? normalizeHM(nextTodaySession.time) : "-"}
            </Text>
          </View>

          {nextTodaySession ? (
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Image
                  source={{
                    uri:
                      nextTodaySession.booking.customer_avatar_url ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        nextTodaySession.booking.customer_name || "Customer"
                      )}&background=2b2b2b&color=facc15`,
                  }}
                  className="w-10 h-10 rounded-full mr-3"
                />
                <View>
                  <Text className={`${textClass} font-semibold text-sm`}>
                    {nextTodaySession.booking.customer_name}
                  </Text>
                  <Text className={`${subtextClass} text-xs`}>
                    {nextTodaySession.booking.category_name ??
                      "Personal Training"}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <Text className={`${subtextClass} text-sm italic`}>
              Tidak ada sesi hari ini.
            </Text>
          )}
        </View>

        {/* NEW CUSTOMERS (real data) */}
        <View className="mx-6 p-5 rounded-3xl mb-8 shadow-lg" style={{ ...cardBorderStyle, shadowColor: colors.shadow }}>
          <View className="flex-row justify-between mb-3">
            <Text className={`${textClass} text-lg font-semibold`}>
              New Customers
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/trainer/schedule")}
            >
              <Text className="text-[#d6b25e] text-xs font-semibold">
                View All →
              </Text>
            </TouchableOpacity>
          </View>

          {newCustomers.length ? (
            newCustomers.map((c, i) => (
              <View
                key={c.customer_id}
                className="flex-row justify-between items-center mb-3 p-3 rounded-2xl"
                style={{ backgroundColor: colors.surfaceAlt }}
              >
                <View className="flex-row items-center">
                  <Image
                    source={{
                      uri:
                        c.avatar_url ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          c.customer_name || "Customer"
                        )}&background=2b2b2b&color=facc15`,
                    }}
                    className="w-10 h-10 rounded-full mr-3"
                  />
                  <View>
                    <Text className={`${textClass} font-semibold text-sm`}>
                      {c.customer_name}
                    </Text>
                    <Text className={`${subtextClass} text-xs`}>
                      {c.totalSessions} Sessions
                    </Text>
                  </View>
                </View>
                <StarIcon color="#d6b25e" size={18} />
              </View>
            ))
          ) : (
            <Text className={`${subtextClass} text-sm italic`}>
              Belum ada customer.
            </Text>
          )}
        </View>

        {/* WEEKLY INCOME CHART (real data) */}
        <View className="mx-6 p-5 rounded-3xl mb-8 shadow-lg" style={{ ...cardBorderStyle, shadowColor: colors.shadow }}>
          <View className="flex-row justify-between items-center mb-4">
            <Text className={`${textClass} text-lg font-semibold`}>
              Weekly Income
            </Text>
            <Text className="text-[#d6b25e] text-sm font-semibold">
              {/* placeholder growth, bisa dihitung beneran nanti */}
              {totalIncome > 0 ? "+12.4%" : "0%"}
            </Text>
          </View>
          <LineChart
            data={weeklyChartData}
            width={screenWidth}
            height={220}
            bezier
            withInnerLines={false}
            withOuterLines={false}
            chartConfig={{
              backgroundGradientFrom: isLight ? "#FFFFFF" : "#111111",
              backgroundGradientTo: isLight ? "#FFFFFF" : "#111111",
              color: (opacity = 1) => `rgba(214, 178, 94, ${opacity})`,
              labelColor: () => colors.subtext,
              propsForDots: {
                r: "4",
                strokeWidth: "2",
                stroke: "#d6b25e",
              },
            }}
            style={{
              borderRadius: 16,
            }}
          />
        </View>
      </ScrollView>
    </LinearGradient>
  );
};

export default HomeScreen;
