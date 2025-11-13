import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  TextInput,
  FlatList,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import {
  CheckBadgeIcon,
  ClockIcon,
  CalendarDaysIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  CalendarIcon,
} from "react-native-heroicons/solid";
import { SafeAreaView } from "react-native-safe-area-context";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { router } from "expo-router";

type Status = "completed" | "ongoing" | "upcoming";

type Training = {
  id: number;
  coach: string;
  category: string;
  sessions: string;
  price: string;
  status: Status;
  date: string;
  feedback?: string;
  suggestion?: string;
  exercisesDone?: string[];
  nutrition?: string[];
};

const STORAGE_KEYS = {
  SEARCH: "@training_history_search",
  FILTER: "@training_history_filter",
  VIEWED: "@training_history_viewed",
};

const initialTrainings: Training[] = [
  {
    id: 1,
    coach: "Coach Riko",
    category: "Strength & Conditioning",
    sessions: "10 Sessions",
    price: "$250",
    status: "completed",
    date: "2025-10-12",
    feedback: "Great improvements in squat depth and breathing technique.",
    suggestion: "Keep protein intake and progressive overload.",
    exercisesDone: [
      "Back squat — 5x5",
      "Romanian deadlift — 3x8",
      "Hip thrust — 4x10",
      "Tempo deadlift practice",
    ],
    nutrition: ["Protein: 1.6g/kg", "Increase veggie intake", "Hydrate 2L/day"],
  },
  {
    id: 2,
    coach: "Coach Dita",
    category: "Yoga & Flexibility",
    sessions: "6 Sessions",
    price: "$180",
    status: "ongoing",
    date: "2025-11-01",
    feedback: "Working through hip openers and breathing.",
    suggestion: "Daily 10-minute mobility routine.",
    exercisesDone: ["Cat-Cow flow", "Pigeon pose variations"],
    nutrition: ["Light meals before practice", "Avoid heavy meals 2h prior"],
  },
  {
    id: 3,
    coach: "Coach Arman",
    category: "Weight Loss Program",
    sessions: "8 Sessions",
    price: "$210",
    status: "upcoming",
    date: "2025-12-03",
  },
  {
    id: 4,
    coach: "Coach Sari",
    category: "Cardio Endurance",
    sessions: "12 Sessions",
    price: "$300",
    status: "completed",
    date: "2025-09-02",
    feedback: "Endurance and pacing much improved.",
    suggestion: "Add one long slow run per week.",
    exercisesDone: ["Interval runs 6x400m", "Tempo 5K"],
    nutrition: ["Increase carbs on long run days", "Electrolytes after runs"],
  },
];

const categoriesForFilter = [
  "All",
  ...Array.from(new Set(initialTrainings.map((t) => t.category))),
];

const statusFilters: (Status | "All")[] = ["All", "completed", "ongoing", "upcoming"];

const CustomerHistory: React.FC = () => {
  const [trainings, setTrainings] = useState<Training[]>(initialTrainings);
  const [selected, setSelected] = useState<Training | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [miniInfoVisible, setMiniInfoVisible] = useState(false);

  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [viewedIds, setViewedIds] = useState<number[]>([]);
  const [reschedInput, setReschedInput] = useState<string>("");

  useEffect(() => {
    (async () => {
      try {
        const s = await AsyncStorage.getItem(STORAGE_KEYS.SEARCH);
        const f = await AsyncStorage.getItem(STORAGE_KEYS.FILTER);
        const v = await AsyncStorage.getItem(STORAGE_KEYS.VIEWED);
        if (s) setSearch(s);
        if (f) {
          const parsed = JSON.parse(f);
          setCategoryFilter(parsed.category ?? "All");
          setStatusFilter(parsed.status ?? "All");
          setDateFrom(parsed.from ?? "");
          setDateTo(parsed.to ?? "");
        }
        if (v) setViewedIds(JSON.parse(v));
      } catch {
        // ignore
      }
    })();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.SEARCH, search).catch(() => { });
  }, [search]);

  useEffect(() => {
    const f = {
      category: categoryFilter,
      status: statusFilter,
      from: dateFrom,
      to: dateTo,
    };
    AsyncStorage.setItem(STORAGE_KEYS.FILTER, JSON.stringify(f)).catch(() => { });
  }, [categoryFilter, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.VIEWED, JSON.stringify(viewedIds)).catch(
      () => { }
    );
  }, [viewedIds]);

  const parseDate = (s: string) => {
    if (!s) return null;
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };

<<<<<<< HEAD
  const startReschedule = (b: EnrichedBooking) => {
    // simpan yang dipilih (untuk confirm nanti)
    setSelected(b);

    // kosongkan draft lama biar bersih
    AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY).catch(() => { });

    // TUTUP modal dulu, lalu navigasi setelah 1 frame
    setModalVisible(false);

    // ambil kategori pertama untuk filter slot (opsional)
    const primaryCategory =
      b.category_names && b.category_names.length > 0 ? b.category_names[0] : undefined;
    
    const originalCount = b.sessions?.length ?? 1;

    // aman: tunggu frame berikutnya supaya Modal benar-benar hilang
    requestAnimationFrame(() => {
      router.push({
        pathname: "/customer/booking/calendarsessions",
        params: {
          mode: "reschedule",
          trainerId: b.coach_id,       
          category: primaryCategory,
          bookingId: b.id, 
          originalCount: String(originalCount),
        },
      });
    });

    // Alternatif lain (sama efeknya), jika lebih suka:
    // InteractionManager.runAfterInteractions(() => { ...router.push(...) });
    // atau setTimeout(() => { router.push(...); }, 0);
  };

  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;

      (async () => {
        try {
          const raw = await AsyncStorage.getItem(RESCHEDULE_SESSIONS_KEY);
          if (!isActive) return;

          if (raw) {
            const parsed = JSON.parse(raw) as { date: string; time: string }[];
            setReschedDraft(parsed);
            setConfirmingReschedule(true);
          } else {
            setReschedDraft(null);
            setConfirmingReschedule(false);
          }
        } catch { }
      })();

      return () => { isActive = false; };
    }, [])
  );

  // 3.3 Konfirmasi Reschedule: update row bookings
  const confirmReschedule = async () => {
    if (!selected?.id) return;
    if (!reschedDraft?.length) {
      Alert.alert("Jadwal kosong", "Silakan pilih minimal 1 sesi terlebih dahulu.");
      return;
    }
    const originalCount = selected.sessions?.length ?? 1;
    if (reschedDraft.length !== originalCount) {
      Alert.alert(
        "Jumlah sesi tidak sesuai",
        `Reschedule harus berjumlah ${originalCount} sesi (saat ini ${reschedDraft.length}).`
      );
      return;
    }
    try {
      // opsional: tambahkan catatan otomatis
      const notesAppend = (selected?.notes ? selected.notes + "\n" : "") + `Rescheduled ${new Date().toLocaleString()}`;

      const { error } = await supabase
        .from("bookings")
        .update({
          sessions: reschedDraft,
          notes: notesAppend,
          updated_at: new Date().toISOString()
          // status TIDAK diubah:
          // - kalau booking sudah "paid" tetap paid (reschedule murni ganti jadwal)
          // - kalau "pending_payment", reschedule tetap boleh tapi tidak menyentuh payment
        })
        .eq("id", selected.id);

      if (error) {
        console.error("confirmReschedule error", error);
        Alert.alert("Error", "Gagal menyimpan reschedule.");
        return;
      }

      // beres
      await AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY);
      setReschedDraft(null);
      setConfirmingReschedule(false);
      setModalVisible(false);
      setMiniInfoVisible(false);
      Alert.alert("Berhasil", "Jadwal berhasil diubah.");
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Terjadi kesalahan saat reschedule.");
    }
  };

  // 3.4 Cancel booking (status upcoming saja)
  const cancelUpcoming = async (b: EnrichedBooking) => {
    // proteksi kecil
    if (b.status_group !== "upcoming") {
      Alert.alert("Tidak bisa dibatalkan", "Hanya booking yang belum berjalan yang dapat dibatalkan.");
      return;
    }
    try {
      const { error } = await supabase
        .from("bookings")
        .update({
          status: "cancelled",
          updated_at: new Date().toISOString(),
          notes: (b.notes ? b.notes + "\n" : "") + `Cancelled by customer at ${new Date().toLocaleString()}`
        })
        .eq("id", b.id);

      if (error) {
        console.error("cancelUpcoming error", error);
        Alert.alert("Error", "Gagal membatalkan booking.");
        return;
      }
      setModalVisible(false);
      Alert.alert("Dibatalkan", "Booking berhasil dibatalkan.");
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Terjadi kesalahan saat membatalkan booking.");
    }
  };

  // === filtering ===
=======
>>>>>>> 1ccf181abd9e5428086c4afbd0e7bf35f7192865
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);
    return trainings.filter((t) => {
      if (categoryFilter !== "All" && t.category !== categoryFilter) return false;
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.category} ${t.coach} ${t.sessions} ${t.price} ${t.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (from || to) {
        const td = parseDate(t.date);
        if (!td) return false;
        if (from && td < from) return false;
        if (to && td > to) return false;
      }
      return true;
    });
  }, [trainings, search, categoryFilter, statusFilter, dateFrom, dateTo]);

  const byStatus = (s: Status) => filtered.filter((t) => t.status === s);

  const openTraining = (t: Training) => {
    if (t.status === "ongoing") {
      setSelected(t);
      setMiniInfoVisible(true);
      setViewedIds((p) => (p.includes(t.id) ? p : [t.id, ...p]));
      return;
    }
    setSelected(t);
    setModalVisible(true);
    setViewedIds((p) => (p.includes(t.id) ? p : [t.id, ...p]));
  };

  const cancelBooking = (id: number) => {
    setTrainings((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: "completed" } : t))
    );
    Alert.alert("Booking canceled", "Your booking has been canceled (local).");
    setModalVisible(false);
  };

  const rescheduleBooking = (id: number, newDate: string) => {
    const nd = parseDate(newDate);
    if (!nd) {
      Alert.alert("Invalid date", "Enter date in YYYY-MM-DD format.");
      return;
    }
    setTrainings((prev) =>
      prev.map((t) => (t.id === id ? { ...t, date: newDate } : t))
    );
    Alert.alert("Rescheduled", `Booking moved to ${newDate} (local).`);
    setModalVisible(false);
  };

  const Card: React.FC<{ item: Training }> = ({ item }) => {
    const isViewed = viewedIds.includes(item.id);

    const statusStyles = {
      completed: {
        gradient: "from-[#1A1A1A] via-[#262626] to-[#0D0D0D]",
        iconColor: "#E7CA66",
        bgColor: "bg-[#E7CA66]/15",
      },
      ongoing: {
        gradient: "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]",
        iconColor: "#C79B44",
        bgColor: "bg-[#C79B44]/15",
      },
      upcoming: {
        gradient: "from-[#1A1500] via-[#2D2405] to-[#0D0D0D]",
        iconColor: "#B8860B",
        bgColor: "bg-[#B8860B]/15",
      },
    };

    const { gradient, iconColor, bgColor } = statusStyles[item.status];
    const borderColor = isViewed ? "border-[#C79B44]" : "border-[#E7CA66]/15";
    const StatusIcon =
      item.status === "completed"
        ? CheckBadgeIcon
        : item.status === "ongoing"
          ? ClockIcon
          : CalendarDaysIcon;

    return (
      <TouchableOpacity
        onPress={() => openTraining(item)}
        activeOpacity={0.9}
        className={`mb-3 rounded-2xl overflow-hidden border ${borderColor}`}
      >
        <View
          className={`bg-gradient-to-r ${gradient} px-4 py-3 flex-row justify-between items-center`}
        >
          <View className="flex-1 pr-3">
            <Text className="text-[#E7CA66] font-semibold text-[15px]">
              {item.category}
            </Text>
            <Text className="text-gray-300 text-[12px] mt-1">
              {item.coach} • {item.sessions} sesi
            </Text>
            <Text className="text-gray-400 text-[12px] mt-[1px]">{item.date}</Text>
          </View>
          <View
            className={`items-center justify-center w-[45px] h-[45px] rounded-2xl ${bgColor}`}
          >
            <StatusIcon color={iconColor} size={22} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <HeaderActions
        backTo="/customer"
        showChatDot={true}
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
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

          {/* 🔍 Search and Filters */}
          <View className="mb-4">
            <View className="flex-row items-center bg-[#0F0F0F] rounded-full px-3 py-2 border border-[#E7CA66]/10 mb-2">
              <MagnifyingGlassIcon size={18} color="#E7CA66" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search coach, category, session, price..."
                placeholderTextColor="#9a8b58"
                className="ml-2 text-sm text-gray-200 flex-1"
              />
            </View>

            {/* Filter Row */}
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

            {/* 🏷 Status Filter */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3"
            >
              {statusFilters.map((s) => (
                <TouchableOpacity
                  key={s}
                  onPress={() => setStatusFilter(s)}
                  className={`px-3 py-1 rounded-full mr-2 border ${statusFilter === s
                      ? "bg-[#E7CA66]/10 border-[#E7CA66]"
                      : "border-[#E7CA66]/12"
                    }`}
                >
                  <Text
                    className={`text-sm ${statusFilter === s ? "text-[#E7CA66]" : "text-gray-300"
                      }`}
                  >
                    {s === "All"
                      ? "All Status"
                      : s.charAt(0).toUpperCase() + s.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Date Filter */}
            <View className="mt-3 flex-row space-x-2">
              <View className="flex-row items-center bg-[#0F0F0F] rounded-full px-3 py-2 border border-[#E7CA66]/10 flex-1">
                <CalendarIcon size={16} color="#E7CA66" />
                <TextInput
                  placeholder="From (YYYY-MM-DD)"
                  placeholderTextColor="#9a8b58"
                  value={dateFrom}
                  onChangeText={setDateFrom}
                  className="ml-2 text-sm text-gray-200 flex-1"
                />
              </View>

              <View className="flex-row items-center bg-[#0F0F0F] rounded-full px-3 py-2 border border-[#E7CA66]/10 flex-1">
                <CalendarIcon size={16} color="#E7CA66" />
                <TextInput
                  placeholder="To (YYYY-MM-DD)"
                  placeholderTextColor="#9a8b58"
                  value={dateTo}
                  onChangeText={setDateTo}
                  className="ml-2 text-sm text-gray-200 flex-1"
                />
              </View>
            </View>
          </View>

          {/* 🧾 Training List */}
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
            {["completed", "ongoing", "upcoming"].map((status) => (
              <View key={status}>
                <Text
                  className={`text-lg font-semibold mb-2 ${status === "completed"
                      ? "text-[#E7CA66]"
                      : status === "ongoing"
                        ? "text-[#C79B44]"
                        : "text-[#B8860B]"
                    }`}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </Text>
                <FlatList
                  data={byStatus(status as Status)}
                  keyExtractor={(it) => it.id.toString()}
                  renderItem={({ item }) => <Card item={item} />}
                  scrollEnabled={false}
                />
              </View>
            ))}
          </ScrollView>
          <Modal visible={modalVisible} transparent animationType="fade">
            <View className="flex-1 bg-black/70 justify-center items-center px-4">
              <View
                className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-6"
                style={{
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.5,
                  shadowRadius: 8,
                  elevation: 12,
                }}
              >
                {/* HEADER */}
                <View className="flex-row justify-between items-start mb-3">
                  <View className="flex-1 pr-6">
                    <Text className="text-[#E7CA66] text-2xl font-extrabold">
                      {selected?.status === "completed"
                        ? "Training Summary"
                        : selected?.status === "ongoing"
                          ? "Ongoing Training"
                          : "Upcoming Training"}
                    </Text>

                    <View className="mt-2">
                      <Text className="text-gray-300 text-sm">
                        <Text className="text-[#C79B44] font-semibold">
                          {selected?.category}
                        </Text>{" "}
                        • {selected?.coach}
                      </Text>
                      <Text className="text-gray-400 text-xs mt-1">
                        Date:{" "}
                        <Text className="text-[#B8860B] font-semibold">
                          {selected?.date}
                        </Text>
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    onPress={() => setModalVisible(false)}
                    className="p-2 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20"
                  >
                    <XMarkIcon size={20} color="#E7CA66" />
                  </TouchableOpacity>
                </View>

                {/* STATUS BADGE */}
                <View className="flex-row items-center justify-center mb-4">
                  {selected?.status === "completed" && (
                    <View className="flex-row items-center bg-[#E7CA66]/15 px-4 py-2 rounded-full border border-[#E7CA66]/30">
                      <CheckBadgeIcon color="#E7CA66" size={20} />
                      <Text className="text-[#E7CA66] ml-2 font-semibold">
                        Completed
                      </Text>
                    </View>
                  )}
                  {selected?.status === "ongoing" && (
                    <View className="flex-row items-center bg-[#C79B44]/15 px-4 py-2 rounded-full border border-[#C79B44]/30">
                      <ClockIcon color="#C79B44" size={20} />
                      <Text className="text-[#C79B44] ml-2 font-semibold">
                        Ongoing
                      </Text>
                    </View>
                  )}
                  {selected?.status === "upcoming" && (
                    <View className="flex-row items-center bg-[#B8860B]/15 px-4 py-2 rounded-full border border-[#B8860B]/30">
                      <CalendarDaysIcon color="#B8860B" size={20} />
                      <Text className="text-[#B8860B] ml-2 font-semibold">
                        Upcoming
                      </Text>
                    </View>
                  )}
                </View>

                {/* DETAIL INFO */}
                <View className="border-t border-neutral-800 pt-4 mb-2">
                  <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                    Training Details
                  </Text>
                  <View className="space-y-2">
                    <Text className="text-gray-300 text-sm">
                      <Text className="text-[#C79B44] font-semibold">
                        Sessions:
                      </Text>{" "}
                      {selected?.sessions}
                    </Text>
                    <Text className="text-gray-300 text-sm">
                      <Text className="text-[#C79B44] font-semibold">
                        Price:
                      </Text>{" "}
                      {selected?.price}
                    </Text>
                  </View>
                </View>

                {/* COMPLETED DETAILS */}
                {selected?.status === "completed" && (
                  <>
                    <View className="mt-3">
                      <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                        Coach Feedback
                      </Text>
                      <Text className="text-gray-300 text-sm leading-6">
                        {selected.feedback}
                      </Text>
                    </View>

                    <View className="mt-4">
                      <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                        Exercises Performed
                      </Text>
                      {selected.exercisesDone?.map((ex, i) => (
                        <View key={i} className="flex-row items-center mb-2">
                          <View className="w-2 h-2 rounded-full bg-[#C79B44] mr-3" />
                          <Text className="text-gray-300 text-sm flex-1">
                            {ex}
                          </Text>
                        </View>
                      ))}
                    </View>

                    <View className="mt-4">
                      <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                        Nutrition & Intake
                      </Text>
                      {selected.nutrition?.map((n, i) => (
                        <View key={i} className="flex-row items-center mb-2">
                          <View className="w-2 h-2 rounded-full bg-[#B8860B] mr-3" />
                          <Text className="text-gray-300 text-sm flex-1">
                            {n}
                          </Text>
                        </View>
                      ))}
                    </View>

                    <TouchableOpacity
                      className="w-full mt-6 rounded-full overflow-hidden"
                      onPress={() => {
                        setModalVisible(false); // Tutup modal sebelum pindah
                        router.push("/customer/feedback/");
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

                  </>
                )}

                {/* UPCOMING MANAGEMENT */}
                {selected?.status === "upcoming" && (
                  <>
                    <View className="mt-5 border-t border-neutral-800 pt-4">
                      <Text className="text-[#E7CA66] font-semibold text-lg mb-2">
                        Manage Booking
                      </Text>
                      <Text className="text-gray-300 text-sm mb-4">
                        You can reschedule or cancel this upcoming training.
                      </Text>


                      <View className="flex-row justify-between gap-3">
                        <TouchableOpacity
                          onPress={() => {
                            if (!selected) return;
                            cancelBooking(selected.id);
                          }}
                          className="flex-1 py-4 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                        >
                          <Text className="text-[#E7CA66] font-semibold text-center">
                            Cancel Booking
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => {
                            if (!selected) return;
                            rescheduleBooking(selected.id, reschedInput);
                          }}
                          className="flex-1 rounded-full overflow-hidden"
                        >
                          <LinearGradient
                            colors={["#E7CA66", "#C79B44", "#B8860B"] as const}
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
                  </>
                )}

                {/* CLOSE BUTTON */}
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  className="mt-6 py-2"
                >
                  <Text className="text-gray-400 text-center text-sm">
                    Close
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* mini info modal for ongoing */}
          <Modal visible={miniInfoVisible} transparent animationType="fade">
            <View className="flex-1 bg-black/60 justify-center items-center px-6">
              <View className="bg-[#0F0F0F] w-full max-w-md rounded-2xl p-5 border border-[#C79B44]/10">
                <View className="flex-row justify-between items-start">
                  <Text className="text-[#C79B44] text-lg font-semibold">
                    Training In Progress
                  </Text>
                  <TouchableOpacity
                    onPress={() => setMiniInfoVisible(false)}
                    className="p-1"
                  >
                    <XMarkIcon size={20} color="#E7CA66" />
                  </TouchableOpacity>
                </View>

                <Text className="text-gray-300 mt-3">
                  {selected?.coach} is still running this training. You can
                  check progress in the session page or wait until it completes.
                </Text>

                <View className="mt-4">
                  <TouchableOpacity
                    onPress={() => setMiniInfoVisible(false)}
                    className="py-3 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20"
                  >
                    <Text className="text-[#E7CA66] text-center font-semibold">
                      OK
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
