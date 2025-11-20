// app/customer/history/index.tsx
import React, { useMemo, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Modal, TextInput,
  FlatList, Platform, KeyboardAvoidingView,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  CheckBadgeIcon, ClockIcon, CalendarDaysIcon,
  XMarkIcon, MagnifyingGlassIcon, CalendarIcon,
} from "react-native-heroicons/solid";
import { Calendar } from "react-native-calendars";
import HeaderActions from "@ui/BackChatHeader";
import { SafeAreaView } from "react-native-safe-area-context";

import { useBookingsRealtime, EnrichedBooking } from "@hooks/useBookingsRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { useRouter, useFocusEffect } from "expo-router";
import { RESCHEDULE_SESSIONS_KEY } from "@lib/bookingStorageKeys";

type StatusGroup = "completed" | "ongoing" | "upcoming" | "cancelled";

const CustomerHistory: React.FC = () => {
  // === data dari DB (realtime) ===
  const router = useRouter();
  const { bookings, completed, ongoing, upcoming, cancelled, loading } = useBookingsRealtime();
  const [reschedDraft, setReschedDraft] = useState<{ date: string; time: string }[] | null>(null);
  const [confirmingReschedule, setConfirmingReschedule] = useState(false);
  const [showRangePicker, setShowRangePicker] = useState(false);
  const [rangeStart, setRangeStart] = useState<string>(""); // YYYY-MM-DD
  const [rangeEnd, setRangeEnd] = useState<string>("");

  // === kategori untuk filter (useCategoriesRealtime) ===
  const { groups } = useCategoriesRealtime();
  const categoriesForFilter = useMemo(() => {
    const names = groups.flatMap((g) => g.categories.map((c) => c.name));
    return ["All", ...Array.from(new Set(names)).sort((a, b) => a.localeCompare(b))];
  }, [groups]);



  // === UI state ===
  const [selected, setSelected] = useState<EnrichedBooking | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [miniInfoVisible, setMiniInfoVisible] = useState(false);

  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  const hasExtraFilters = useMemo(() => {
    return (
      categoryFilter !== "All" ||
      search.trim().length > 0 ||
      (!!dateFrom || !!dateTo)
    );
  }, [categoryFilter, search, dateFrom, dateTo]);

  // helpers: date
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

  // Buat marking untuk rentang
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

    // PRO TIPS: set jam ke 12:00 supaya aman dari DST
    startD.setHours(12, 0, 0, 0);
    endD.setHours(12, 0, 0, 0);

    // Iterasi harian (inkremen lokal, bukan UTC)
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

      // tambah 1 hari secara lokal
      cur.setDate(cur.getDate() + 1);
      cur.setHours(12, 0, 0, 0); // jaga tetap 12:00
    }
    return marks;
  };


  // Klik hari pada kalender range
  const onPickRangeDay = (day: { dateString: string }) => {
    const picked = day.dateString; // YYYY-MM-DD
    // 1) belum ada start -> set start
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(picked);
      setRangeEnd("");
      return;
    }
    // 2) sudah ada start & belum ada end -> set end
    if (rangeStart && !rangeEnd) {
      // kalau user tap tanggal sebelum start, kita swap otomatis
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

  const startReschedule = (b: EnrichedBooking) => {
    // simpan yang dipilih (untuk confirm nanti)
    setSelected(b);

    // kosongkan draft lama biar bersih
    AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY).catch(() => { });

    // TUTUP modal dulu, lalu navigasi setelah 1 frame
    setModalVisible(false);

    const originalCount = b.sessions?.length ?? 1;

    // aman: tunggu frame berikutnya supaya Modal benar-benar hilang
    requestAnimationFrame(() => {
      router.push({
        pathname: "/customer/booking/calendarsessions",
        params: {
          mode: "reschedule",
          trainerId: b.coach_id,
          serviceCategoryId: b.category_id || "",
          bookingId: b.id,
          originalCount: String(originalCount),
        },
      });
    });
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
      const newSessions = (reschedDraft ?? []).map((s) => ({
        ...s,
        status: "upcoming",
      }));
      const { error } = await supabase
        .from("bookings")
        .update({
          sessions: newSessions,
          notes: notesAppend,
          updated_at: new Date().toISOString()
          // status TIDAK diubah:
          // - kalau booking sudah "paid" tetap paid (reschedule murni ganti jadwal)
          // - kalau "pending_payment", reschedule tetap boleh tapi tidak menyentuh payment
        })
        .eq("id", selected.id);

      if (error) {
        logErrorToServer({
          error: error,
          tag: "CustomerHistory:confirmReschedule(error database)"
        })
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
      logErrorToServer({
        error: e,
        tag: "CustomerHistory:confirmReschedule(error update database)"
      })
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
      const newSessions = (b.sessions ?? []).map((s) => ({
        ...s,
        status: "cancelled",
      }));
      const { error } = await supabase
        .from("bookings")
        .update({
          sessions: newSessions,
          updated_at: new Date().toISOString(),
          notes: (b.notes ? b.notes + "\n" : "") + `Cancelled by customer at ${new Date().toLocaleString()}`
        })
        .eq("id", b.id);

      if (error) {
        logErrorToServer({
          error: error,
          tag: "CustomerHistory:confirmReschedul(error cancel booking)"
        })
        Alert.alert("Error", "Gagal membatalkan booking.");
        return;
      }
      setModalVisible(false);
      Alert.alert("Dibatalkan", "Booking berhasil dibatalkan.");
    } catch (e) {
      logErrorToServer({
        error: e,
        tag: "CustomerHistory:confirmReschedul(error cancel booking)"
      })
      Alert.alert("Error", "Terjadi kesalahan saat membatalkan booking.");
    }
  };

  // === filtering ===
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);

    return bookings.filter((b) => {
      // by category name from useCategoriesRealtime
      if (categoryFilter !== "All") {
        const match = b.category_names.some(
          (nm) => nm.toLowerCase() === categoryFilter.toLowerCase()
        );
        if (!match) return false;
      }

      if (q) {
        const hay = `${b.coach_name} ${(b.category_names ?? []).join(" ")} ${b.status_raw}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (from || to) {
        const fd = b.first_date ? parseDate(b.first_date) : null;
        if (!fd) return false;
        if (from && fd < from) return false;
        if (to && fd > to) return false;
      }

      return true;
    });
  }, [bookings, search, categoryFilter, dateFrom, dateTo]);

  const listCompleted = hasExtraFilters ? filtered.filter(b => b.status_group === "completed") : completed;
  const listOngoing = hasExtraFilters ? filtered.filter(b => b.status_group === "ongoing") : ongoing;
  const listUpcoming = hasExtraFilters ? filtered.filter(b => b.status_group === "upcoming") : upcoming;
  const listCancelled = hasExtraFilters ? filtered.filter(b => b.status_group === "cancelled") : cancelled;

  const byGroup = (g: StatusGroup) => filtered.filter((b) => b.status_group === g);

  const openBooking = (b: EnrichedBooking) => {
    setSelected(b);
    if (b.status_group === "ongoing") {
      setMiniInfoVisible(true);
    } else {
      setModalVisible(true);
    }
  };

  // === Card ===
  const Card: React.FC<{ item: EnrichedBooking }> = ({ item }) => {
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
      // ⬇️ baru
      cancelled: {
        gradient: "from-[#2A0F0F] via-[#1B0A0A] to-[#0D0D0D]",
        iconColor: "#f87171",
        bgColor: "bg-[#f87171]/15",
        Icon: XMarkIcon,
      },
    } as const;

    const { gradient, iconColor, bgColor, Icon } = statusStyles[item.status_group];

    return (
      <TouchableOpacity
        onPress={() => openBooking(item)}
        activeOpacity={0.9}
        className={`mb-3 rounded-2xl overflow-hidden border border-[#E7CA66]/15`}
      >
        <View className={`bg-gradient-to-r ${gradient} px-4 py-3 flex-row justify-between items-center`}>
          <View className="flex-1 pr-3">
            <Text className="text-[#E7CA66] font-semibold text-[15px]" numberOfLines={1}>
              {(item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching")}
            </Text>
            <Text className="text-gray-300 text-[12px] mt-1" numberOfLines={1}>
              {item.coach_name} • {item.sessions?.length ?? 0} sesi
            </Text>
            <Text className="text-gray-400 text-[12px] mt-[1px]">
              {item.first_date ?? "-"}
            </Text>
          </View>

          <View className={`items-center justify-center w-[45px] h-[45px] rounded-2xl ${bgColor}`}>
            <Icon color={iconColor} size={22} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <HeaderActions backTo="/customer" showChatDot={true} onPressChat={() => router.push("/customer/message/CustomerChatList")} />

      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1, padding: 16 }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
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

            {/* Category chips from useCategoriesRealtime */}
            <View className="mt-3">
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {categoriesForFilter.map((c) => (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setCategoryFilter(c)}
                    className={`px-3 py-1 rounded-full mr-2 border ${categoryFilter === c ? "bg-[#C79B44]/10 border-[#C79B44]" : "border-[#E7CA66]/12"
                      }`}
                  >
                    <Text className={`text-sm ${categoryFilter === c ? "text-[#C79B44]" : "text-gray-300"}`}>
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
                  // Prefill range picker dari filter aktif saat ini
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

              {/* Quick actions kecil di bawah (opsional) */}
              {(dateFrom || dateTo) && (
                <TouchableOpacity
                  onPress={() => { setDateFrom(""); setDateTo(""); }}
                  className="self-start mt-2 px-3 py-1 rounded-full border border-[#E7CA66]/20 bg-[#141414]"
                >
                  <Text className="text-[#E7CA66] text-xs">Clear date filter</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
            <Text className="text-[#E7CA66] text-lg font-semibold mb-2">Completed</Text>
            <FlatList
              data={byGroup("completed")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#C79B44] text-lg font-semibold mb-2 mt-4">Ongoing</Text>
            <FlatList
              data={byGroup("ongoing")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#B8860B] text-lg font-semibold mb-2 mt-4">Upcoming</Text>
            <FlatList
              data={byGroup("upcoming")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#f87171] text-lg font-semibold mb-2 mt-4">Cancelled</Text>
            <FlatList
              data={listCancelled}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => <Card item={item} />}
              scrollEnabled={false}
              nestedScrollEnabled
            />


            {loading && (
              <Text className="text-center text-neutral-400 mt-2 text-xs">Loading bookings…</Text>
            )}
            {!loading && bookings.length === 0 && (
              <Text className="text-center text-neutral-500 mt-2 text-xs">
                Belum ada riwayat booking.
              </Text>
            )}
          </ScrollView>

          {/* Modal detail (reuse struktur kamu, sekarang isi dari DB) */}
          <Modal visible={modalVisible} transparent animationType="fade">
            <View className="flex-1 bg-black/70 justify-center items-center px-4">
              <View className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-6">
                <View className="flex-row justify-between items-start mb-3">
                  <View className="flex-1 pr-6">
                    <Text className="text-[#E7CA66] text-2xl font-extrabold">
                      {selected?.status_group === "completed"
                        ? "Training Summary"
                        : selected?.status_group === "ongoing"
                          ? "Ongoing Training"
                          : selected?.status_group === "cancelled" ? "Cancelled Training"
                            : "Upcoming Training"}
                    </Text>

                    <View className="mt-2">
                      <Text className="text-gray-300 text-sm">
                        <Text className="text-[#C79B44] font-semibold">
                          {selected?.category_names?.length ? selected.category_names.join(" • ") : "Personal Coaching"}
                        </Text>{" "}
                        • {selected?.coach_name}
                      </Text>
                      <Text className="text-gray-400 text-xs mt-1">
                        First Session:{" "}
                        <Text className="text-[#B8860B] font-semibold">{selected?.first_date ?? "-"}</Text>
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity onPress={() => setModalVisible(false)} className="p-2 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20">
                    <XMarkIcon size={20} color="#E7CA66" />
                  </TouchableOpacity>
                </View>

                {/* Jadwal sesi */}
                <View className="border-t border-neutral-800 pt-4 mb-2">
                  <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">Jadwal Sesi</Text>
                  {selected?.sessions?.length ? (
                    selected.sessions.map((s, i) => (
                      <Text key={i} className="text-gray-300 text-sm mb-1">
                        • {s.date} — {s.time}
                      </Text>
                    ))
                  ) : (
                    <Text className="text-neutral-500 text-sm">Belum ada sesi.</Text>
                  )}
                </View>

                {/* Catatan */}
                {selected?.notes?.trim() ? (
                  <View className="mt-3">
                    <Text className="text-[#E7CA66] font-semibold mb-2 text-lg">Catatan</Text>
                    <Text className="text-gray-300 text-sm leading-6">{selected?.notes}</Text>
                  </View>
                ) : null}
                {/* UPCOMING MANAGEMENT */}
                {selected?.status_group === "upcoming" && (
                  <>
                    <View className="mt-5 border-t border-neutral-800 pt-4">
                      <Text className="text-[#E7CA66] font-semibold text-lg mb-2">
                        Manage Booking
                      </Text>
                      <Text className="text-gray-300 text-sm mb-4">
                        You can reschedule or cancel this upcoming training.
                      </Text>

                      {/* Jika sudah ada draft reschedule yang belum dikonfirmasi, munculkan bar konfirmasi */}
                      {confirmingReschedule && reschedDraft?.length ? (
                        <View className="bg-[#161616] rounded-2xl border border-[#E7CA66]/20 p-3 mb-3">
                          <Text className="text-[#E7CA66] font-semibold mb-2">Confirm Reschedule</Text>
                          <Text className="text-gray-300 text-xs mb-2">
                            {reschedDraft.length} sesi dipilih:
                          </Text>
                          {reschedDraft.slice(0, 3).map((s, i) => (
                            <Text key={i} className="text-neutral-400 text-xs">
                              • {s.date} — {s.time}
                            </Text>
                          ))}
                          {reschedDraft.length > 3 && (
                            <Text className="text-neutral-500 text-[10px] mt-1">
                              +{reschedDraft.length - 3} lainnya
                            </Text>
                          )}
                          <View className="flex-row gap-2 mt-3">
                            <TouchableOpacity
                              onPress={() => {
                                setConfirmingReschedule(false);
                                setReschedDraft(null);
                                AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY).catch(() => { });
                              }}
                              className="flex-1 py-3 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                            >
                              <Text className="text-[#E7CA66] text-center font-semibold">
                                Batalkan Draft
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={confirmReschedule}
                              className="flex-1 rounded-full overflow-hidden"
                            >
                              <LinearGradient
                                colors={["#E7CA66", "#C79B44", "#B8860B"] as const}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={{ borderRadius: 9999, paddingVertical: 14, alignItems: "center", justifyContent: "center" }}
                              >
                                <Text className="text-black font-semibold">Confirm Reschedule</Text>
                              </LinearGradient>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : null}

                      <View className="flex-row justify-between gap-3">
                        {/* Cancel */}
                        <TouchableOpacity
                          onPress={() => selected && cancelUpcoming(selected)}
                          className="flex-1 py-4 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                        >
                          <Text className="text-[#E7CA66] font-semibold text-center">
                            Cancel Booking
                          </Text>
                        </TouchableOpacity>

                        {/* Reschedule -> buka kalender mode=reschedule */}
                        <TouchableOpacity
                          onPress={() => selected && startReschedule(selected)}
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
                            <Text className="text-black font-semibold">Reschedule</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </>
                )}

                <TouchableOpacity onPress={() => setModalVisible(false)} className="mt-6 py-2">
                  <Text className="text-gray-400 text-center text-sm">Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* Mini-info untuk ongoing */}
          <Modal visible={!!miniInfoVisible} transparent animationType="fade">
            <View className="flex-1 bg-black/60 justify-center items-center px-6">
              <View className="bg-[#0F0F0F] w-full max-w-md rounded-2xl p-5 border border-[#C79B44]/10">
                <View className="flex-row justify-between items-start">
                  <Text className="text-[#C79B44] text-lg font-semibold">Training In Progress</Text>
                  <TouchableOpacity onPress={() => setMiniInfoVisible(false)} className="p-1">
                    <XMarkIcon size={20} color="#E7CA66" />
                  </TouchableOpacity>
                </View>
                <Text className="text-gray-300 mt-3">
                  Sesi kamu sedang berlangsung. Cek progress di halaman sesi, atau tunggu sampai selesai.
                </Text>
                <View className="mt-4">
                  <TouchableOpacity onPress={() => setMiniInfoVisible(false)} className="py-3 bg-[#1C1B1B] rounded-full border border-[#E7CA66]/20">
                    <Text className="text-[#E7CA66] text-center font-semibold">OK</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
          {/* Date Range Picker Modal */}
          <Modal
            visible={showRangePicker}
            transparent
            animationType="fade"
            onRequestClose={() => setShowRangePicker(false)}
          >
            <View className="flex-1 bg-black/70 justify-center items-center px-4">
              <View className="w-full max-w-3xl bg-[#0F0F0F] rounded-3xl border border-[#E7CA66]/20 p-4">
                <Text className="text-[#E7CA66] text-lg font-semibold text-center mb-2">
                  Select Date Range
                </Text>

                <View className="rounded-2xl overflow-hidden border border-[#E7CA66]/20">
                  <Calendar
                    markingType="period"
                    markedDates={buildRangeMarks(rangeStart, rangeEnd)}
                    onDayPress={onPickRangeDay}
                    // Biar konsisten sama tema
                    theme={{
                      calendarBackground: "#0F0F0F",
                      monthTextColor: "#E7CA66",
                      dayTextColor: "#E7CA66",
                      arrowColor: "#E7CA66",
                      textDisabledColor: "#444",
                      textSectionTitleColor: "#888",
                      todayTextColor: "#C79B44",
                    }}
                  // Opsi batas tanggal (kalau mau batasi ke 1 tahun kebelakang & 1 tahun depan)
                  // minDate={new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split("T")[0]}
                  // maxDate={new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split("T")[0]}
                  />
                </View>

                {/* Info pilihan saat ini */}
                <Text className="text-gray-400 text-xs text-center mt-3">
                  {rangeStart ? rangeStart : "—"}  →  {rangeEnd ? rangeEnd : "—"}
                </Text>

                <View className="flex-row gap-2 mt-4">
                  <TouchableOpacity
                    onPress={() => { setRangeStart(""); setRangeEnd(""); }}
                    className="flex-1 py-3 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                  >
                    <Text className="text-[#E7CA66] text-center font-semibold">Reset</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setShowRangePicker(false)}
                    className="flex-1 py-3 rounded-full border border-[#E7CA66]/30 bg-[#141414]"
                  >
                    <Text className="text-[#E7CA66] text-center font-semibold">Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      if (rangeStart && !rangeEnd) {
                        setDateFrom(rangeStart);
                        setDateTo(rangeStart);
                      } else if (rangeStart && rangeEnd) {
                        const s = parseDate(rangeStart)!;
                        const e = parseDate(rangeEnd)!;

                        // pastikan from <= to (lokal)
                        const fromD = new Date(Math.min(s.getTime(), e.getTime()));
                        const toD = new Date(Math.max(s.getTime(), e.getTime()));
                        fromD.setHours(12, 0, 0, 0);
                        toD.setHours(12, 0, 0, 0);

                        setDateFrom(toISOLocal(fromD));
                        setDateTo(toISOLocal(toD));
                      } else {
                        setDateFrom("");
                        setDateTo("");
                      }
                      setShowRangePicker(false);
                    }}

                    className="flex-1 rounded-full overflow-hidden"
                  >
                    <LinearGradient
                      colors={["#E7CA66", "#C79B44", "#B8860B"] as const}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{ borderRadius: 9999, paddingVertical: 14, alignItems: "center", justifyContent: "center" }}
                    >
                      <Text className="text-black font-semibold">Apply</Text>
                    </LinearGradient>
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
