import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  FlatList,
  SafeAreaView,
  Alert,
  TextInput,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  PlayCircleIcon,
  ClockIcon,
  XMarkIcon,
} from "react-native-heroicons/solid";
import Animated, { FadeInDown } from "react-native-reanimated";
import CardHistory, { Training, Status } from "@ui/CardHistory";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { useNotifications } from "my-coach/hooks/useNotifications";
import LiveTrainingCard from "@components/customer/LiveTrainingCard";
import ActivityChart from "@components/customer/ActivityChart";

type PeriodMode = "week" | "month";

const STORAGE_KEY = "mycoach_my_activity_storage_v3";
const SCREEN_W = Dimensions.get("window").width;

const seedData: Training[] = [
  {
    id: 1,
    coach: "Coach Andi",
    category: "Strength Foundation",
    sessions: "12 Sessions",
    price: "Rp 1.250.000",
    status: "completed",
    date: "2026-05-10",
    location: "Studio A",
    progress: 100,
    flow: "completed",
    trainerStartedAt: "2026-05-10T08:00:00",
    trainerDoneAt: "2026-05-10T09:30:00",
    customerConfirmedAt: "2026-05-10T10:00:00",
    feedback:
      "Konsistensi sangat baik. Teknik dasar dan postur squat meningkat signifikan.",
    suggestion: "Lanjutkan progressive overload secara bertahap.",
    exercisesDone: ["Warm up mobility", "Squat", "Deadlift", "Core session"],
    nutrition: ["Protein intake after training", "Water 2L+", "Balanced meal"],
  },
  {
    id: 2,
    coach: "Coach Sinta",
    category: "Cardio Burn Session",
    sessions: "8 Sessions",
    price: "Rp 950.000",
    status: "ongoing",
    date: "2026-05-12",
    location: "Studio B",
    progress: 60,
    flow: "training_in_progress",
    trainerStartedAt: "2026-05-12T16:30:00",
    notes: "Fokus pada heart rate zone 2 dan recovery napas.",
  },
  {
    id: 3,
    coach: "Coach Raka",
    category: "Beginner Core Program",
    sessions: "10 Sessions",
    price: "Rp 1.100.000",
    status: "upcoming",
    date: "2026-05-14",
    location: "Studio C",
    progress: 0,
    flow: "waiting_trainer_start",
  },
  {
    id: 4,
    coach: "Coach Dimas",
    category: "Private Boxing Drill",
    sessions: "6 Sessions",
    price: "Rp 850.000",
    status: "pending_payment",
    date: "2026-05-15",
    location: "Studio D",
    progress: 0,
    flow: "waiting_trainer_start",
  },
  {
    id: 5,
    coach: "Coach Nia",
    category: "Mobility Recovery",
    sessions: "4 Sessions",
    price: "Rp 600.000",
    status: "cancelled",
    date: "2026-05-03",
    location: "Studio A",
    progress: 0,
    flow: "cancelled",
    notes: "Dibatalkan karena jadwal bentrok.",
  },
  {
    id: 6,
    coach: "Coach Joko",
    category: "Hypertrophy Push Day",
    sessions: "12 Sessions",
    price: "Rp 1.500.000",
    status: "ongoing",
    date: "2026-05-12",
    location: "Studio A",
    progress: 25,
    flow: "waiting_customer_confirm",
    trainerStartedAt: "2026-05-12T07:30:00",
    trainerDoneAt: "2026-05-12T08:30:00",
    notes: "Trainer sudah selesai. Customer tinggal konfirmasi.",
  },
];

function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function formatDateLabel(date: string) {
  try {
    const d = new Date(`${date}T00:00:00`);
    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return date;
  }
}

function toISODate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function getCompletedWeekBuckets(items: Training[]) {
  const now = new Date();
  const buckets = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - idx));
    const key = toISODate(d);
    const label = d.toLocaleDateString("id-ID", { weekday: "short" });
    return { key, label, completed: 0 };
  });

  for (const item of items ?? []) {
    if (item.status !== "completed") continue;
    const found = buckets.find((b) => b.key === item.date);
    if (found) found.completed += 1;
  }

  return buckets;
}

function getCompletedMonthBuckets(items: Training[]) {
  const now = new Date();
  const year = now.getFullYear();

  const buckets = Array.from({ length: 12 }).map((_, idx) => {
    const month = idx + 1;
    const key = `${year}-${String(month).padStart(2, "0")}`;
    const label = new Date(year, idx, 1).toLocaleDateString("id-ID", { month: "short" });
    return { key, label, completed: 0 };
  });

  for (const item of items ?? []) {
    if (item.status !== "completed") continue;
    const found = buckets.find((b) => b.key === item.date.slice(0, 7));
    if (found) found.completed += 1;
  }

  return buckets;
}

function groupByDate(items: Training[]) {
  const map: Record<string, Training[]> = {};
  (items ?? []).forEach((item) => {
    if (!item?.date) return;
    if (!map[item.date]) map[item.date] = [];
    map[item.date].push(item);
  });

  return Object.entries(map)
    .map(([date, list]) => ({
      date,
      list: [...list].sort((a, b) => {
        const aa = `${a.date} ${a.sessions}`;
        const bb = `${b.date} ${b.sessions}`;
        return aa < bb ? 1 : -1;
      }),
    }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
  subtitle,
}: {
  label: string;
  value: number | string;
  icon: React.ComponentType<any>;
  accent: string;
  subtitle: string;
}) {
  return (
    <View className="flex-1 rounded-3xl border border-white/10 bg-white/5 p-4">
      <View className="flex-row items-center justify-between">
        <View className={`h-11 w-11 items-center justify-center rounded-2xl ${accent}`}>
          <Icon size={20} color="#fff" />
        </View>
        <View className="items-end">
          <Text className="text-2xl font-extrabold text-white">{value}</Text>
          <Text className="text-[11px] text-white/45">{label}</Text>
        </View>
      </View>
      <Text className="mt-3 text-[11px] leading-4 text-white/50">{subtitle}</Text>
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      className={`mr-2 rounded-full border px-4 py-2 ${
        active ? "border-amber-300 bg-amber-300/15" : "border-white/10 bg-white/5"
      }`}
    >
      <Text className={`text-sm font-semibold ${active ? "text-amber-200" : "text-white/70"}`}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function PeriodToggle({
  value,
  onChange,
}: {
  value: PeriodMode;
  onChange: (v: PeriodMode) => void;
}) {
  return (
    <View className="flex-row rounded-full border border-white/10 bg-white/5 p-1">
      <TouchableOpacity
        onPress={() => onChange("week")}
        className={`px-4 py-2 rounded-full ${value === "week" ? "bg-amber-300" : "bg-transparent"}`}
      >
        <Text className={`text-xs font-bold ${value === "week" ? "text-black" : "text-white/70"}`}>
          Week
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => onChange("month")}
        className={`px-4 py-2 rounded-full ${value === "month" ? "bg-amber-300" : "bg-transparent"}`}
      >
        <Text className={`text-xs font-bold ${value === "month" ? "text-black" : "text-white/70"}`}>
          Month
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// TimelineChart and LiveTrainingCard are now imported from components

const MyActivity: React.FC = () => {
  const router = useRouter();
  const { unreadCount } = useNotifications();

  const [items, setItems] = useState<Training[]>([]);
  const [viewedIds, setViewedIds] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [periodMode, setPeriodMode] = useState<PeriodMode>("week");
  const [selected, setSelected] = useState<Training | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [reschedInput, setReschedInput] = useState("");
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!mounted) return;

        if (raw) {
          const parsed = JSON.parse(raw);
          setItems(Array.isArray(parsed?.items) ? parsed.items : seedData);
          setViewedIds(Array.isArray(parsed?.viewedIds) ? parsed.viewedIds : []);
        } else {
          setItems(seedData);
          setViewedIds([]);
          await AsyncStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ items: seedData, viewedIds: [] })
          );
        }
      } catch {
        if (mounted) {
          setItems(seedData);
          setViewedIds([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const persist = async (nextItems: Training[], nextViewedIds: number[]) => {
    setItems(nextItems);
    setViewedIds(nextViewedIds);
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items: nextItems, viewedIds: nextViewedIds })
    );
  };

  const categoryOptions = useMemo(() => {
    const unique = Array.from(new Set((items ?? []).map((i) => i.category).filter(Boolean)));
    return ["All", ...unique];
  }, [items]);

  const trainingOptions: Array<{ key: Status | "all"; label: string }> = [
    { key: "all", label: "All" },
    { key: "pending_payment", label: "Pending" },
    { key: "upcoming", label: "Upcoming" },
    { key: "ongoing", label: "Ongoing" },
    { key: "completed", label: "Completed" },
    { key: "cancelled", label: "Cancelled" },
  ];

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const safe = items ?? [];

    return safe.filter((it) => {
      if (categoryFilter !== "All" && it.category !== categoryFilter) return false;
      if (statusFilter !== "all" && it.status !== statusFilter) return false;

      if (q) {
        const hay = [
          it.coach,
          it.category,
          it.sessions,
          it.price,
          it.date,
          it.location,
          it.notes,
          it.feedback,
          it.suggestion,
          it.status,
          it.flow,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [items, search, categoryFilter, statusFilter]);

  const completedItems = useMemo(
    () => (filteredItems ?? []).filter((i) => i.status === "completed"),
    [filteredItems]
  );

  const ongoingItems = useMemo(
    () => (filteredItems ?? []).filter((i) => i.status === "ongoing"),
    [filteredItems]
  );

  const totals = useMemo(() => {
    const safe = filteredItems ?? [];
    return {
      pending_payment: safe.filter((i) => i.status === "pending_payment").length,
      upcoming: safe.filter((i) => i.status === "upcoming").length,
      ongoing: safe.filter((i) => i.status === "ongoing").length,
      completed: safe.filter((i) => i.status === "completed").length,
      cancelled: safe.filter((i) => i.status === "cancelled").length,
    };
  }, [filteredItems]);

  const timelineData = useMemo(() => {
    return periodMode === "week"
      ? getCompletedWeekBuckets(completedItems)
      : getCompletedMonthBuckets(completedItems);
  }, [completedItems, periodMode]);

  const groupedHistory = useMemo(() => groupByDate(filteredItems), [filteredItems]);

  const openTraining = (t: Training) => {
    setSelected(t);
    setReschedInput(t.date);
    setModalVisible(true);

    if (!viewedIds.includes(t.id)) {
      const nextViewed = [...viewedIds, t.id];
      setViewedIds(nextViewed);
      AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ items, viewedIds: nextViewed })
      ).catch(() => {});
    }
  };

  const updateItem = async (id: number, updater: (item: Training) => Training) => {
    const next = (items ?? []).map((it) => (it.id === id ? updater(it) : it));
    await persist(next, viewedIds);
  };

  const startTraining = async (id: number) => {
    await updateItem(id, (item) => ({
      ...item,
      status: "ongoing",
      flow: "training_in_progress",
      trainerStartedAt: item.trainerStartedAt ?? new Date().toISOString(),
      progress: Math.max(item.progress ?? 0, 30),
    }));
    Alert.alert("Berhasil", "Trainer memulai pelatihan.");
  };

  const doneTraining = async (id: number) => {
    await updateItem(id, (item) => ({
      ...item,
      status: "ongoing",
      flow: "waiting_customer_confirm",
      trainerDoneAt: new Date().toISOString(),
      progress: Math.max(item.progress ?? 0, 90),
    }));
    Alert.alert("Berhasil", "Trainer menandai pelatihan selesai. Customer bisa konfirmasi.");
  };

  const customerConfirmDone = async (id: number) => {
    await updateItem(id, (item) => ({
      ...item,
      status: "completed",
      flow: "completed",
      customerConfirmedAt: new Date().toISOString(),
      progress: 100,
      feedback: item.feedback || "Pelatihan sudah selesai dan dikonfirmasi oleh customer.",
      suggestion: item.suggestion || "Pertahankan konsistensi latihan dan recovery.",
      exercisesDone: item.exercisesDone || ["Warm up", "Main session", "Cool down"],
      nutrition: item.nutrition || ["Water intake", "Protein intake", "Balanced meal"],
    }));
    setModalVisible(false);
    Alert.alert("Berhasil", "Customer sudah mengonfirmasi pelatihan selesai.");
  };

  const cancelBooking = async (id: number) => {
    Alert.alert("Batalkan booking?", "Data akan dipindahkan ke status cancelled.", [
      { text: "Batal", style: "cancel" },
      {
        text: "Ya, batalkan",
        style: "destructive",
        onPress: async () => {
          await updateItem(id, (item) => ({
            ...item,
            status: "cancelled",
            flow: "cancelled",
            progress: 0,
          }));
          setModalVisible(false);
        },
      },
    ]);
  };

  const rescheduleBooking = async (id: number, newDate: string) => {
    const trimmed = newDate.trim();
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);

    if (!valid) {
      Alert.alert("Format salah", "Gunakan format tanggal YYYY-MM-DD.");
      return;
    }

    await updateItem(id, (item) => ({
      ...item,
      date: trimmed,
      status: "upcoming",
      flow: "waiting_trainer_start",
    }));

    Alert.alert("Berhasil", "Jadwal berhasil diubah.");
  };

  const payNow = (id: number) => {
    Alert.alert("Pay Now", `Hubungkan ke halaman pembayaran untuk booking #${id}.`);
  };

  const visibleItems = filteredItems;

  const header = (
    <View className="px-4 pt-5">
      <View className="overflow-hidden rounded-[34px] border border-white/10 bg-white/5 p-5">
        <Text className="text-[12px] font-semibold tracking-[0.3px] text-amber-200/80">
          Customer Dashboard
        </Text>
        <Text className="mt-2 text-3xl font-extrabold text-white">My Activity</Text>
        <Text className="mt-2 max-w-[92%] text-[13px] leading-5 text-white/55">
          Pantau progress pelatihan yang sudah selesai, sesi yang sedang berlangsung, dan semua status dalam satu halaman.
        </Text>

        <View className="mt-5 flex-row gap-3">
          <StatCard
            label="Ongoing"
            value={totals.ongoing}
            icon={ClockIcon}
            accent="bg-emerald-500/20"
            subtitle="Sesi sedang berjalan"
          />
          <StatCard
            label="Completed"
            value={totals.completed}
            icon={CheckCircleIcon}
            accent="bg-emerald-500/20"
            subtitle="Pelatihan selesai"
          />
        </View>

        <View className="mt-3 flex-row gap-3">
          <StatCard
            label="Upcoming"
            value={totals.upcoming}
            icon={CalendarDaysIcon}
            accent="bg-sky-500/20"
            subtitle="Jadwal berikutnya"
          />
          <StatCard
            label="Pending"
            value={totals.pending_payment}
            icon={ExclamationCircleIcon}
            accent="bg-amber-500/20"
            subtitle="Menunggu pembayaran"
          />
        </View>
      </View>

      <View className="mt-4">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-[18px] font-extrabold text-white">Timeline</Text>
          <PeriodToggle value={periodMode} onChange={setPeriodMode} />
        </View>
        <ActivityChart data={timelineData} mode={periodMode} items={items} />
      </View>

      <View className="mt-4 rounded-[28px] border border-white/10 bg-white/5 px-4 py-3">
        <View className="flex-row items-center">
          <MagnifyingGlassIcon size={18} color="#F5D36D" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search activity, coach, category, status..."
            placeholderTextColor="#8d8256"
            className="ml-2 flex-1 text-[13px] text-white"
          />
        </View>
      </View>

      <View className="mt-4">
        <Text className="mb-2 text-[12px] font-semibold text-white/45">Filter Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {categoryOptions.map((category) => (
            <Chip
              key={category}
              label={category}
              active={categoryFilter === category}
              onPress={() => setCategoryFilter(category)}
            />
          ))}
        </ScrollView>
      </View>

      <View className="mt-4">
        <Text className="mb-2 text-[12px] font-semibold text-white/45">Filter Training</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {trainingOptions.map((t) => (
            <Chip
              key={t.key}
              label={t.label}
              active={statusFilter === t.key}
              onPress={() => setStatusFilter(t.key)}
            />
          ))}
        </ScrollView>
      </View>

      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => router.push("/customer/history" as any)}
        className="mt-4 overflow-hidden rounded-3xl"
      >
        <LinearGradient
          colors={["#191919", "#121212", "#0C0C0C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 16 }}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-[14px] font-extrabold text-white">
                Open Customer History
              </Text>
              <Text className="mt-1 text-[12px] leading-5 text-white/50">
                Pindah ke halaman history untuk melihat completed dan cancelled training.
              </Text>
            </View>
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-amber-300/15 border border-amber-300/20">
              <ArrowRightIcon size={18} color="#F5D36D" />
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>

      {ongoingItems.length > 0 ? (
        <Animated.View entering={FadeInDown.delay(300).duration(600)} className="mt-5">
          <View className="mb-3 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#34D399', marginRight: 8 }} />
              <Text className="text-[18px] font-extrabold text-white">Sedang Berlangsung</Text>
            </View>
            <View style={{ backgroundColor: 'rgba(52,211,153,0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(52,211,153,0.2)' }}>
              <Text style={{ color: '#34D399', fontSize: 11, fontWeight: '700' }}>{ongoingItems.length} aktif</Text>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 16 }}>
            {ongoingItems.map((item) => (
              <LiveTrainingCard key={item.id} item={item} />
            ))}
          </ScrollView>
        </Animated.View>
      ) : (
        <View className="mt-5 rounded-[28px] border border-dashed border-white/10 bg-white/5 p-5">
          <Text className="text-white/60 font-semibold">Tidak ada pelatihan ongoing saat ini</Text>
        </View>
      )}

      <View className="mt-5">
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-[18px] font-extrabold text-white">
            {statusFilter === "all"
              ? "Daftar Aktivitas"
              : statusFilter === "pending_payment"
              ? "Pending Payment"
              : statusFilter === "upcoming"
              ? "Up Coming"
              : statusFilter === "ongoing"
              ? "On Going"
              : statusFilter === "completed"
              ? "Completed"
              : "Cancelled"}
          </Text>
          <Text className="text-[12px] text-white/45">{visibleItems.length} item</Text>
        </View>
      </View>
    </View>
  );

  const renderEmpty = () => (
    <View className="mx-4 rounded-[28px] border border-dashed border-white/10 bg-white/5 p-6 items-center">
      <Text className="text-white/60 font-semibold">Tidak ada data pada filter ini</Text>
      <Text className="mt-2 text-[12px] text-white/45 text-center">
        Ubah kategori, status, atau kata pencarian untuk melihat aktivitas lain.
      </Text>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-black">
      <HeaderActions
        backTo="/customer"
        showChatDot={unreadCount > 0}
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <View className="flex-row items-center justify-center mt-6 mb-6 px-8">
            <Text className="text-[#E7CA66] font-extrabold text-2xl text-center">
              My Activity
            </Text>
          </View>

          <FlatList
            data={visibleItems}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <View className="px-4">
                <CardHistory
                  item={item}
                  viewedIds={viewedIds}
                  openTraining={openTraining}
                  modalVisible={modalVisible}
                  setModalVisible={setModalVisible}
                  selected={selected}
                  actorRole="customer"
                  startTraining={startTraining}
                  doneTraining={doneTraining}
                  customerConfirmDone={customerConfirmDone}
                  cancelBooking={cancelBooking}
                  rescheduleBooking={rescheduleBooking}
                  reschedInput={reschedInput}
                  setReschedInput={setReschedInput}
                  payNow={payNow}
                />
              </View>
            )}
            ListHeaderComponent={header}
            ListEmptyComponent={loading ? renderEmpty : renderEmpty}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 34 }}
          />
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default MyActivity;