// app/customer/history/index.tsx (baru)
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  FlatList,
  Platform,
  KeyboardAvoidingView,
  Image,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  CheckBadgeIcon,
  ClockIcon,
  CalendarDaysIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  CalendarIcon,
} from "react-native-heroicons/solid";
import { Calendar } from "react-native-calendars";
import HeaderActions from "@ui/BackChatHeader";
import { SafeAreaView } from "react-native-safe-area-context";
import { RESCHEDULE_SESSIONS_KEY } from "@lib/bookingStorageKeys";
import { useBookingsRealtime, EnrichedBooking } from "@hooks/useBookingsRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { useFocusEffect, useRouter } from "expo-router";

import {
  useTrainingSessionReportsRealtime,
  type TrainingSessionReport,
} from "@hooks/useTrainingSessionReportsRealtime";

import { getPublicUrl } from "@lib/getBucketUrl";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";

type StatusGroup = "completed" | "ongoing" | "upcoming" | "cancelled";

// ====== Helper tanggal & jam ======
const pad2 = (n: number) => String(n).padStart(2, "0");

const toDateTime = (date: string, time: string) =>
  new Date(`${date}T${time.slice(0, 5)}:00`);

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const parseDate = (s: string) => {
  if (!s) return null;
  const [y, m, d] = s.split("-").map((n) => Number(n));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

// Date -> YYYY-MM-DD
const toISOLocal = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// Hitung status_group berdasarkan kumpulan sesi di **tanggal yang sama**
function statusGroupFromSessions(
  sessions: { date: string; time: string; status?: string }[]
): StatusGroup {
  const today = todayStr();

  const hasCompleted = sessions.some((s) => s.status === "completed");
  const hasCancelled = sessions.some(
    (s) => s.status === "cancelled" || s.status === "cancel_pending"
  );
  const hasActiveToday = sessions.some(
    (s) =>
      s.date === today &&
      (!s.status || s.status === "upcoming" || s.status === "ongoing")
  );

  if (hasCancelled && !hasCompleted && !hasActiveToday) return "cancelled";
  if (hasActiveToday) return "ongoing";
  if (hasCompleted) return "completed";

  // Sisanya anggap upcoming
  return "upcoming";
}

// Row per (booking, tanggal)
type SessionItem = {
  id: string; // `${bookingId}-${date}`
  booking: EnrichedBooking;
  bookingId: string;
  coach_name: string;
  category_names: string[];
  date: string;
  times: string[]; // HH:MM
  sessions: {
    date: string;
    time: string;
    status?: string;
  }[];
  status_group: StatusGroup;
  status_raw: string;
  notes?: string | null;
};

type RescheduleDraft = {
  bookingId: string;
  trainerId: string | null;
  serviceCategoryId: string | null;
  sessions: { date: string; time: string }[];
};


const CustomerHistory: React.FC = () => {
  const router = useRouter();
  const { bookings, loading, reload } = useBookingsRealtime();
  const { unreadCount } = useNotifications();

  const [reschedDraft, setReschedDraft] = useState<RescheduleDraft | null>(null);
  const [confirmingReschedule, setConfirmingReschedule] = useState(false);
  const [cancellingSession, setCancellingSession] = useState(false);

  // Range picker
  const [showRangePicker, setShowRangePicker] = useState(false);
  const [rangeStart, setRangeStart] = useState<string>(""); // YYYY-MM-DD
  const [rangeEnd, setRangeEnd] = useState<string>("");

  // Filter kategori
  const { groups } = useCategoriesRealtime();
  const categoriesForFilter = useMemo(() => {
    const names = groups.flatMap((g) => g.categories.map((c) => c.name));
    return [
      "All",
      ...Array.from(new Set(names)).sort((a, b) => a.localeCompare(b)),
    ];
  }, [groups]);

  // Filter UI
  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  // ====== BENTUKKAN ROW PER (BOOKING, TANGGAL) DARI sessions ======
  const sessionItems: SessionItem[] = useMemo(() => {
    const items: SessionItem[] = [];

    for (const b of bookings) {
      const sessions = (b.sessions ?? []) as {
        date: string;
        time: string;
        status?: string;
      }[];
      if (!sessions.length) continue;

      // group by date -> 1 row per tanggal
      const byDate: Record<string, typeof sessions> = {};
      for (const s of sessions) {
        if (!s.date) continue;
        if (!byDate[s.date]) byDate[s.date] = [];
        byDate[s.date].push(s);
      }

      Object.entries(byDate).forEach(([date, list]) => {
        // sort jam per tanggal
        const sorted = [...list].sort(
          (a, b) =>
            toDateTime(a.date, a.time).getTime() -
            toDateTime(b.date, b.time).getTime()
        );
        const times = sorted.map((s) => s.time.slice(0, 5));
        const status_group = statusGroupFromSessions(list);
        const status_raw = status_group;

        items.push({
          id: `${b.id}-${date}`,
          booking: b,
          bookingId: b.id,
          coach_name: b.coach_name,
          category_names: b.category_names,
          date,
          times,
          sessions: sorted,
          status_group,
          status_raw,
          notes: b.notes,
        });
      });
    }

    // sort default: terbaru dulu berdasarkan tanggal + jam pertama
    return items.sort((a, b) => {
      const da = toDateTime(a.date, a.times[0] ?? "00:00").getTime();
      const db = toDateTime(b.date, b.times[0] ?? "00:00").getTime();
      return db - da; // descending
    });
  }, [bookings]);

  // === filtering per ROW sesi (bukan per booking lagi) ===
  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);

    return sessionItems.filter((row) => {
      // filter kategori
      if (categoryFilter !== "All") {
        const match = row.category_names.some(
          (nm) => nm.toLowerCase() === categoryFilter.toLowerCase()
        );
        if (!match) return false;
      }

      // search coach / kategori / status_group
      if (q) {
        const hay = `${row.coach_name} ${row.category_names.join(
          " "
        )} ${row.status_group}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      // filter range by tanggal sesi
      if (from || to) {
        const d = parseDate(row.date);
        if (!d) return false;
        if (from && d < from) return false;
        if (to && d > to) return false;
      }

      return true;
    });
  }, [sessionItems, search, categoryFilter, dateFrom, dateTo]);

  const byGroup = (g: StatusGroup) =>
    filteredSessions.filter((row) => row.status_group === g);

  // ====== STATE MODAL DETAIL PER SESI ======
  const [sessionModalVisible, setSessionModalVisible] = useState(false);
  const [sessionModalItem, setSessionModalItem] = useState<SessionItem | null>(
    null
  );
  const [selectedSessionTime, setSelectedSessionTime] = useState<string | null>(
    null
  );

  // Ambil semua laporan untuk booking yang sedang dibuka (realtime)
  const { reports, loading: reportsLoading } = useTrainingSessionReportsRealtime({
    bookingId: sessionModalItem?.bookingId ?? undefined,
  });

  // status dan waktu sesi yang sedang dipilih di modal
  const currentSessionStatus: string | null = useMemo(() => {
    if (!sessionModalItem || !selectedSessionTime) return null;
    const s = sessionModalItem.sessions.find(
      (ss) => ss.time.slice(0, 5) === selectedSessionTime
    );
    return s?.status ?? null;
  }, [sessionModalItem, selectedSessionTime]);

  const handleConfirmReschedule = async () => {
    if (!reschedDraft) return;
    setConfirmingReschedule(true);

    try {
      const { bookingId, sessions: newSessions } = reschedDraft;

      const { data: b, error } = await supabase
        .from("bookings")
        .select("sessions, customer_id, trainer_id, service_category_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (error || !b) {
        Alert.alert("Gagal", "Tidak bisa memuat data booking.");
        return;
      }

      const oldSessions: { date: string; time: string; status?: string }[] =
        (b.sessions ?? []) as any[];

      if (!oldSessions.length) {
        Alert.alert("Gagal", "Booking ini belum memiliki sesi.");
        return;
      }

      let merged: { date: string; time: string; status?: string }[] = [];

      // ========= CASE 1: reschedule SATU sesi (via modal "Reschedule Sesi Ini") =========
      if (
        newSessions.length === 1 &&
        sessionModalItem &&
        sessionModalItem.bookingId === bookingId &&
        selectedSessionTime
      ) {
        const targetDate = sessionModalItem.date;            // tanggal sesi yang sedang dibuka
        const targetTime = selectedSessionTime;              // jam sesi yang sedang dibuka (HH:MM)
        const replacement = newSessions[0];

        merged = oldSessions.map((s) => {
          const sTime = s.time.slice(0, 5);
          if (s.date === targetDate && sTime === targetTime) {
            // Ganti hanya sesi ini ke jadwal baru
            return {
              ...s,
              date: replacement.date,
              time: replacement.time,
              status: "upcoming" as const,
            };
          }
          return s;
        });
      }
      // ========= CASE 2: reschedule SEMUA upcoming (behaviour lama) =========
      else {
        const preserved = oldSessions.filter((s) => {
          const st = s.status ?? "";
          return st === "completed" || st === "cancelled" || st === "ongoing";
        });

        const upcomingNew = newSessions.map((s) => ({
          date: s.date,
          time: s.time,
          status: "upcoming" as const,
        }));

        merged = [...preserved, ...upcomingNew];
      }

      // Simpan hasil merge
      const { error: upErr } = await supabase
        .from("bookings")
        .update({ sessions: merged })
        .eq("id", bookingId);

      if (upErr) {
        Alert.alert("Gagal", "Tidak bisa menyimpan perubahan jadwal.");
        return;
      }

      // Notifikasi ke trainer
      await supabase.from("notifications").insert({
        user_id: b.trainer_id,
        role: "trainer",
        type: "rescheduled",
        title: "Jadwal Diubah Customer",
        message: "Customer mengubah jadwal sesi latihan.",
        booking_id: bookingId,
        data: {
          customer_id: b.customer_id,
          service_category_id: b.service_category_id,
          sessions: newSessions,
        },
      });

      await AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY);
      setReschedDraft(null);
      closeSessionModal();
      Alert.alert("Berhasil", "Reschedule berhasil dikonfirmasi.");
      reload();
    } finally {
      setConfirmingReschedule(false);
    }
  };



  const handleCancelCurrentSession = async () => {
    if (!sessionModalItem || !selectedSessionTime) return;
    setCancellingSession(true);

    try {
      // cari sesi yg dipilih
      const session = sessionModalItem.sessions.find(
        (s) => s.time.slice(0, 5) === selectedSessionTime
      );
      if (!session) {
        Alert.alert("Gagal", "Sesi tidak ditemukan.");
        return;
      }

      const bookingId = sessionModalItem.bookingId;

      // ambil data booking (buat update sessions + data notifikasi)
      const { data: b, error } = await supabase
        .from("bookings")
        .select("sessions, customer_id, trainer_id, service_category_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (error || !b) {
        Alert.alert("Gagal", "Gagal memuat data booking.");
        return;
      }

      const oldSessions: { date: string; time: string; status?: string }[] =
        (b.sessions ?? []) as any[];

      // tandai sesi ini sebagai cancelled
      const updatedSessions = oldSessions.map((s) => {
        if (
          s.date === session.date &&
          s.time.slice(0, 5) === session.time.slice(0, 5)
        ) {
          return { ...s, status: "cancelled" as const };
        }
        return s;
      });

      const { error: upErr } = await supabase
        .from("bookings")
        .update({ sessions: updatedSessions })
        .eq("id", bookingId);

      if (upErr) {
        Alert.alert("Gagal", "Tidak bisa membatalkan sesi.");
        return;
      }

      // ==============================
      //  REFUND POINT 1 SESI (via RPC)
      // ==============================
      try {
        const note = `Refund 1 sesi booking ${bookingId} (tanggal ${session.date} jam ${session.time.slice(
          0,
          5
        )})`;

        const { error: refundErr } = await supabase.rpc(
          "customer_refund_for_booking",
          {
            p_booking_id: bookingId,
            p_note: note,
          }
        );

        if (refundErr) {
          logErrorToServer({
            error: refundErr,
            tag: "CustomerHistory:handleCancelCurrentSession(booking error)"
          })
        }
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "CustomerHistory:handleCancelCurrentSession(rpc refund error)"
        })
      }

      // ==============================
      //  NOTIFIKASI UNTUK TRAINER
      // ==============================
      await supabase.from("notifications").insert({
        user_id: b.trainer_id,
        role: "trainer",
        type: "canceled",
        title: "Booking Dibatalkan",
        message: "Customer membatalkan salah satu sesi latihan.",
        booking_id: bookingId,
        data: {
          customer_id: b.customer_id,
          service_category_id: b.service_category_id,
          session_date: session.date,
          session_time: session.time.slice(0, 5),
        },
      });

      Alert.alert("Berhasil", "Sesi berhasil dibatalkan.");
      setSessionModalVisible(false);
      reload();
    } finally {
      setCancellingSession(false);
    }
  };

  // laporannya (dari hook) untuk sesi tanggal & jam yang dipilih
  const currentSessionReport: TrainingSessionReport | null = useMemo(() => {
    if (!sessionModalItem || !selectedSessionTime) return null;
    const date = sessionModalItem.date;
    return (
      reports.find(
        (r) =>
          r.booking_id === sessionModalItem.bookingId &&
          r.session_date === date &&
          r.session_time.slice(0, 5) === selectedSessionTime
      ) || null
    );
  }, [reports, sessionModalItem, selectedSessionTime]);

  // buka modal detail per sesi
  const openBooking = (item: SessionItem) => {
    setSessionModalItem(item);

    const firstTime = item.times[0] ?? null;
    setSelectedSessionTime(firstTime);

    setSessionModalVisible(true);
  };

  const closeSessionModal = () => {
    setSessionModalVisible(false);
    setSessionModalItem(null);
    setSelectedSessionTime(null);
  };

  // ==== Range picker helper ====
  const buildRangeMarks = (start?: string, end?: string) => {
    const marks: Record<string, any> = {};
    if (!start && !end) return marks;

    const s = start ? parseDate(start) : null;
    const e = end ? parseDate(end) : null;

    // hanya start
    if (s && !e) {
      const k = toISOLocal(s);
      marks[k] = {
        startingDay: true,
        endingDay: true,
        color: "#E7CA66",
        textColor: "#000",
      };
      return marks;
    }

    if (!s || !e) return marks;

    // Normalisasi urutan
    const startD = new Date(Math.min(s.getTime(), e.getTime()));
    const endD = new Date(Math.max(s.getTime(), e.getTime()));

    startD.setHours(12, 0, 0, 0);
    endD.setHours(12, 0, 0, 0);

    const cur = new Date(startD);
    while (cur.getTime() <= endD.getTime()) {
      const iso = toISOLocal(cur);
      const isStart = iso === toISOLocal(startD);
      const isEnd = iso === toISOLocal(endD);

      marks[iso] = {
        ...(isStart ? { startingDay: true } : {}),
        ...(isEnd ? { endingDay: true } : {}),
        color: "#E7CA66",
        textColor: "#000",
      };

      cur.setDate(cur.getDate() + 1);
      cur.setHours(12, 0, 0, 0);
    }
    return marks;
  };

  const onPickRangeDay = (day: { dateString: string }) => {
    const picked = day.dateString; // YYYY-MM-DD
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(picked);
      setRangeEnd("");
      return;
    }
    if (rangeStart && !rangeEnd) {
      const s = parseDate(rangeStart)!;
      const p = parseDate(picked)!;
      if (p.getTime() < s.getTime()) {
        setRangeEnd(rangeStart);
        setRangeStart(picked);
      } else {
        setRangeEnd(picked);
      }
    }
  };

  const loadReschedDraft = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(RESCHEDULE_SESSIONS_KEY);
      if (!raw) {
        setReschedDraft(null);
        return;
      }

      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === "object" &&
        parsed.bookingId &&
        Array.isArray(parsed.sessions)
      ) {
        setReschedDraft({
          bookingId: String(parsed.bookingId),
          trainerId: parsed.trainerId ?? null,
          serviceCategoryId: parsed.serviceCategoryId ?? null,
          sessions: parsed.sessions,
        });
      } else {
        setReschedDraft(null);
      }
    } catch (e) {
      setReschedDraft(null);
    }
  }, []);

  useEffect(() => {
    loadReschedDraft();
  }, [loadReschedDraft]);

  useFocusEffect(
    useCallback(() => {
      loadReschedDraft();
    }, [loadReschedDraft])
  );




  // === Card untuk tiap (booking, tanggal) ===
  const Card: React.FC<{ item: SessionItem }> = ({ item }) => {
    const statusStyles = {
      completed: {
        gradient: "from-[#1A1A1A] via-[#262626] to-[#0D0D0D]",
        iconColor: "#22c55e",
        bgColor: "bg-[#22c55e]/15",
        Icon: CheckBadgeIcon,
      },
      ongoing: {
        gradient: "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]",
        iconColor: "#C79B44",
        bgColor: "bg-[#C79B44]/15",
        Icon: ClockIcon,
      },
      upcoming: {
        gradient: "from-[#1A1500] via-[#2D2405] to-[#0D0D0D]",
        iconColor: "#B8860B",
        bgColor: "bg-[#B8860B]/15",
        Icon: CalendarDaysIcon,
      },
      cancelled: {
        gradient: "from-[#2A0F0F] via-[#1B0A0A] to-[#0D0D0D]",
        iconColor: "#f87171",
        bgColor: "bg-[#f87171]/15",
        Icon: XMarkIcon,
      },
    } as const;

    const { gradient, iconColor, bgColor, Icon } =
      statusStyles[item.status_group];

    const timesLabel =
      item.times.length === 1 ? item.times[0] : item.times.join(", ");

    return (
      <TouchableOpacity
        onPress={() => openBooking(item)}
        activeOpacity={0.9}
        className="mb-3 rounded-2xl overflow-hidden border border-[#E7CA66]/15"
      >
        <View
          className={`bg-gradient-to-r ${gradient} px-4 py-3 flex-row justify-between items-center`}
        >
          <View className="flex-1 pr-3">
            <Text
              className="text-[#E7CA66] font-semibold text-[15px]"
              numberOfLines={1}
            >
              {item.category_names?.length
                ? item.category_names.join(" • ")
                : "Personal Coaching"}
            </Text>
            <Text
              className="text-gray-300 text-[12px] mt-1"
              numberOfLines={1}
            >
              {item.coach_name}
            </Text>
            <Text className="text-gray-400 text-[12px] mt-[1px]">
              {item.date} • {timesLabel}
            </Text>
          </View>

          <View
            className={`items-center justify-center w-[45px] h-[45px] rounded-2xl ${bgColor}`}
          >
            <Icon color={iconColor} size={22} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <HeaderActions
        backTo="/customer"
        showChatDot={unreadCount > 0}
        onPressChat={() =>
          router.push("/customer/message/CustomerChatList")
        }
      />

      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1, padding: 16 }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <Text className="text-[#E7CA66] font-extrabold text-2xl mt-2 mb-8 text-center">
            Training History
          </Text>

          {/* Search + Filters */}
          <View className="mb-4">
            <View className="flex-row items-center space-x-2">
              <View className="flex-row items-center bg-[#0F0F0F] rounded-full flex-1 px-3 py-2 border border-[#E7CA66]/10">
                <MagnifyingGlassIcon size={18} color="#E7CA66" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search coach, category, status..."
                  placeholderTextColor="#9a8b58"
                  className="ml-2 text-sm text-gray-200 flex-1"
                />
              </View>
            </View>

            {/* Category chips */}
            <View className="mt-3">
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {categoriesForFilter.map((c) => (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setCategoryFilter(c)}
                    className={`px-3 py-1 rounded-full mr-2 border ${categoryFilter === c
                      ? "bg-[#C79B44]/10 border-[#C79B44]"
                      : "border-[#E7CA66]/12"
                      }`}
                  >
                    <Text
                      className={`text-sm ${categoryFilter === c
                        ? "text-[#C79B44]"
                        : "text-gray-300"
                        }`}
                    >
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Date range */}
            <View className="mt-3">
              <TouchableOpacity
                onPress={() => {
                  setRangeStart(dateFrom || "");
                  setRangeEnd(dateTo || "");
                  setShowRangePicker(true);
                }}
                activeOpacity={0.9}
                className="flex-row items-center justify-between bg-[#0F0F0F] rounded-2xl px-4 py-3 border border-[#E7CA66]/10"
              >
                <View className="flex-row items-center">
                  <CalendarIcon size={18} color="#E7CA66" />
                  <Text className="text-gray-200 text-sm ml-2">
                    {dateFrom && dateTo
                      ? `${dateFrom}  →  ${dateTo}`
                      : dateFrom
                        ? `${dateFrom}  →  …`
                        : "Filter by date range"}
                  </Text>
                </View>
                <Text className="text-[#E7CA66] text-xs">Tap to pick</Text>
              </TouchableOpacity>

              {(dateFrom || dateTo) && (
                <TouchableOpacity
                  onPress={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  className="self-start mt-2 px-3 py-1 rounded-full border border-[#E7CA66]/20 bg-[#141414]"
                >
                  <Text className="text-[#E7CA66] text-xs">
                    Clear date filter
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 36 }}
          >
            <Text className="text-[#E7CA66] text-lg font-semibold mb-2">
              Completed
            </Text>
            <FlatList
              data={byGroup("completed")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#C79B44] text-lg font-semibold mb-2 mt-4">
              Ongoing
            </Text>
            <FlatList
              data={byGroup("ongoing")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#B8860B] text-lg font-semibold mb-2 mt-4">
              Upcoming
            </Text>
            <FlatList
              data={byGroup("upcoming")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#f87171] text-lg font-semibold mb-2 mt-4">
              Cancelled
            </Text>
            <FlatList
              data={byGroup("cancelled")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            {loading && (
              <Text className="text-center text-neutral-400 mt-2 text-xs">
                Loading bookings…
              </Text>
            )}
            {!loading && bookings.length === 0 && (
              <Text className="text-center text-neutral-500 mt-2 text-xs">
                Belum ada riwayat booking.
              </Text>
            )}
          </ScrollView>

          {/* ============ MODAL DETAIL SESI ============ */}
          {/* ============ MODAL DETAIL SESI ============ */}
          <Modal
            visible={sessionModalVisible}
            transparent
            animationType="fade"
            onRequestClose={closeSessionModal}
          >
            <View className="flex-1 bg-black/70 justify-center items-center px-4">
              <View className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-6 max-h-[85%]">
                <ScrollView showsVerticalScrollIndicator={true}>
                  {/* HEADER TITLE + INFO UTAMA */}
                  <View className="flex-row justify-between items-start mb-3">
                    <View className="flex-1 pr-6">
                      <Text className="text-[#E7CA66] text-2xl font-extrabold">
                        {currentSessionStatus === "completed"
                          ? "Training Summary"
                          : currentSessionStatus === "ongoing"
                            ? "Ongoing Training"
                            : currentSessionStatus === "cancelled" ||
                              currentSessionStatus === "cancel_pending"
                              ? "Cancelled Training"
                              : "Upcoming Training"}
                      </Text>

                      {sessionModalItem && (
                        <View className="mt-2">
                          <Text className="text-gray-300 text-sm">
                            <Text className="text-[#C79B44] font-semibold">
                              {sessionModalItem.category_names?.length
                                ? sessionModalItem.category_names.join(" • ")
                                : "Personal Coaching"}
                            </Text>{" "}
                            • {sessionModalItem.coach_name}
                          </Text>

                          <Text className="text-gray-400 text-xs mt-1">
                            Tanggal sesi:{" "}
                            <Text className="text-[#B8860B] font-semibold">
                              {sessionModalItem.date}
                            </Text>
                            {selectedSessionTime ? (
                              <>
                                {"  "}• Jam:{" "}
                                <Text className="text-[#B8860B] font-semibold">
                                  {selectedSessionTime}
                                </Text>
                              </>
                            ) : null}
                          </Text>
                        </View>
                      )}
                    </View>

                    <TouchableOpacity
                      onPress={closeSessionModal}
                      className="p-2 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20"
                    >
                      <XMarkIcon size={20} color="#E7CA66" />
                    </TouchableOpacity>
                  </View>

                  {sessionModalItem && (
                    <>
                      {/* PILIH JAM / SESI (per tanggal) */}
                      {sessionModalItem.times.length > 1 && (
                        <View className="mt-1 mb-3">
                          <Text className="text-[#E7CA66] text-[13px] font-semibold mb-2">
                            Pilih sesi (jam)
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                          >
                            {sessionModalItem.times.map((t) => {
                              const isActive = selectedSessionTime === t;
                              return (
                                <TouchableOpacity
                                  key={t}
                                  onPress={() => setSelectedSessionTime(t)}
                                  className={`px-3 py-1.5 rounded-full mr-2 border ${isActive
                                    ? "bg-[#E7CA66] border-[#E7CA66]"
                                    : "bg-[#181818] border-[#E7CA66]/30"
                                    }`}
                                >
                                  <Text
                                    className={`text-xs ${isActive ? "text-black" : "text-gray-200"
                                      }`}
                                  >
                                    {t}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </ScrollView>
                        </View>
                      )}

                      {/* STATUS SESI TERPILIH */}
                      {selectedSessionTime && (
                        <View className="mt-1 mb-3">
                          <Text className="text-gray-300 text-xs mb-1">
                            Status sesi:
                          </Text>
                          <View className="flex-row items-center">
                            <View
                              className={`px-3 py-1 rounded-full ${currentSessionStatus === "completed"
                                ? "bg-[#22c55e]/15 border border-[#22c55e]/40"
                                : currentSessionStatus === "cancelled" ||
                                  currentSessionStatus === "cancel_pending"
                                  ? "bg-[#f87171]/15 border border-[#f87171]/40"
                                  : "bg-[#E7CA66]/15 border border-[#E7CA66]/40"
                                }`}
                            >
                              <Text
                                className={`text-[11px] font-semibold ${currentSessionStatus === "completed"
                                  ? "text-[#22c55e]"
                                  : currentSessionStatus === "cancelled" ||
                                    currentSessionStatus === "cancel_pending"
                                    ? "text-[#fca5a5]"
                                    : "text-[#E7CA66]"
                                  }`}
                              >
                                {(currentSessionStatus ?? "upcoming").toUpperCase()}
                              </Text>
                            </View>
                          </View>
                        </View>
                      )}

                      {/* === JADWAL SEMUA SESI DI TANGGAL INI === */}
                      <View className="border-t border-neutral-800 pt-4 mb-2">
                        <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                          Jadwal Sesi
                        </Text>
                        {sessionModalItem.sessions?.length ? (
                          sessionModalItem.sessions.map((s, i) => (
                            <Text
                              key={`${s.date}-${s.time}-${i}`}
                              className="text-gray-300 text-sm mb-1"
                            >
                              • {s.date} — {s.time.slice(0, 5)}
                            </Text>
                          ))
                        ) : (
                          <Text className="text-neutral-500 text-sm">
                            Belum ada sesi.
                          </Text>
                        )}
                      </View>

                      {/* === DETAIL LAPORAN SESI (JIKA COMPLETED) === */}
                      <View className="mt-3">
                        {reportsLoading ? (
                          <Text className="text-gray-400 text-xs">
                            Memuat laporan sesi…
                          </Text>
                        ) : currentSessionStatus !== "completed" ? (
                          <Text className="text-gray-400 text-xs">
                            Sesi ini belum completed, laporan belum tersedia.
                          </Text>
                        ) : !currentSessionReport ? (
                          <Text className="text-gray-400 text-xs">
                            Laporan sesi belum tersedia untuk jam ini.
                          </Text>
                        ) : (
                          <>
                            <Text className="text-[#E7CA66] font-semibold text-lg mb-2 mt-2">
                              Laporan Sesi
                            </Text>

                            <View className="mb-2">
                              <Text className="text-gray-300 text-xs">
                                Durasi:{" "}
                                <Text className="text-white">
                                  {currentSessionReport.duration_minutes ?? "-"} menit
                                </Text>
                              </Text>
                              <Text className="text-gray-300 text-xs mt-1">
                                Kalori terbakar:{" "}
                                <Text className="text-white">
                                  {currentSessionReport.calories_burned ?? "-"} kkal
                                </Text>
                              </Text>
                            </View>

                            {currentSessionReport.trainings?.length ? (
                              <View className="mb-2">
                                <Text className="text-gray-300 text-xs mb-1">
                                  Latihan yang dilakukan:
                                </Text>
                                {currentSessionReport.trainings.map((t, idx) => (
                                  <Text key={idx} className="text-white text-xs">
                                    • {t}
                                  </Text>
                                ))}
                              </View>
                            ) : null}

                            {currentSessionReport.needs?.length ? (
                              <View className="mb-2">
                                <Text className="text-gray-300 text-xs mb-1">
                                  Kebutuhan / catatan:
                                </Text>
                                {currentSessionReport.needs.map((n, idx) => (
                                  <Text key={idx} className="text-white text-xs">
                                    • {n}
                                  </Text>
                                ))}
                              </View>
                            ) : null}

                            {currentSessionReport.feedback && (
                              <View className="mb-2">
                                <Text className="text-gray-300 text-xs mb-1">
                                  Feedback dari trainer:
                                </Text>
                                <Text className="text-white text-xs">
                                  {currentSessionReport.feedback}
                                </Text>
                              </View>
                            )}

                            {/* FOTO BUKTI SESI – grid responsif */}
                            {currentSessionReport.photo_path?.length ? (
                              <View className="mt-3">
                                <Text className="text-gray-300 text-xs mb-2">
                                  Foto bukti sesi:
                                </Text>
                                <View className="flex-row flex-wrap gap-2">
                                  {currentSessionReport.photo_path.map(
                                    (url, idx) => (
                                      <View
                                        key={idx}
                                        className="bg-[#222222] rounded-xl overflow-hidden w-1/3"
                                        style={{ aspectRatio: 3 / 4 }}
                                      >
                                        <Image
                                          source={{
                                            uri: getPublicUrl(
                                              url,
                                              "training-session-photos"
                                            ),
                                          }}
                                          className="w-full h-full"
                                          resizeMode="cover"
                                        />
                                      </View>
                                    )
                                  )}
                                </View>
                              </View>
                            ) : null}
                          </>
                        )}
                      </View>

                      {/* CATATAN BOOKING (LEVEL BOOKING) */}
                      {sessionModalItem.notes?.trim() ? (
                        <View className="mt-4 border-t border-neutral-800 pt-4">
                          <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                            Catatan
                          </Text>
                          <Text className="text-gray-300 text-sm leading-6">
                            {sessionModalItem.notes}
                          </Text>
                        </View>
                      ) : null}

                      {/* === BUTTON FEEDBACK (HANYA UNTUK SESI COMPLETED) === */}
                      {currentSessionStatus === "completed" && sessionModalItem && (
                        <TouchableOpacity
                          className="w-full mt-6 rounded-full overflow-hidden"
                          onPress={() => {
                            // tutup modal dulu biar transisi halus
                            closeSessionModal();

                            // kirim konteks ke halaman feedback
                            router.push({
                              pathname: "/customer/feedback",
                              params: {
                                bookingId: sessionModalItem.bookingId,
                                trainerId: sessionModalItem.booking.coach_id, // ikut pola reschedule
                                category: sessionModalItem.category_names?.length
                                  ? sessionModalItem.category_names.join(" • ")
                                  : "Personal Coaching",
                                coachName: sessionModalItem.coach_name,
                                date: sessionModalItem.date,
                                time:
                                  selectedSessionTime ??
                                  sessionModalItem.times[0] ??
                                  "",
                              },
                            });
                          }}
                        >
                          <LinearGradient
                            colors={["#E7CA66", "#C79B44", "#B8860B"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={{
                              borderRadius: 9999,
                              paddingVertical: 16,
                              alignItems: "center",
                              justifyContent: "center",
                              shadowColor: "#000",
                              shadowOffset: { width: 1, height: 2 },
                              shadowOpacity: 0.25,
                              shadowRadius: 3.5,
                              elevation: 5,
                            }}
                          >
                            <Text className="text-black font-semibold">Feedback</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      )}


                      {/* ==== DRAFT RESCHEDULE (STYLE LAMA, PASTEL) ==== */}
                      {reschedDraft &&
                        sessionModalItem &&
                        reschedDraft.bookingId === sessionModalItem.bookingId && (
                          <View className="mt-5 bg-[#161616] rounded-2xl border border-[#E7CA66]/20 p-3">
                            <Text className="text-[#E7CA66] font-semibold mb-2">
                              Confirm Reschedule
                            </Text>
                            <Text className="text-gray-300 text-xs mb-2">
                              {reschedDraft.sessions.length} sesi dipilih:
                            </Text>
                            {reschedDraft.sessions.slice(0, 3).map((s, i) => (
                              <Text
                                key={`${s.date}-${s.time}-${i}`}
                                className="text-neutral-400 text-xs"
                              >
                                • {s.date} — {s.time}
                              </Text>
                            ))}
                            {reschedDraft.sessions.length > 3 && (
                              <Text className="text-neutral-500 text-[10px] mt-1">
                                +
                                {reschedDraft.sessions.length - 3} lainnya
                              </Text>
                            )}

                            <View className="flex-row gap-2 mt-3">
                              <TouchableOpacity
                                onPress={async () => {
                                  await AsyncStorage.removeItem(
                                    RESCHEDULE_SESSIONS_KEY
                                  );
                                  setReschedDraft(null);
                                }}
                                className="flex-1 py-3 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                              >
                                <Text className="text-[#E7CA66] text-center font-semibold">
                                  Batalkan Draft
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={handleConfirmReschedule}
                                disabled={confirmingReschedule}
                                className="flex-1 rounded-full overflow-hidden"
                              >
                                <LinearGradient
                                  colors={
                                    confirmingReschedule
                                      ? ["#A3A3A3", "#737373"]
                                      : ["#E7CA66", "#C79B44", "#B8860B"]
                                  }
                                  start={{ x: 0, y: 0 }}
                                  end={{ x: 1, y: 1 }}
                                  style={{
                                    borderRadius: 9999,
                                    paddingVertical: 14,
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  <Text
                                    className={`font-semibold ${confirmingReschedule
                                      ? "text-[#222]"
                                      : "text-black"
                                      }`}
                                  >
                                    {confirmingReschedule
                                      ? "Memproses..."
                                      : "Confirm Reschedule"}
                                  </Text>
                                </LinearGradient>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}

                      {/* === MANAGE BOOKING (UPCOMING) === */}
                      {currentSessionStatus === "upcoming" && (
                        <View className="mt-5 border-t border-neutral-800 pt-4">
                          <Text className="text-[#E7CA66] font-semibold text-lg mb-2">
                            Manage Booking
                          </Text>
                          <Text className="text-gray-300 text-sm mb-4">
                            Kamu bisa reschedule atau membatalkan sesi latihan ini.
                          </Text>

                          <View className="flex-row justify-between gap-3">
                            {/* Cancel sesi ini */}
                            <TouchableOpacity
                              activeOpacity={0.9}
                              disabled={cancellingSession}
                              onPress={handleCancelCurrentSession}
                              className="flex-1 py-4 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                            >
                              <Text className="text-[#E7CA66] font-semibold text-center">
                                {cancellingSession
                                  ? "Memproses..."
                                  : "Batalkan Sesi Ini"}
                              </Text>
                            </TouchableOpacity>

                            {/* Reschedule sesi ini */}
                            <TouchableOpacity
                              activeOpacity={0.9}
                              onPress={() => {
                                if (!sessionModalItem) return;
                                closeSessionModal();
                                router.push({
                                  pathname:
                                    "/customer/booking/calendarsessions",
                                  params: {
                                    mode: "reschedule",
                                    bookingId: sessionModalItem.bookingId,
                                    trainerId: sessionModalItem.booking.coach_id,
                                    serviceCategoryId:
                                      sessionModalItem.booking.category_id,
                                    originalCount: "1",
                                  },
                                });
                              }}
                              className="flex-1 rounded-full overflow-hidden"
                            >
                              <LinearGradient
                                colors={["#E7CA66", "#C79B44", "#B8860B"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={{
                                  borderRadius: 9999,
                                  paddingVertical: 14,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  shadowColor: "#000",
                                  shadowOffset: { width: 0, height: 2 },
                                  shadowOpacity: 0.25,
                                  shadowRadius: 3.5,
                                  elevation: 5,
                                }}
                              >
                                <Text className="text-black font-semibold">
                                  Reschedule
                                </Text>
                              </LinearGradient>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </>
                  )}

                  {/* CLOSE TEXT BAWAH */}
                  <TouchableOpacity onPress={closeSessionModal} className="mt-6 py-2">
                    <Text className="text-gray-400 text-center text-sm">
                      Close
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            </View>
          </Modal>


          {/* ============ RANGE PICKER MODAL ============ */}
          <Modal
            visible={showRangePicker}
            transparent
            animationType="slide"
            onRequestClose={() => setShowRangePicker(false)}
          >
            <View className="flex-1 bg-black/70 justify-center items-center px-4">
              <View className="bg-[#111111] rounded-2xl w-full max-w-md p-4 border border-[#E7CA66]/30">
                <View className="flex-row justify-between items-center mb-3">
                  <Text className="text-[#E7CA66] font-semibold">
                    Pilih Rentang Tanggal
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowRangePicker(false)}
                  >
                    <XMarkIcon color="#E7CA66" size={22} />
                  </TouchableOpacity>
                </View>

                <Calendar
                  markingType="period"
                  markedDates={buildRangeMarks(rangeStart, rangeEnd)}
                  onDayPress={onPickRangeDay}
                  theme={{
                    backgroundColor: "#111111",
                    calendarBackground: "#111111",
                    dayTextColor: "#E7CA66",
                    monthTextColor: "#E7CA66",
                    arrowColor: "#E7CA66",
                    textDisabledColor: "#555555",
                    todayTextColor: "#facc15",
                  }}
                />

                <View className="flex-row mt-3 space-x-2">
                  <TouchableOpacity
                    onPress={() => {
                      setRangeStart("");
                      setRangeEnd("");
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#181818] border border-[#E7CA66]/30"
                  >
                    <Text className="text-center text-[#E7CA66] text-sm">
                      Reset
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      if (!rangeStart) {
                        setShowRangePicker(false);
                        return;
                      }
                      const finalFrom = rangeStart;
                      const finalTo = rangeEnd || rangeStart;
                      setDateFrom(finalFrom);
                      setDateTo(finalTo);
                      setShowRangePicker(false);
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#E7CA66]"
                  >
                    <Text className="text-center text-black text-sm font-semibold">
                      Terapkan
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default CustomerHistory;
