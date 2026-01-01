// trainer/trainercalendar/index.tsx
import React, { useMemo, useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Pressable,
  Platform,
  KeyboardAvoidingView,
  Alert,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { LinearGradient } from "expo-linear-gradient";
import {
  ClockIcon,
  XMarkIcon,
  AdjustmentsHorizontalIcon,
  MagnifyingGlassIcon,
  ChevronDownIcon,
  UserCircleIcon,
} from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import HeaderActions from "@ui/BackChatHeader";
import { router } from "expo-router";

import { useTrainerCalendar } from "@hooks/trainer/useTrainerCalendarRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";

// =================== Utils ===================
function pad2(n: number) {
  return String(n).padStart(2, "0");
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
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  return `${y}-${m}-${day}`;
}
const INDO_DAYS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];
function dayNameFromYMD(ymd: string) {
  const d = new Date(`${ymd}T12:00:00`);
  return INDO_DAYS[d.getDay()];
}
const timeText = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

// setelah INDO_DAYS / sebelum WheelPicker, tambahkan:
function isSessionActive(s: any) {
  const st = (s?.status ?? "upcoming").toString();
  // yang dianggap tidak aktif
  if (st === "completed" || st === "cancelled" || st === "cancel_pending") {
    return false;
  }
  return true;
}

// ============== WheelPicker (snap + center line, tanpa flicker) ==============
import { ScrollView as RNScrollView } from "react-native";

type WheelPickerProps<T extends number | string> = {
  data: T[];
  value: T;
  onChange: (v: T) => void;
  itemHeight?: number; // default 40
  visibleCount?: number; // default 5 (ganjil supaya ada tengah)
};

function WheelPicker<T extends number | string>({
  data,
  value,
  onChange,
  itemHeight = 40,
  visibleCount = 5,
}: WheelPickerProps<T>) {
  const ref = useRef<RNScrollView>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const indexOfValue = useMemo(() => {
    const i = data.findIndex((d) => d === value);
    return i >= 0 ? i : 0;
  }, [data, value]);

  const padSpace = useMemo(() => {
    const half = Math.floor(visibleCount / 2);
    return half * itemHeight;
  }, [itemHeight, visibleCount]);

  // Sinkronisasi awal/eksternal (tanpa animasi) — tidak dipanggil saat user scroll
  useEffect(() => {
    setCurrentIndex(indexOfValue);
    requestAnimationFrame(() => {
      ref.current?.scrollTo({ y: indexOfValue * itemHeight, animated: false });
    });
  }, [indexOfValue, itemHeight]);

  // Handler momentum (satu-satunya tempat hitung index). Tidak ada scrollTo di sini.
  const handleMomentumEnd = (y: number) => {
    let idx = Math.round(y / itemHeight);
    if (idx < 0) idx = 0;
    if (idx > data.length - 1) idx = data.length - 1;
    if (idx !== currentIndex) {
      setCurrentIndex(idx);
      onChange(data[idx]);
    }
  };

  return (
    <View style={{ width: 80, height: itemHeight * visibleCount }}>
      <RNScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={itemHeight}
        decelerationRate="fast"
        overScrollMode="never"
        contentContainerStyle={{
          paddingTop: padSpace,
          paddingBottom: padSpace,
        }}
        onMomentumScrollEnd={(e) =>
          handleMomentumEnd(e.nativeEvent.contentOffset.y)
        }
        scrollEventThrottle={16}
      >
        {data.map((d, i) => (
          <View
            key={`${d}-${i}`}
            style={{
              height: itemHeight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              className={
                i === currentIndex
                  ? "text-[#E7CA66] font-bold text-xl"
                  : "text-white/60"
              }
            >
              {typeof d === "number" ? pad2(d) : String(d)}
            </Text>
          </View>
        ))}
      </RNScrollView>

      {/* Garis indikator tengah — selalu tepat di tengah WheelPicker */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: (itemHeight * (visibleCount - 1)) / 2,
          height: itemHeight,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: "#E7CA66",
          opacity: 0.7,
        }}
      />
    </View>
  );
}

// =================== Main Screen ===================
const TrainerCalendar = () => {
  // ===== UI state umum =====
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [filterVisible, setFilterVisible] = useState(false);
  const [search, setSearch] = useState("");

  // ====== Filter lama (JAM, KATEGORI dropdown, HARI) ======
  const [selectedTraining, setSelectedTraining] = useState(""); // nama kategori
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [activeTimeField, setActiveTimeField] = useState<"start" | "end">(
    "start"
  );
  const [startFilterTime, setStartFilterTime] = useState(
    new Date(2025, 1, 1, 0, 0)
  );
  const [endFilterTime, setEndFilterTime] = useState(
    new Date(2025, 1, 1, 23, 59)
  );
  const [showTimeDropdown, setShowTimeDropdown] = useState(false);
  const [tempHour, setTempHour] = useState(0);
  const [tempMinute, setTempMinute] = useState(0);

  // ====== Detail modal ======
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null
  );

  // ====== Data realtime ======
  const { rows, markedDates, loading, requestCancel } = useTrainerCalendar();
  const { groups } = useCategoriesRealtime();

  // List kategori untuk dropdown lama
  const trainings = useMemo(() => {
    const names = groups
      .flatMap((g) => g.categories.map((c) => c.name))
      .sort((a, b) => a.localeCompare(b));
    return names.length
      ? names
      : ["Yoga", "HIIT", "Zumba", "Pilates", "Cardio Strength"]; // fallback
  }, [groups]);

  const daysList = [
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
    "Minggu",
  ];

  // Tandai tanggal + highlight selectedDate
  const markedWithSelect = useMemo(() => {
    if (!selectedDate) return markedDates;
    return {
      ...markedDates,
      [selectedDate]: {
        ...(markedDates[selectedDate] || {}),
        selected: true,
        selectedColor: "#C79B44",
      },
    };
  }, [markedDates, selectedDate]);

  const statusGroupForView = (
    r: any,
    baseDate?: string | null
  ): "ongoing" | "upcoming" => {
    const today = todayStr();
    const target = baseDate || today;
    const sessions = (r.sessions || []) as any[];

    // Kalau user pilih tanggal selain hari ini → label selalu UPCOMING
    if (target !== today) {
      return "upcoming";
    }

    // Hari ini: ongoing hanya kalau ADA sesi hari ini yang masih aktif
    const hasActiveToday = sessions.some(
      (s) => s.date === today && isSessionActive(s)
    );

    return hasActiveToday ? "ongoing" : "upcoming";
  };

  const inTimeRange = (hm: string, start: Date, end: Date) => {
    const [h, m] = normalizeHM(hm)
      .split(":")
      .map((n) => parseInt(n, 10));
    const v = h * 60 + m;
    const s = start.getHours() * 60 + start.getMinutes();
    const e = end.getHours() * 60 + end.getMinutes();
    return v >= s && v <= e;
  };

  const nextSessionOf = (r: any, baseDate?: string | null) => {
    const sessions = (r.sessions || []) as Array<{
      date: string;
      time: string;
      status?: string;
    }>;

    // Hanya sesi yang masih aktif (bukan completed/cancelled/cancel_pending)
    const activeSessions = sessions.filter(isSessionActive);

    // Kalau user pilih tanggal di kalender: ambil sesi aktif di tanggal itu
    if (baseDate) {
      const onSelectedDate = activeSessions
        .filter((s) => s.date === baseDate)
        .sort(
          (a, b) =>
            toDateTime(a.date, a.time).getTime() -
            toDateTime(b.date, b.time).getTime()
        );

      if (onSelectedDate[0]) return onSelectedDate[0];
    }

    // Fallback: next active session dari sekarang / hari ini
    const now = new Date();
    const today = todayStr();
    const futureOrToday = activeSessions
      .filter((s) => toDateTime(s.date, s.time) >= now || s.date >= today)
      .sort(
        (a, b) =>
          toDateTime(a.date, a.time).getTime() -
          toDateTime(b.date, b.time).getTime()
      );
    if (futureOrToday[0]) return futureOrToday[0];

    const all = [...activeSessions].sort(
      (a, b) =>
        toDateTime(a.date, a.time).getTime() -
        toDateTime(b.date, b.time).getTime()
    );
    return all[0] || null;
  };

  // ================== Filtering ==================
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    let list = rows.filter((r: any) =>
      ["ongoing", "upcoming"].includes(r.status_group)
    );

    if (selectedDate) {
      list = list.filter((r: any) =>
        (r.sessions || []).some(
          (s: any) => s.date === selectedDate && isSessionActive(s)
        )
      );
    }

    if (selectedTraining) {
      list = list.filter(
        (r: any) =>
          (r.category_name || "").toLowerCase() ===
          selectedTraining.toLowerCase()
      );
    }

    if (selectedDays.length > 0) {
      list = list.filter((r: any) =>
        (r.sessions || []).some((s: any) =>
          selectedDays.includes(dayNameFromYMD(s.date))
        )
      );
    }

    if (startFilterTime || endFilterTime) {
      list = list.filter((r: any) =>
        (r.sessions || []).some((s: any) =>
          inTimeRange(s.time, startFilterTime, endFilterTime)
        )
      );
    }

    if (q) {
      list = list.filter(
        (r: any) =>
          (r.customer_name || "").toLowerCase().includes(q) ||
          (r.category_name || "").toLowerCase().includes(q)
      );
    }

    list = [...list].sort((a: any, b: any) => {
      const na = nextSessionOf(a, selectedDate);
      const nb = nextSessionOf(b, selectedDate);
      if (!na && !nb) return 0;
      if (!na) return 1;
      if (!nb) return -1;
      return (
        toDateTime(na.date, na.time).getTime() -
        toDateTime(nb.date, nb.time).getTime()
      );
    });

    return list;
  }, [
    rows,
    selectedDate,
    selectedTraining,
    selectedDays,
    startFilterTime,
    endFilterTime,
    search,
  ]);

  const selected = useMemo(
    () => filtered.find((r: any) => r.id === selectedBookingId) || null,
    [filtered, selectedBookingId]
  );

  const openDetail = (id: string) => {
    setSelectedBookingId(id);
    setDetailVisible(true);
  };
  const closeDetail = () => {
    setDetailVisible(false);
    setSelectedBookingId(null);
  };

  const toggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };
  const filterInfoText = () => {
    const infos: string[] = [];
    if (startFilterTime.getHours() !== 0 || endFilterTime.getHours() !== 23)
      infos.push(`${timeText(startFilterTime)} - ${timeText(endFilterTime)}`);
    if (selectedTraining) infos.push(selectedTraining);
    if (selectedDays.length > 0) infos.push(selectedDays.join(", "));
    return infos.length > 0 ? infos.join(" • ") : null;
  };
  const resetFilter = () => {
    setSelectedTraining("");
    setSelectedDays([]);
    setStartFilterTime(new Date(2025, 1, 1, 0, 0));
    setEndFilterTime(new Date(2025, 1, 1, 23, 59));
    setShowTimeDropdown(false);
  };

  // ================== Render ==================
  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      style={{ flex: 1, paddingTop: hp(4), paddingHorizontal: wp(5) }}
    >
      <View className="text-center items-center pt-[35px] mb-8">
        <Text className="text-[#E7CA66] text-2xl font-bold">
          Trainer Calendar
        </Text>
      </View>

      <HeaderActions
        backTo="/trainer"
        showChatDot={true}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Search + Filter Button */}
        <View className="flex-row gap-3 mb-5">
          <View className="flex-row flex-1 items-center bg-[#1B1B1B] rounded-xl border border-[#E7CA66]/30 px-4 py-3">
            <MagnifyingGlassIcon color="#E7CA66" size={18} />
            <TextInput
              placeholder="Cari customer / kategori..."
              placeholderTextColor="#888"
              value={search}
              onChangeText={setSearch}
              className="ml-2 flex-1 text-white"
            />
          </View>
          <TouchableOpacity
            onPress={() => setFilterVisible(true)}
            className="bg-[#1B1B1B] w-14 rounded-xl border border-[#E7CA66]/30 items-center justify-center"
          >
            <AdjustmentsHorizontalIcon color="#E7CA66" size={22} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
          {/* Info filter aktif */}
          {filterInfoText() && (
            <View className="bg-[#E7CA66]/10 border border-[#E7CA66]/30 rounded-xl p-3 mb-4">
              <Text className="text-[#E7CA66] text-sm font-semibold">
                Filter Aktif: {filterInfoText()}
              </Text>
            </View>
          )}

          {/* Kalender */}
          <View className="rounded-2xl overflow-hidden border border-[#E7CA66]/20 mb-6">
            <Calendar
              theme={{
                backgroundColor: "#1B1B1B",
                calendarBackground: "#1B1B1B",
                dayTextColor: "#E7CA66",
                monthTextColor: "#C79B44",
                arrowColor: "#E7CA66",
              }}
              onDayPress={(day) => setSelectedDate(day.dateString)}
              markedDates={markedWithSelect as any}
            />
            {selectedDate && (
              <TouchableOpacity
                onPress={() => setSelectedDate(null)}
                activeOpacity={0.8}
                className="p-3 bg-[#E7CA66]/20 items-center"
              >
                <Text className="text-[#E7CA66] font-semibold">
                  Reset Tanggal
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* List booking */}
          <Text className="text-[#E7CA66] mb-3 text-lg font-semibold">
            {selectedDate
              ? `Jadwal — ${selectedDate}`
              : "Semua Jadwal (terdekat)"}
          </Text>

          {loading && (
            <Text className="text-neutral-400 text-xs mb-2">Loading…</Text>
          )}

          {filtered.length > 0 ? (
            filtered.map((r: any) => {
              const viewStatus = statusGroupForView(r, selectedDate);
              const next = nextSessionOf(r, selectedDate);
              return (
                <TouchableOpacity
                  key={r.id}
                  onPress={() => openDetail(r.id)}
                  className="bg-[#1B1B1B] p-5 rounded-2xl border border-[#E7CA66]/20 mb-3"
                  activeOpacity={0.9}
                >
                  <View className="flex-row justify-between items-start">
                    <View className="flex-1 pr-3">
                      <Text
                        className="text-white font-bold text-lg"
                        numberOfLines={1}
                      >
                        {r.customer_name}
                      </Text>
                      <Text
                        className="text-gray-400 text-sm mt-1"
                        numberOfLines={1}
                      >
                        {r.category_name ?? "Personal Coaching"}
                      </Text>
                      <Text className="text-gray-400 text-sm mt-1">
                        {next
                          ? `${next.date} • ${normalizeHM(next.time)}`
                          : "-"}
                      </Text>
                    </View>

                    {/* Badge status */}
                    <View
                      className={`px-3 py-1 rounded-full ${
                        viewStatus === "ongoing"
                          ? "bg-[#22c55e]/15 border border-[#22c55e]/40"
                          : "bg-[#E7CA66]/15 border border-[#E7CA66]/40"
                      }`}
                    >
                      <Text
                        className={`${
                          viewStatus === "ongoing"
                            ? "text-[#22c55e]"
                            : "text-[#E7CA66]"
                        } text-[11px] font-bold`}
                      >
                        {viewStatus.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <Text className="text-gray-400 italic">Tidak ada jadwal.</Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ===== Filter Modal (LAMA, dipertahankan) ===== */}
      <Modal
        visible={filterVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterVisible(false)}
      >
        <View className="flex-1 bg-black/60 justify-end">
          <View className="bg-[#1B1B1B] p-6 rounded-t-3xl border border-[#E7CA66]/20 max-h-[85%]">
            {/* Header */}
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-[#E7CA66] font-bold text-xl">Filter</Text>
              <Pressable onPress={() => setFilterVisible(false)}>
                <XMarkIcon color="#E7CA66" size={26} />
              </Pressable>
            </View>

            <View>
              {/* TIME */}
              <Text className="text-[#E7CA66] font-semibold mb-2">Jam</Text>

              <View className="flex-row gap-3 mb-2">
                <TouchableOpacity
                  onPress={() => {
                    setActiveTimeField("start");
                    setTempHour(startFilterTime.getHours());
                    setTempMinute(
                      Math.round(startFilterTime.getMinutes() / 5) * 5
                    );
                    setShowTimeDropdown(true);
                  }}
                  className="flex-1 bg-[#0D0D0D] p-4 rounded-xl border border-[#E7CA66]/30 flex-row justify-between items-center"
                >
                  <Text className="text-[#E7CA66]">
                    {timeText(startFilterTime)}
                  </Text>
                  <ClockIcon color="#E7CA66" size={20} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setActiveTimeField("end");
                    setTempHour(endFilterTime.getHours());
                    setTempMinute(
                      Math.round(endFilterTime.getMinutes() / 5) * 5
                    );
                    setShowTimeDropdown(true);
                  }}
                  className="flex-1 bg-[#0D0D0D] p-4 rounded-xl border border-[#E7CA66]/30 flex-row justify-between items-center"
                >
                  <Text className="text-[#E7CA66]">
                    {timeText(endFilterTime)}
                  </Text>
                  <ClockIcon color="#E7CA66" size={20} />
                </TouchableOpacity>
              </View>

              {/* Time Dropdown (WHEEL stabil, tanpa kedap-kedip) */}
              {showTimeDropdown && (
                <View className="bg-[#0D0D0D] py-4 rounded-xl border border-[#E7CA66]/30 mb-6">
                  <Text className="text-center text-[#E7CA66] font-bold mb-3">
                    Pilih Jam
                  </Text>

                  {/* Container relatif untuk garis tengah bawaan WheelPicker */}
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <WheelPicker
                      data={Array.from({ length: 24 }, (_, h) => h)}
                      value={tempHour}
                      onChange={setTempHour}
                    />
                    <Text className="text-[#E7CA66] text-3xl px-2">:</Text>
                    <WheelPicker
                      data={[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]}
                      value={tempMinute}
                      onChange={setTempMinute}
                    />
                  </View>

                  <View className="flex-row px-4 mt-4">
                    <TouchableOpacity
                      onPress={() => setShowTimeDropdown(false)}
                      className="flex-1 py-3 bg-[#0D0D0D] rounded-xl border border-[#E7CA66]/40 mr-2"
                    >
                      <Text className="text-center text-[#E7CA66] font-semibold">
                        Batal
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        const base = new Date(
                          activeTimeField === "start"
                            ? startFilterTime
                            : endFilterTime
                        );
                        base.setHours(tempHour);
                        base.setMinutes(tempMinute);
                        base.setSeconds(0);
                        base.setMilliseconds(0);

                        if (activeTimeField === "start")
                          setStartFilterTime(base);
                        else setEndFilterTime(base);

                        setShowTimeDropdown(false);
                      }}
                      className="flex-1 py-3 bg-[#E7CA66] rounded-xl ml-2"
                    >
                      <Text className="text-black text-center font-bold">
                        Simpan
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* CATEGORY (Dropdown lama) */}
              <Text className="text-[#E7CA66] font-semibold mb-2">
                Kategori
              </Text>
              <View className="bg-[#0D0D0D] rounded-xl border border-[#E7CA66]/30 mb-5">
                <TouchableOpacity
                  className="px-4 py-4 flex-row justify-between items-center"
                  onPress={() =>
                    setSelectedTraining(selectedTraining ? "" : "open")
                  }
                >
                  <Text className="text-white">
                    {selectedTraining || "Pilih kategori"}
                  </Text>
                  <ChevronDownIcon color="#E7CA66" size={20} />
                </TouchableOpacity>

                {selectedTraining === "open" && (
                  <View className="border-t border-[#E7CA66]/20">
                    {trainings.map((t, i) => (
                      <TouchableOpacity
                        key={i}
                        onPress={() => setSelectedTraining(t)}
                        className="px-4 py-3"
                      >
                        <Text className="text-white">{t}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* DAY FILTER (chips lama) */}
              <Text className="text-[#E7CA66] font-semibold mb-2">Hari</Text>
              <View className="flex-row flex-wrap gap-2 mb-5">
                {daysList.map((day) => (
                  <TouchableOpacity
                    key={day}
                    onPress={() => toggleDay(day)}
                    className={`px-4 py-2 rounded-xl border ${
                      selectedDays.includes(day)
                        ? "bg-[#E7CA66] border-[#E7CA66]"
                        : "bg-[#0D0D0D] border-[#E7CA66]/30"
                    }`}
                  >
                    <Text
                      className={`text-sm ${
                        selectedDays.includes(day) ? "text-black" : "text-white"
                      }`}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* APPLY */}
            <View className="flex-row gap-3 mt-3">
              <TouchableOpacity
                onPress={resetFilter}
                className="flex-1 py-4 bg-[#0D0D0D] border border-[#E7CA66]/40 rounded-xl"
              >
                <Text className="text-center text-[#E7CA66] font-semibold">
                  Reset
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  // Validasi kecil: start > end -> swap + alert
                  const s =
                    startFilterTime.getHours() * 60 +
                    startFilterTime.getMinutes();
                  const e =
                    endFilterTime.getHours() * 60 + endFilterTime.getMinutes();
                  if (s > e) {
                    const newStart = new Date(endFilterTime);
                    const newEnd = new Date(startFilterTime);
                    setStartFilterTime(newStart);
                    setEndFilterTime(newEnd);
                    Alert.alert(
                      "Rentang Jam Disesuaikan",
                      "Jam mulai lebih besar dari jam akhir, rentang jam dibalik otomatis."
                    );
                  }
                  setFilterVisible(false);
                }}
                className="flex-1 py-4 bg-[#E7CA66] rounded-xl"
              >
                <Text className="text-black font-bold text-center">
                  Terapkan
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===== Detail Modal ===== */}
      <Modal
        visible={detailVisible}
        transparent
        animationType="fade"
        onRequestClose={closeDetail}
      >
        <View className="flex-1 bg-black/60 justify-center items-center px-5">
          <View className="bg-[#1B1B1B] w-full max-w-3xl rounded-2xl p-6 border border-[#E7CA66]/30">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-[#E7CA66] font-semibold text-lg">
                Detail Booking
              </Text>
              <Pressable onPress={closeDetail}>
                <XMarkIcon color="#E7CA66" size={22} />
              </Pressable>
            </View>

            {selected ? (
              <>
                <Text className="text-white text-xl font-bold">
                  {selected.customer_name}
                </Text>
                <Text className="text-gray-400">
                  {selected.category_name ?? "Personal Coaching"}
                </Text>
                <View className="mt-2 self-start">
                  <TouchableOpacity
                    onPress={() => {
                      setTimeout(() => {
                        closeDetail();
                        router.push({
                          pathname: "/customer/profile-preview",
                          params: { customerId: selected.customer_id },
                        });
                      }, 200);
                    }}
                    className="flex-row items-center gap-2 px-3 py-2 rounded-full border border-[#E7CA66]/40 bg-[#E7CA66]/10"
                  >
                    <UserCircleIcon size={18} color="#E7CA66" />
                    <Text className="text-[#E7CA66] font-semibold text-[13px]">
                      Lihat Profil Customer
                    </Text>
                  </TouchableOpacity>
                </View>
                <View className="mt-3">
                  <Text className="text-[#E7CA66] font-semibold mb-1">
                    Jadwal Sesi
                  </Text>
                  {selected.sessions.map((s: any, i: number) => (
                    <Text key={i} className="text-gray-300 text-sm">
                      • {s.date} — {normalizeHM(s.time)}
                    </Text>
                  ))}
                </View>

                {(() => {
                  const vs = statusGroupForView(selected, selectedDate);
                  return (
                    <View
                      className={`self-start mt-3 px-3 py-1 rounded-full ${
                        vs === "ongoing"
                          ? "bg-[#22c55e]/15 border border-[#22c55e]/40"
                          : "bg-[#E7CA66]/15 border border-[#E7CA66]/40"
                      }`}
                    >
                      <Text
                        className={`${
                          vs === "ongoing" ? "text-[#22c55e]" : "text-[#E7CA66]"
                        } text-[11px] font-bold`}
                      >
                        {vs.toUpperCase()}
                      </Text>
                    </View>
                  );
                })()}

                <View className="mt-5 gap-3">
                  {statusGroupForView(selected, selectedDate) ===
                    "upcoming" && (
                    <TouchableOpacity
                      onPress={async () => {
                        const ok = await new Promise<boolean>((resolve) => {
                          Alert.alert(
                            "Request Cancel",
                            "Ajukan pembatalan booking ini? (akan ditinjau admin)",
                            [
                              {
                                text: "Batal",
                                style: "cancel",
                                onPress: () => resolve(false),
                              },
                              {
                                text: "Ajukan",
                                style: "destructive",
                                onPress: () => resolve(true),
                              },
                            ]
                          );
                        });
                        if (!ok) return;

                        const res = await requestCancel(selected.id);
                        if (!res.ok) {
                          Alert.alert(
                            "Gagal",
                            res.error || "Tidak bisa mengajukan pembatalan."
                          );
                        } else {
                          Alert.alert(
                            "Terkirim",
                            "Permintaan pembatalan telah diajukan."
                          );
                          closeDetail();
                        }
                      }}
                      className="py-3 rounded-xl bg-[#E60404]"
                    >
                      <Text className="text-white font-bold text-center">
                        Request Cancel Booking
                      </Text>
                    </TouchableOpacity>
                  )}

                  {statusGroupForView(selected, selectedDate) === "ongoing" && (
                    <TouchableOpacity
                      onPress={() => {
                        const baseDate = selectedDate || todayStr();

                        const sessionsForDay = (selected.sessions || [])
                          .filter(
                            (s: any) =>
                              s.date === baseDate && isSessionActive(s)
                          )
                          .sort(
                            (a: any, b: any) =>
                              toDateTime(a.date, a.time).getTime() -
                              toDateTime(b.date, b.time).getTime()
                          );

                        // fallback: cari sesi aktif pertama di seluruh booking
                        const targetSession =
                          sessionsForDay[0] ||
                          (selected.sessions || []).find((s: any) =>
                            isSessionActive(s)
                          );

                        const startHM = targetSession
                          ? normalizeHM(targetSession.time)
                          : "00:00";

                        const sessionMinutes: number =
                          selected.service_category_session_minutes ?? 60;

                        let endHM = startHM;
                        if (targetSession) {
                          const dt = toDateTime(
                            targetSession.date,
                            targetSession.time
                          );
                          dt.setMinutes(dt.getMinutes() + sessionMinutes);
                          endHM = timeText(dt);
                        }

                        const finalDate = targetSession?.date || baseDate;
                        const day = dayNameFromYMD(finalDate);

                        closeDetail();
                        setTimeout(() => {
                          router.push({
                            pathname: "/trainer/TrainingFinish",
                            params: {
                              bookingId: selected.id,
                              customerName: selected.customer_name,
                              category:
                                selected.category_name ?? "Personal Coaching",
                              date: finalDate,
                              startHour: startHM,
                              endHour: endHM,
                              day,
                              session: targetSession
                                ? `Sesi ${
                                    (selected.sessions || []).indexOf(
                                      targetSession
                                    ) + 1
                                  }`
                                : undefined,
                            },
                          });
                        }, 200);
                      }}
                      className="py-3 rounded-xl bg-[#E7CA66]"
                    >
                      <Text className="text-black font-bold text-center">
                        Selesaikan Pelatihan
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            ) : (
              <Text className="text-neutral-400">Memuat…</Text>
            )}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
};

export default TrainerCalendar;
