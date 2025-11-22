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
  Image,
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
import { router } from "expo-router";

import {
  useTrainerBookingsRealtime,
  type HistoryGroup,
} from "@hooks/useTrainerBookingsRealtime";
import {
  useTrainingSessionReportsRealtime,
  type TrainingSessionReport,
} from "@hooks/useTrainingSessionReportsRealtime";
import { useProfile } from "@hooks/useProfile";
import { getSignedUrl } from "@lib/getBucketUrl";

type Status = "completed" | "ongoing" | "upcoming" | "cancelled";

type SessionDetail = {
  time: string;
  status: Status;
  report?: TrainingSessionReport | null; // report khusus sesi ini (bisa punya photo_path)
};

type Training = {
  id: string;
  customer: string;
  category: string;
  sessionsSummary: string; // "3 Sessions"
  sessionDetails: SessionDetail[];
  price: string;
  status: Status; // status gabungan utk card
  date: string; // YYYY-MM-DD
};

const STORAGE_KEYS = {
  SEARCH: "@trainer_history_search",
  FILTER: "@trainer_history_filter",
};

// SESUAIKAN ini dengan nama bucket foto kamu di Supabase
const TRAINING_PHOTO_BUCKET = "training-session-photos";

const formatCurrency = (amount: number) =>
  `Rp ${Number(amount || 0).toLocaleString("id-ID")}`;

const parseDate = (s: string) => {
  const parts = s.split("-");
  if (parts.length !== 3) return null;
  const [y, m, d] = parts.map(Number);
  return new Date(y, m - 1, d);
};

const TrainerHistory: React.FC = () => {
  const { user } = useProfile();
  const { bookings, loading } = useTrainerBookingsRealtime();

  // pakai hook reports berdasarkan trainerId
  const { reports, loading: reportsLoading } =
    useTrainingSessionReportsRealtime({
      trainerId: user?.id ?? undefined,
    });

  const [selected, setSelected] = useState<Training | null>(null);
  const [selectedSessionTime, setSelectedSessionTime] = useState<string | null>(
    null
  );
  const [modalVisible, setModalVisible] = useState(false);

  // filter & search
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<Status | "All">("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // state untuk foto session report
  const [photoSignedUrls, setPhotoSignedUrls] = useState<
    Record<string, string>
  >({});
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoModalVisible, setPhotoModalVisible] = useState(false);
  const [selectedPhotoPath, setSelectedPhotoPath] = useState<string | null>(
    null
  );

  // ====== load & simpan filter di AsyncStorage ======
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

  // >>> mapping dari bookings realtime + reports → Training (view model)
  const trainings: Training[] = useMemo(() => {
    const list: Training[] = [];

    bookings.forEach((b) => {
      const sessions = Array.isArray(b.sessions) ? b.sessions : [];

      // semua report utk booking ini
      const reportsForBooking = reports.filter((r) => r.booking_id === b.id);

      const rawPrice = Number(b.total_amount || 0);
      const price =
        rawPrice === 0 ? "Paid with points" : formatCurrency(rawPrice);

      const category = b.category_name ?? "Personal Training";
      const customer = b.customer_name;

      // tanggal unik dalam sessions
      const uniqueDates = Array.from(
        new Set(
          sessions
            .map((s: any) => s.date)
            .filter((d: any): d is string => !!d)
        )
      );

      // kalau tidak ada date di sessions
      if (uniqueDates.length === 0) {
        const fallbackDate =
          b.first_date ??
          sessions[0]?.date ??
          (b.created_at ? b.created_at.slice(0, 10) : "");

        const count = sessions.length;
        const sessionsSummary =
          count > 0 ? `${count} Session${count > 1 ? "s" : ""}` : "No sessions";

        list.push({
          id: `${b.id}-${fallbackDate || "no-date"}`,
          customer,
          category,
          sessionsSummary,
          sessionDetails: [],
          price,
          status: (b.status_group as Status) ?? "upcoming",
          date: fallbackDate,
        });
        return;
      }

      // 1 card per tanggal
      uniqueDates.forEach((dateStr) => {
        const daySessions = sessions.filter((s: any) => s.date === dateStr);

        // sessionDetails dengan report per jam
        const sessionDetails: SessionDetail[] = daySessions.map((s: any) => {
          const time = String(s.time || "").slice(0, 5);

          const report = reportsForBooking.find(
            (r) =>
              r.session_date === dateStr &&
              String(r.session_time).slice(0, 5) === time
          );

          return {
            time,
            status: (s.status ?? "upcoming") as Status,
            report: report ?? null,
          };
        });

        const count = sessionDetails.length || 1;
        const sessionsSummary = `${count} Session${count > 1 ? "s" : ""}`;

        // status card dari kombinasi status sesi
        let groupStatus: Status = "upcoming";
        if (sessionDetails.some((sd) => sd.status === "completed")) {
          groupStatus = "completed";
        } else if (sessionDetails.some((sd) => sd.status === "ongoing")) {
          groupStatus = "ongoing";
        } else if (sessionDetails.some((sd) => sd.status === "cancelled")) {
          groupStatus = "cancelled";
        }

        list.push({
          id: `${b.id}-${dateStr}`,
          customer,
          category,
          sessionsSummary,
          sessionDetails,
          price,
          status: groupStatus,
          date: dateStr,
        });
      });
    });

    // terbaru duluan
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [bookings, reports]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);

    return trainings.filter((t) => {
      if (categoryFilter !== "All" && t.category !== categoryFilter)
        return false;
      if (statusFilter !== "All" && t.status !== statusFilter) return false;

      if (q) {
        const hay = `${t.customer} ${t.category} ${t.sessionsSummary}`.toLowerCase();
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
    // default pilih sesi pertama (kalau ada)
    const firstTime = t.sessionDetails[0]?.time ?? null;
    setSelectedSessionTime(firstTime);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelected(null);
    setSelectedSessionTime(null);
    setPhotoModalVisible(false);
    setSelectedPhotoPath(null);
  };

  const categoriesForFilter = useMemo(
    () => ["All", ...Array.from(new Set(trainings.map((t) => t.category)))],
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
    const statusStyles: Record<Status, { gradient: string; iconColor: string }> =
      {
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
        : XMarkIcon;

    const sessionsLabel = item.sessionDetails.length
      ? item.sessionDetails
          .map((s) => `${s.time} (${s.status})`)
          .join(", ")
      : item.sessionsSummary;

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
            <Text
              className="text-gray-400 text-[11px] mt-[2px]"
              numberOfLines={2}
            >
              {item.sessionsSummary} • {sessionsLabel}
            </Text>
            <Text className="text-gray-400 text-[11px] mt-[2px]">
              Price: {item.price}
            </Text>
          </View>
          <View className="items-center justify-center w-[45px] h-[45px] rounded-2xl bg-[#E7CA66]/15">
            <StatusIcon color={iconColor} size={22} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // session yg lagi dipilih di modal
  const activeSession = useMemo(() => {
    if (!selected || !selected.sessionDetails.length) return null;
    if (!selectedSessionTime) return selected.sessionDetails[0] ?? null;
    return (
      selected.sessionDetails.find((s) => s.time === selectedSessionTime) ??
      selected.sessionDetails[0]
    );
  }, [selected, selectedSessionTime]);

  const activeReport: TrainingSessionReport | null =
    activeSession?.report ?? null;

  const activePhotoPaths = activeReport?.photo_path ?? [];

  // generate signed URL utk foto-foto di activeReport
  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!activePhotoPaths || !activePhotoPaths.length) {
        setPhotoSignedUrls({});
        return;
      }
      try {
        setPhotoLoading(true);
        const entries: [string, string][] = [];

        for (const path of activePhotoPaths) {
          try {
            const url = await getSignedUrl(
              path,
              TRAINING_PHOTO_BUCKET,
              60 * 15
            );
            if (!cancelled) {
              entries.push([path, url]);
            }
          } catch (err) {
            console.log("getSignedUrl error (photo):", path, err);
          }
        }

        if (!cancelled) {
          setPhotoSignedUrls(Object.fromEntries(entries));
        }
      } finally {
        if (!cancelled) setPhotoLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activePhotoPaths.join("|")]); // simple dependency untuk array paths

  const selectedPhotoUrl = selectedPhotoPath
    ? photoSignedUrls[selectedPhotoPath] ?? null
    : null;

  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <HeaderActions
        backTo="/trainer/"
        showChatDot={true}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
      />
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
            {(loading || reportsLoading) && trainings.length === 0 ? (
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

          {/* Modal detail (per sesi) */}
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
                    onPress={closeModal}
                    className="p-2 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20"
                  >
                    <XMarkIcon size={20} color="#E7CA66" />
                  </TouchableOpacity>
                </View>

                {/* Training summary */}
                <View className="border-t border-neutral-800 pt-4">
                  <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                    Training Details
                  </Text>
                  <Text className="text-gray-300 text-sm mb-2">
                    Sessions: {selected?.sessionsSummary}
                  </Text>

                  {/* List sesi (bisa di-tap) */}
                  {selected?.sessionDetails?.length ? (
                    <View className="mb-3">
                      <Text className="text-gray-300 text-sm mb-1">
                        Tap sesi untuk lihat detail laporan:
                      </Text>
                      <View className="flex-row flex-wrap gap-2">
                        {selected.sessionDetails.map((s, idx) => {
                          const isActive = s.time === activeSession?.time;
                          return (
                            <TouchableOpacity
                              key={`${s.time}-${idx}`}
                              onPress={() => setSelectedSessionTime(s.time)}
                              className={`px-3 py-1 rounded-full border ${
                                isActive
                                  ? "bg-[#E7CA66]/15 border-[#E7CA66]"
                                  : "bg-[#1A1A1A] border-[#E7CA66]/25"
                              }`}
                            >
                              <Text
                                className={`text-xs ${
                                  isActive ? "text-[#E7CA66]" : "text-gray-300"
                                }`}
                              >
                                {s.time} • {s.status}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  <Text className="text-gray-300 text-sm mb-2">
                    Price: {selected?.price}
                  </Text>
                </View>

                {/* Detail report per sesi */}
                {selected?.status === "completed" && (
                  <View className="mt-3">
                    <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">
                      Session Report
                    </Text>

                    {activeSession && activeReport ? (
                      <>
                        <Text className="text-gray-300 text-sm mb-1">
                          Session time: {activeSession.time} (
                          {activeSession.status})
                        </Text>
                        <Text className="text-gray-300 text-sm mb-1">
                          Duration:{" "}
                          {activeReport.duration_minutes != null
                            ? `${activeReport.duration_minutes} minutes`
                            : "-"}
                        </Text>
                        <Text className="text-gray-300 text-sm mb-2">
                          Calories burned:{" "}
                          {activeReport.calories_burned != null
                            ? activeReport.calories_burned
                            : "-"}
                        </Text>

                        {/* Feedback */}
                        <View className="mt-3">
                          <Text className="text-[#E7CA66] font-semibold mb-2 text-base">
                            Coach Feedback
                          </Text>
                          <Text className="text-gray-300 text-sm leading-6">
                            {activeReport.feedback ?? "-"}
                          </Text>
                        </View>

                        {/* Exercises */}
                        <View className="mt-4">
                          <Text className="text-[#E7CA66] font-semibold mb-2 text-base">
                            Exercises Performed
                          </Text>
                          {activeReport.trainings?.length ? (
                            activeReport.trainings.map((ex, i) => (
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
                          ) : (
                            <Text className="text-gray-500 text-sm">-</Text>
                          )}
                        </View>

                        {/* Needs / Notes */}
                        <View className="mt-4">
                          <Text className="text-[#E7CA66] font-semibold mb-2 text-base">
                            Notes / Needs
                          </Text>
                          {activeReport.needs?.length ? (
                            activeReport.needs.map((n, i) => (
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
                          ) : (
                            <Text className="text-gray-500 text-sm">-</Text>
                          )}
                        </View>

                        {/* Session Photos */}
                        {activePhotoPaths.length > 0 && (
                          <View className="mt-4">
                            <Text className="text-[#E7CA66] font-semibold mb-2 text-base">
                              Session Photos
                            </Text>

                            {photoLoading && (
                              <Text className="text-gray-500 text-xs mb-1">
                                Preparing secure photos...
                              </Text>
                            )}

                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                            >
                              {activePhotoPaths.map((path) => {
                                const url = photoSignedUrls[path];
                                return (
                                  <TouchableOpacity
                                    key={path}
                                    className="mr-3"
                                    activeOpacity={0.9}
                                    disabled={!url}
                                    onPress={() => {
                                      setSelectedPhotoPath(path);
                                      setPhotoModalVisible(true);
                                    }}
                                  >
                                    {url ? (
                                      <Image
                                        source={{ uri: url }}
                                        style={{
                                          width: 100,
                                          height: 100,
                                          borderRadius: 12,
                                        }}
                                        className="border border-[#2a2a2a]"
                                        resizeMode="cover"
                                      />
                                    ) : (
                                      <View className="w-[100px] h-[100px] rounded-2xl bg-[#111] border border-[#2a2a2a] items-center justify-center">
                                        <Text className="text-gray-500 text-[10px] text-center px-2">
                                          Loading...
                                        </Text>
                                      </View>
                                    )}
                                  </TouchableOpacity>
                                );
                              })}
                            </ScrollView>
                          </View>
                        )}
                      </>
                    ) : (
                      <Text className="text-gray-500 text-sm">
                        Belum ada laporan untuk sesi ini.
                      </Text>
                    )}
                  </View>
                )}

                <TouchableOpacity onPress={closeModal} className="mt-6 py-2">
                  <Text className="text-gray-400 text-center text-sm">
                    Close
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* Modal preview foto full-screen */}
          <Modal
            visible={photoModalVisible && !!selectedPhotoUrl}
            transparent
            animationType="fade"
            onRequestClose={() => {
              setPhotoModalVisible(false);
              setSelectedPhotoPath(null);
            }}
          >
            <View className="flex-1 bg-black/90 justify-center items-center px-4">
              <TouchableOpacity
                className="absolute top-10 right-6 bg-[#111]/80 rounded-full p-2 border border-[#E7CA66]/40"
                onPress={() => {
                  setPhotoModalVisible(false);
                  setSelectedPhotoPath(null);
                }}
              >
                <XMarkIcon size={22} color="#E7CA66" />
              </TouchableOpacity>

              {selectedPhotoUrl ? (
                <ScrollView
                  maximumZoomScale={3}
                  minimumZoomScale={1}
                  contentContainerStyle={{
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 10,
                  }}
                >
                  <Image
                    source={{ uri: selectedPhotoUrl }}
                    style={{
                      width: "100%",
                      height: 400,
                      borderRadius: 16,
                    }}
                    resizeMode="contain"
                  />
                </ScrollView>
              ) : (
                <View className="items-center justify-center">
                  <ActivityIndicator size="small" color="#E7CA66" />
                  <Text className="text-gray-400 text-xs mt-2">
                    Loading photo...
                  </Text>
                </View>
              )}
            </View>
          </Modal>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default TrainerHistory;
