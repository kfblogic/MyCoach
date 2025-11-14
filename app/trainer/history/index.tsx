// app/trainer/history/index.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  FlatList,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CheckBadgeIcon,
  ClockIcon,
  CalendarDaysIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
} from "react-native-heroicons/solid";
import { SafeAreaView } from "react-native-safe-area-context";
import HeaderActions from "@components/ui/BackChatHeader";

// >>> import hook realtime dari trainer
import {
  useTrainerBookingsRealtime,
  type HistoryGroup,
} from "@hooks/useTrainerBookingsRealtime";

type Status = "completed" | "ongoing" | "upcoming" | "cancelled";

type Training = {
  id: string;
  customer: string;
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
  SEARCH: "@trainer_history_search",
  FILTER: "@trainer_history_filter",
  VIEWED: "@trainer_history_viewed",
};

const formatCurrency = (amount: number) =>
  `Rp ${Number(amount || 0).toLocaleString("id-ID")}`;

const mapHistoryGroupToStatus = (g: HistoryGroup): Status => g as Status;

const TrainerHistory: React.FC = () => {
  // >>> pakai hook realtime
  const { bookings, loading } = useTrainerBookingsRealtime();

  const [selected, setSelected] = useState<Training | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<Status | "All">("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    (async () => {
      const savedSearch = await AsyncStorage.getItem(STORAGE_KEYS.SEARCH);
      const savedFilter = await AsyncStorage.getItem(STORAGE_KEYS.FILTER);
      if (savedSearch) setSearch(savedSearch);
      if (savedFilter) {
        const parsed = JSON.parse(savedFilter);
        setCategoryFilter(parsed.category ?? "All");
        setStatusFilter(parsed.status ?? "All");
        setDateFrom(parsed.from ?? "");
        setDateTo(parsed.to ?? "");
      }
    })();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.SEARCH, search);
    const filters = {
      category: categoryFilter,
      status: statusFilter,
      from: dateFrom,
      to: dateTo,
    };
    AsyncStorage.setItem(STORAGE_KEYS.FILTER, JSON.stringify(filters));
  }, [search, categoryFilter, statusFilter, dateFrom, dateTo]);

  const parseDate = (s: string) => {
    const parts = s.split("-");
    if (parts.length !== 3) return null;
    const [y, m, d] = parts.map(Number);
    return new Date(y, m - 1, d);
  };

  // >>> mapping dari bookings realtime → Training (view model)
  const trainings: Training[] = useMemo(
    () =>
      bookings.map((b) => {
        const firstDate =
          b.first_date ??
          b.sessions?.[0]?.date ??
          (b.created_at ? b.created_at.slice(0, 10) : "");

        return {
          id: b.id,
          customer: b.customer_name,
          category: b.category_name ?? "Personal Training",
          sessions: `${b.sessions.length} Session${
            b.sessions.length > 1 ? "s" : ""
          }`,
          price: formatCurrency(b.total_amount),
          status: mapHistoryGroupToStatus(b.status_group),
          date: firstDate,
          // feedback / nutrition dll saat ini belum ada di DB → nanti bisa disambung ke tabel lain
        };
      }),
    [bookings]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);
    return trainings.filter((t) => {
      if (categoryFilter !== "All" && t.category !== categoryFilter) return false;
      if (statusFilter !== "All" && t.status !== statusFilter) return false;

      if (q) {
        const hay = `${t.customer} ${t.category} ${t.sessions}`.toLowerCase();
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

  const openTraining = (t: Training) => {
    setSelected(t);
    setModalVisible(true);
  };

  const categoriesForFilter = useMemo(
    () => [
      "All",
      ...Array.from(new Set(trainings.map((t) => t.category))),
    ],
    [trainings]
  );

  const statusOptions: (Status | "All")[] = [
    "All",
    "completed",
    "ongoing",
    "upcoming",
    "cancelled",
  ];

  const Card: React.FC<{ item: Training }> = ({ item }) => {
    const statusStyles: Record<
      Status,
      { gradient: string; iconColor: string }
    > = {
      completed: {
        gradient: "from-[#1A1A1A] via-[#262626] to-[#0D0D0D]",
        iconColor: "#E7CA66",
      },
      ongoing: {
        gradient: "from-[#1A1405] via-[#2A200C] to-[#0D0D0D]",
        iconColor: "#C79B44",
      },
      upcoming: {
        gradient: "from-[#1A1500] via-[#2D2405] to-[#0D0D0D]",
        iconColor: "#B8860B",
      },
      cancelled: {
        gradient: "from-[#2B0B0B] via-[#3A1010] to-[#0D0000]",
        iconColor: "#F97373",
      },
    };

    const { gradient, iconColor } = statusStyles[item.status];

    const StatusIcon =
      item.status === "completed"
        ? CheckBadgeIcon
        : item.status === "ongoing"
        ? ClockIcon
        : item.status === "upcoming"
        ? CalendarDaysIcon
        : XMarkIcon; // cancelled

    return (
      <TouchableOpacity
        onPress={() => openTraining(item)}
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
              {item.category}
            </Text>
            <Text
              className="text-gray-300 text-[12px] mt-1"
              numberOfLines={1}
            >
              Customer: {item.customer}
            </Text>
            <Text className="text-gray-400 text-[12px] mt-[1px]">
              {item.date}
            </Text>
          </View>
          <View className="items-center justify-center w-[45px] h-[45px] rounded-2xl bg-[#E7CA66]/15">
            <StatusIcon color={iconColor} size={22} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <HeaderActions backTo="/trainer/" showChatDot={true} />
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1, padding: 16 }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <Text className="text-[#E7CA66] font-extrabold text-2xl mt-2 mb-6 text-center">
            Training History
          </Text>

          {/* Filters */}
          <View className="mb-4">
            <View className="flex-row items-center bg-[#0F0F0F] rounded-full px-3 py-2 border border-[#E7CA66]/10">
              <MagnifyingGlassIcon size={18} color="#E7CA66" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search customer or category..."
                placeholderTextColor="#9a8b58"
                className="ml-2 text-sm text-gray-200 flex-1"
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3"
            >
              {categoriesForFilter.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setCategoryFilter(c)}
                  className={`px-3 py-1 mr-2 rounded-full border ${
                    categoryFilter === c
                      ? "bg-[#C79B44]/10 border-[#C79B44]"
                      : "border-[#E7CA66]/12"
                  }`}
                >
                  <Text
                    className={`text-sm ${
                      categoryFilter === c
                        ? "text-[#C79B44]"
                        : "text-gray-300"
                    }`}
                  >
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3"
            >
              {statusOptions.map((s) => (
                <TouchableOpacity
                  key={s}
                  onPress={() => setStatusFilter(s)}
                  className={`px-3 py-1 mr-2 rounded-full border ${
                    statusFilter === s
                      ? "bg-[#C79B44]/10 border-[#C79B44]"
                      : "border-[#E7CA66]/12"
                  }`}
                >
                  <Text
                    className={`text-sm ${
                      statusFilter === s
                        ? "text-[#C79B44]"
                        : "text-gray-300"
                    }`}
                  >
                    {s === "All"
                      ? "All Status"
                      : s.charAt(0).toUpperCase() + s.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* List */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 36 }}
          >
            {loading && trainings.length === 0 ? (
              <View className="py-10 items-center justify-center">
                <ActivityIndicator size="small" color="#E7CA66" />
                <Text className="text-gray-400 text-xs mt-2">
                  Loading bookings...
                </Text>
              </View>
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(it) => it.id.toString()}
                renderItem={({ item }) => <Card item={item} />}
                scrollEnabled={false}
                nestedScrollEnabled
              />
            )}
          </ScrollView>

          {/* Modal */}
          <Modal visible={modalVisible} transparent animationType="fade">
            <View className="flex-1 bg-black/70 justify-center items-center px-4">
              <View className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-6">
                <View className="flex-row justify-between items-start mb-3">
                  <View className="flex-1 pr-6">
                    <Text className="text-[#E7CA66] text-2xl font-extrabold">
                      Training Detail
                    </Text>
                    <View className="mt-2">
                      <Text className="text-gray-300 text-sm">
                        <Text className="text-[#C79B44] font-semibold">
                          {selected?.category}
                        </Text>{" "}
                        • Customer: {selected?.customer}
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

                <View className="border-t border-neutral-800 pt-4">
                  <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                    Training Details
                  </Text>
                  <Text className="text-gray-300 text-sm mb-2">
                    Sessions: {selected?.sessions}
                  </Text>
                  <Text className="text-gray-300 text-sm mb-2">
                    Price: {selected?.price}
                  </Text>
                </View>

                {selected?.status === "completed" && (
                  <>
                    <View className="mt-3">
                      <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                        Coach Feedback
                      </Text>
                      <Text className="text-gray-300 text-sm leading-6">
                        {selected?.feedback ?? "-"}
                      </Text>
                    </View>

                    <View className="mt-4">
                      <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                        Exercises Performed
                      </Text>
                      {selected?.exercisesDone?.length
                        ? selected.exercisesDone.map((ex, i) => (
                            <View
                              key={i}
                              className="flex-row items-center mb-2"
                            >
                              <View className="w-2 h-2 rounded-full bg-[#C79B44] mr-3" />
                              <Text className="text-gray-300 text-sm flex-1">
                                {ex}
                              </Text>
                            </View>
                          ))
                        : (
                          <Text className="text-gray-500 text-sm">
                            -
                          </Text>
                        )}
                    </View>

                    <View className="mt-4">
                      <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                        Nutrition & Intake
                      </Text>
                      {selected?.nutrition?.length
                        ? selected.nutrition.map((n, i) => (
                            <View
                              key={i}
                              className="flex-row items-center mb-2"
                            >
                              <View className="w-2 h-2 rounded-full bg-[#B8860B] mr-3" />
                              <Text className="text-gray-300 text-sm flex-1">
                                {n}
                              </Text>
                            </View>
                          ))
                        : (
                          <Text className="text-gray-500 text-sm">
                            -
                          </Text>
                        )}
                    </View>
                  </>
                )}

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
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default TrainerHistory;
