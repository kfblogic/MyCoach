// trainer/withdraw/index.tsx
import React, { useMemo } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  Dimensions,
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
  UserIcon,
  MapPinIcon,
  UserCircleIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  CheckBadgeIcon,
  CalendarDaysIcon,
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
} from "@hooks/useTrainerBookingsRealtime";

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


export default function HomeScreen() {
  const router = useRouter();
  const [trainerPoints, setTrainerPoints] = React.useState<number | null>(null);
  const [trainerIncome, setTrainerIncome] = React.useState<number | null>(null);
  const [pointsHistory, setPointsHistory] = React.useState<TrainerPointHistory[]>([]);
  const [pointsLoading, setPointsLoading] = React.useState<boolean>(true);

  const { loading, user, profile } = useProfile();

  const [verificationStatus, setVerificationStatus] =
    React.useState<VerificationStatus>("unverified");
  const [verifLoading, setVerifLoading] = React.useState<boolean>(true);

  // ==== BOOKINGS REALTIME (income, sessions, customers, today) ====
  const { bookings, loading: bookingsLoading } = useTrainerBookingsRealtime();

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
            b.sessions.filter(
              (s) => s.date === today && isSessionActive(s)
            ).length,
          0
        ),
    [bookings, today]
  );


  // jumlah customer unik
  const customersCount = useMemo(() => {
    const set = new Set<string>();
    bookings.forEach((b) => set.add(b.customer_id));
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

  React.useEffect(() => {
    if (!user?.id) return;

    let cancelled = false;

    const loadTrainerPoints = async () => {
      try {
        // ambil saldo total_points & total_income dari trainer
        const { data: trainerRow, error: trainerErr } = await supabase
          .from("trainer")
          .select("total_points, total_income")
          .eq("id", user.id)
          .maybeSingle();

        if (trainerErr) {
          console.log("load trainer points error", trainerErr);
        }

        if (!cancelled && trainerRow) {
          setTrainerPoints(trainerRow.total_points ?? 0);
          setTrainerIncome(trainerRow.total_income ?? 0);
        }

        // ambil history poin
        const { data: historyRows, error: histErr } = await supabase
          .from("trainer_points_history")
          .select(
            "id, points, amount, status, type, note, created_at"
          )
          .eq("trainer_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20);

        if (histErr) {
          console.log("load trainer_points_history error", histErr);
        }

        if (!cancelled && historyRows) {
          setPointsHistory(historyRows as TrainerPointHistory[]);
        }
      } catch (e) {
        if (!cancelled) console.log("loadTrainerPoints exception", e);
      } finally {
        if (!cancelled) setPointsLoading(false);
      }
    };

    loadTrainerPoints();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);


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
            tag: "HomeScreen(Trainer): loadInitial"
          })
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
          tag: "HomeScreen(Trainer): verification fetch"
        })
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
      <View className="flex-1 bg-black items-center justify-center">
        <Text className="text-[#d6b25e] text-lg">Loading profile...</Text>
      </View>
    );
  }

  const trainerAvatar =
    profile?.avatar_url || "https://i.pravatar.cc/150?img=5";
  const name =
    profile?.full_name || user?.user_metadata?.full_name || "Unknown";
  const email = user?.email || "No email";
  const phone = profile?.phone || "-";
  const address = profile?.address || "-";
  const gender = profile?.gender || "-";
  const bio = profile?.bio || "Belum ada bio.";

  const pointsDisplay = pointsLoading ? "..." : String(points);
  const sessionsDisplay = bookingsLoading ? "..." : String(sessionsToday);
  const customersDisplay = bookingsLoading ? "..." : String(customersCount);
  const items = [
    {
      label: "Points",
      value: pointsDisplay,
      icon: StarIcon,
      route: "/trainer/withdraw",
    },
    {
      label: "Sessions",
      value: sessionsDisplay,
      icon: ClockIcon,
      route: "/trainer/TrainingFinish",
    },
    {
      label: "Customers",
      value: customersDisplay,
      icon: UserGroupIcon,
      // route: "/trainer/customers",
    },
  ];
  return (
    <LinearGradient
      colors={["#000000", "#0D0D0D", "#1A1A1A"]}
      style={{ flex: 1, paddingTop: 50 }}
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* HEADER */}
        <View className="flex-row justify-between items-center px-6 mb-6">
          <View>
            <Text className="text-white text-2xl font-bold tracking-wide">
              Welcome Back,
            </Text>
            <Text className="text-[#d6b25e] text-xl font-semibold">
              {name} 👋
            </Text>
          </View>

          <View className="flex-row items-center space-x-3">
            <TouchableOpacity
              onPress={() => router.push("/trainer/profile/")}
              className="bg-[#1A1A1A] p-3 mr-2 rounded-full"
            >
              <Cog6ToothIcon color="#d6b25e" size={22} />
            </TouchableOpacity>

            <TouchableOpacity className="bg-[#1A1A1A] p-3 rounded-full">
              <BellIcon color="#d6b25e" size={24} />
              <View className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-red-500" />
            </TouchableOpacity>
          </View>
        </View>

        {/* STATS: Points, Sessions, Customers */}
        <View className="bg-[#111111] rounded-3xl px-3 py-4 shadow-xl shadow-black/50 mx-6 mb-8 flex-row justify-between">
          {items.map((item, index) => {
            const Icon = item.icon;
            const isClickable = Boolean(item.route);

            return (
              <TouchableOpacity
                key={index}
                disabled={!isClickable}
                onPress={() => {
                  if (item.route) router.push(item.route);
                }}
                activeOpacity={isClickable ? 0.8 : 1}
                className={`
          flex-1 mx-1 p-4 rounded-2xl 
          bg-[#1a1a1a] 
          items-center 
          shadow-md shadow-black/40
          border border-white/5
          ${!isClickable ? "opacity-40" : ""}
        `}
              >
                <View className="p-2 rounded-2xl bg-[#d6b25e]/10 shadow-sm shadow-[#d6b25e]/20 mb-2">
                  <Icon color="#d6b25e" size={22} />
                </View>

                <Text className="text-[#d6b25e] text-[20px] font-bold">
                  {item.value}
                </Text>

                <Text className="text-gray-400 text-[12px] mt-1 tracking-wide">
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="bg-[#111111] mx-6 p-5 rounded-3xl shadow-lg shadow-black/40 mb-6">
          <TouchableOpacity onPress={() => router.push("/trainer/profile/edit")}>
            {/* PROFILE OVERVIEW (seperti sebelumnya) */}
            {/* Header Profile Section */}
            <View className="flex-row items-center mb-5">
              <Image
                source={{ uri: trainerAvatar }}
                className="w-20 h-20 rounded-full mr-4 border-2 border-[#d6b25e]"
              />
              <View className="flex-1">
                <Text className="text-white text-xl font-extrabold tracking-wide">
                  {name}
                </Text>
                <View className="flex-row items-center space-x-1">
                  <UserIcon color="#d6b25e" size={16} />
                  <Text className="text-gray-400 text-sm">Elite Trainer</Text>
                </View>
                <View className="mt-2 bg-[#1e1e1e] h-2 rounded-full overflow-hidden">
                  <View className="bg-[#d6b25e] h-2 w-[80%]" />
                </View>
              </View>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push("/trainer/profile-preview")}
            activeOpacity={0.8}
            className="mt-5 bg-[#d6b25e] py-3 rounded-2xl items-center shadow shadow-black/40"
          >
            <Text className="text-black font-extrabold tracking-wide text-base">
              Preview Profile
            </Text>
          </TouchableOpacity>
          <View className="border-t border-[#2a2a2a] mb-4" />

          <View className="space-y-3">
            <View className="flex-row items-center">
              <EnvelopeIcon color="#d6b25e" size={18} />
              <Text className="text-gray-300 text-sm ml-2">
                <Text className="text-[#d6b25e] font-semibold">Email: </Text>
                {email}
              </Text>
            </View>

            <View className="flex-row items-center">
              <PhoneIcon color="#d6b25e" size={18} />
              <Text className="text-gray-300 text-sm ml-2">
                <Text className="text-[#d6b25e] font-semibold">Phone: </Text>
                {phone}
              </Text>
            </View>

            <View className="flex-row items-start">
              <MapPinIcon color="#d6b25e" size={18} />
              <Text className="text-gray-300 text-sm ml-2 flex-1">
                <Text className="text-[#d6b25e] font-semibold">
                  Address:{" "}
                </Text>
                {address}
              </Text>
            </View>

            <View className="flex-row items-center">
              <UserCircleIcon color="#d6b25e" size={18} />
              <Text className="text-gray-300 text-sm ml-2">
                <Text className="text-[#d6b25e] font-semibold">Gender: </Text>
                {gender}
              </Text>
            </View>

            <View className="flex-row items-start">
              <DocumentTextIcon color="#d6b25e" size={18} />
              <Text className="text-gray-300 text-sm ml-2 flex-1 leading-5">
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
          <Text className="text-white text-lg font-semibold mb-4">
            Quick Access
          </Text>
          <View className="flex-row flex-wrap justify-between">
            {[
              {
                label: "Messages",
                icon: ChatBubbleOvalLeftIcon,
                route: "/trainer/message/TrainerChatList",
              },
              {
                label: "History",
                icon: ClockIcon,
                route: "/trainer/history",
              },
              {
                label: "Schedule",
                icon: CalendarDaysIcon,
                route: "/trainer/trainercalendar",
              },
              {
                label: "Availability",
                icon: PlayCircleIcon,
                route: "/trainer/timetrainer",
              },
            ].map((item, index) => {
              const Icon = item.icon;
              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => router.push(item.route)}
                  className="bg-[#111111] w-[47%] mb-4 p-4 rounded-2xl items-center shadow-md shadow-black/40"
                >
                  <Icon color="#d6b25e" size={28} />
                  <Text className="text-gray-300 mt-2 font-semibold text-sm">
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* TODAY’S SESSION (pakai data beneran) */}
        <View className="bg-[#111111] mx-6 p-5 rounded-3xl mb-8 shadow-lg shadow-black/50">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-white font-semibold text-lg">
              Today’s Session
            </Text>
            <Text className="text-gray-400 text-sm">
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
                  <Text className="text-white font-semibold text-sm">
                    {nextTodaySession.booking.customer_name}
                  </Text>
                  <Text className="text-gray-400 text-xs">
                    {nextTodaySession.booking.category_name ??
                      "Personal Training"}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <Text className="text-gray-400 text-sm italic">
              Tidak ada sesi hari ini.
            </Text>
          )}
        </View>

        {/* NEW CUSTOMERS (real data) */}
        <View className="bg-[#111111] mx-6 p-5 rounded-3xl mb-8 shadow-lg shadow-black/40">
          <View className="flex-row justify-between mb-3">
            <Text className="text-white text-lg font-semibold">
              New Customers
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/trainer/trainercalendar/")}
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
                className="flex-row justify-between items-center mb-3 bg-[#1a1a1a] p-3 rounded-2xl"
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
                    <Text className="text-white font-semibold text-sm">
                      {c.customer_name}
                    </Text>
                    <Text className="text-gray-400 text-xs">
                      {c.totalSessions} Sessions
                    </Text>
                  </View>
                </View>
                <StarIcon color="#d6b25e" size={18} />
              </View>
            ))
          ) : (
            <Text className="text-gray-400 text-sm italic">
              Belum ada customer.
            </Text>
          )}
        </View>

        {/* WEEKLY INCOME CHART (real data) */}
        <View className="bg-[#111111] mx-6 p-5 rounded-3xl mb-8 shadow-lg shadow-black/40">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-white text-lg font-semibold">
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
              backgroundGradientFrom: "#111111",
              backgroundGradientTo: "#111111",
              color: (opacity = 1) => `rgba(214, 178, 94, ${opacity})`,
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
}
