// app/trainer/timetrainer/index.tsx
import React, { useMemo, useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  useWindowDimensions,
  FlatList,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import {
  TrashIcon,
  PencilIcon,
  ChevronDownIcon,
} from "react-native-heroicons/solid";
import HeaderActions from "@components/ui/BackChatHeader";
import { supabase } from "@lib/supabase";

import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";
import {
  useTrainerAvailabilityRealtime,
  type AvailabilityRow,
} from "@hooks/useTrainerAvailabilityRealtime";
import { router } from "expo-router";

const daysList = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];
const dayLabelToInt = (d: string) => daysList.indexOf(d) + 1; // 1..7
const dayIntToLabel = (i: number) => daysList[i - 1]; // 1..7
const toHHMM = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;

type CategoryOption = {
  id: string; // service_category_id
  label: string; // nama kategori
};

type OpenWork = {
  id: string;
  serviceCategoryId: string | null;
  categoryLabel: string;
  days: string[];
  start: string;
  end: string;
  bookingTypes: string[];
};

const TrainerAvailabilityScreen: React.FC = () => {
  // ====== Auth & hooks ======
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => setAuthUserId(user?.id ?? null));
  }, []);

  const {
    items: specs,
    loading: specsLoading,
  } = useSpecializationsRealtime(authUserId ?? undefined);

  const {
    items: availabilityItems,
    loading: availLoading,
    upsert,
    remove,
  } = useTrainerAvailabilityRealtime(authUserId ?? undefined);

  // ====== Kategori dari spesialisasi (Verified + punya service_category_id) ======
  const categoryOptions: CategoryOption[] = useMemo(() => {
    const map = new Map<string, string>();

    (specs ?? []).forEach((s: any) => {
      // sesuaikan dengan struktur useSpecializationsRealtime kamu:
      const status = s.status;
      const serviceCategoryId =
        s.service_category_id ??
        s.serviceCategoryId ??
        s.category_id ??
        null;
      const label =
        s.category_name ?? s.service_category_name ?? s.name ?? null;

      if (
        status === "Verified" &&
        serviceCategoryId &&
        typeof label === "string"
      ) {
        if (!map.has(serviceCategoryId)) {
          map.set(serviceCategoryId, label);
        }
      }
    });

    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [specs]);

  const categoryLabelMap = useMemo(() => {
    const m = new Map<string, string>();
    categoryOptions.forEach((c) => m.set(c.id, c.label));
    return m;
  }, [categoryOptions]);

  // Map DB availability → UI list
  const openWorks: OpenWork[] = useMemo(
    () =>
      (availabilityItems || []).map((row: AvailabilityRow) => {
        const scId = row.service_category_id ?? null;
        const label = scId
          ? categoryLabelMap.get(scId) ?? "Kategori tidak tersedia"
          : "Tanpa kategori";
        return {
          id: row.id,
          serviceCategoryId: scId,
          categoryLabel: label,
          days: (row.days || []).map(dayIntToLabel),
          start: String(row.start_time).slice(0, 5),
          end: String(row.end_time).slice(0, 5),
          bookingTypes: Array.isArray(row.booking_types)
            ? row.booking_types
            : [],                                // <-- BARU
        };
      }),
    [availabilityItems, categoryLabelMap]
  );

  const [selectedBookings, setSelectedBookings] = useState<string[]>([]);

  const bookingTypes = ["Single", "Couple", "Group", "Corporate"];
  // ====== Form states ======
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [selectedCategoryLabel, setSelectedCategoryLabel] =
    useState<string>("");
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState(() => {
    const d = new Date();
    d.setHours(8, 0, 0, 0);
    return d;
  });
  const [endTime, setEndTime] = useState(() => {
    const d = new Date();
    d.setHours(17, 0, 0, 0);
    return d;
  });
  const [showCategoryList, setShowCategoryList] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // ====== Time picker kustom (wheel) ======
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [tempTime, setTempTime] = useState(new Date());
  const [activeTarget, setActiveTarget] = useState<"start" | "end">("start");

  const { width, height } = useWindowDimensions();
  const modalWidth = Math.min(520, width - 24);
  const wheelHeight = Math.min(320, Math.max(220, Math.floor(height * 0.35)));
  const itemHeight = 44;
  const HOURS = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const MINUTES = useMemo(
    () => [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55],
    []
  );

  const hourRef = useRef<FlatList<number>>(null);
  const minuteRef = useRef<FlatList<number>>(null);

  const [hourIdx, setHourIdx] = useState<number>(tempTime.getHours());
  const [minuteIdx, setMinuteIdx] = useState<number>(
    Math.max(0, MINUTES.indexOf(tempTime.getMinutes()))
  );

  const clamp = (n: number, lo: number, hi: number) =>
    Math.min(Math.max(n, lo), hi);
  const offsetToIdx = (offsetY: number) => Math.round(offsetY / itemHeight);

  const onHourSnap = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      HOURS.length - 1
    );
    setHourIdx(idx);
    const h = HOURS[idx];
    const d = new Date(tempTime);
    d.setHours(h);
    setTempTime(d);
  };

  const onMinuteSnap = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      MINUTES.length - 1
    );
    setMinuteIdx(idx);
    const m = MINUTES[idx];
    const d = new Date(tempTime);
    d.setMinutes(m);
    setTempTime(d);
  };

  const onHourScroll = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      HOURS.length - 1
    );
    setHourIdx(idx);
  };

  const onMinuteScroll = (e: any) => {
    const idx = clamp(
      offsetToIdx(e.nativeEvent.contentOffset.y),
      0,
      MINUTES.length - 1
    );
    setMinuteIdx(idx);
  };

  const renderWheelItem = (value: number, selected: boolean) => (
    <View style={{ height: itemHeight, justifyContent: "center" }}>
      <Text
        className={`text-center text-xl ${selected ? "text-[#E7CA66] font-bold" : "text-white/60"
          }`}
      >
        {String(value).padStart(2, "0")}
      </Text>
    </View>
  );

  const toggleDay = (day: string) =>
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );

  const resetForm = () => {
    setSelectedCategoryId(null);
    setSelectedCategoryLabel("");
    setSelectedDays([]);
    const s = new Date();
    s.setHours(8, 0, 0, 0);
    const e = new Date();
    e.setHours(17, 0, 0, 0);
    setStartTime(s);
    setEndTime(e);
    setEditingId(null);
    setSelectedBookings([]);
  };

  const handleSave = async () => {
    if (!authUserId) {
      Alert.alert("Error", "Silakan login ulang.");
      return;
    }
    if (!selectedCategoryId) {
      Alert.alert("Peringatan", "Pilih kategori layanan terlebih dahulu.");
      return;
    }
    if (selectedDays.length === 0) {
      Alert.alert("Peringatan", "Pilih minimal 1 hari.");
      return;
    }

    console.log(selectedBookings);

    if (selectedBookings.length === 0) {
      Alert.alert("Peringatan", "Pilih minimal 1 tipe booking.");
      return;
    }


    const start = toHHMM(startTime) + ":00";
    const end = toHHMM(endTime) + ":00";

    const toMin = (d: Date) => d.getHours() * 60 + d.getMinutes();
    const dur = toMin(endTime) - toMin(startTime);

    if (dur <= 0) {
      Alert.alert(
        "Waktu tidak valid",
        "Jam selesai harus lebih besar dari jam mulai."
      );
      return;
    }

    if (dur < 30) {
      Alert.alert("Terlalu pendek", "Durasi minimal 30 menit.");
      return;
    }

    try {
      await upsert({
        id: editingId ?? undefined,
        trainer_id: authUserId,
        service_category_id: selectedCategoryId,
        days: selectedDays.map(dayLabelToInt),
        start_time: start,
        end_time: end,
        booking_types: selectedBookings,
      });

      resetForm();
      Alert.alert(
        "Berhasil",
        `Jadwal ${editingId ? "diperbarui" : "disimpan"}!`
      );
    } catch (e) {
      logErrorToServer({
        error: e,
        tag: "TrainerAvailabilityScreen:handleSave"
      })
      Alert.alert("Error", "Gagal menyimpan jadwal.");
    }
  };

  const handleEdit = (item: OpenWork) => {
    setSelectedCategoryId(item.serviceCategoryId);
    setSelectedCategoryLabel(item.categoryLabel);
    setSelectedDays(item.days);

    const [sh, sm] = item.start.split(":").map(Number);
    const [eh, em] = item.end.split(":").map(Number);
    const s = new Date();
    s.setHours(sh, sm, 0, 0);
    const e = new Date();
    e.setHours(eh, em, 0, 0);
    setStartTime(s);
    setEndTime(e);
    setActiveTarget("start");
    setEditingId(item.id);
    setSelectedBookings(item.bookingTypes || []);
  };

  const handleDelete = (id: string) => {
    Alert.alert("Hapus Jadwal", "Yakin ingin menghapus?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          try {
            await remove(id);
          } catch (e) {
            logErrorToServer({
              error: e,
              tag: "TrainerAvailabilityScreen:handleDelete(gagal menghapus jadwal)"
            })
            Alert.alert("Error", "Gagal menghapus jadwal.");
          }
        },
      },
    ]);
  };

  useEffect(() => {
    if (!showCustomPicker) return;
    const hh = tempTime.getHours();
    const mmIdx = Math.max(0, MINUTES.indexOf(tempTime.getMinutes()));
    setHourIdx(hh);
    setMinuteIdx(mmIdx);
    requestAnimationFrame(() => {
      hourRef.current?.scrollToOffset({
        offset: itemHeight * hh,
        animated: false,
      });
      minuteRef.current?.scrollToOffset({
        offset: itemHeight * mmIdx,
        animated: false,
      });
    });
  }, [showCustomPicker, MINUTES, tempTime]);

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      style={{ flex: 1, paddingTop: hp(5), paddingHorizontal: wp(5) }}
    >
      <HeaderActions
        backTo="/trainer"
        showChatDot={true}
        onPressChat={() => router.push("/trainer/message/TrainerChatList")}
      />
      <Text className="text-center text-[#E7CA66] font-bold text-3xl mb-6 pt-[28px] tracking-wide">
        Trainer Availability
      </Text>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
        scrollEnabled={!showCustomPicker}
      >
        <View className="bg-[#1C1B1B]/80 p-5 rounded-2xl mb-6 border border-[#E7CA66]/20 shadow-2xl">
          {/* CATEGORY (from hook) */}
          <Text className="text-[#E7CA66] mb-2 font-semibold text-lg">
            Pilih Kategori Layanan
          </Text>

          <TouchableOpacity
            onPress={() => setShowCategoryList((s) => !s)}
            className="bg-[#0D0D0D] px-4 py-3 rounded-xl flex-row justify-between items-center border border-[#E7CA66]/30"
            disabled={specsLoading}
          >
            <Text className="text-white text-base">
              {selectedCategoryLabel ||
                (specsLoading
                  ? "Memuat kategori..."
                  : "Pilih kategori pelatihan")}
            </Text>
            <ChevronDownIcon color="#E7CA66" size={22} />
          </TouchableOpacity>

          {showCategoryList && (
            <View className="bg-[#1C1B1B] border border-[#E7CA66]/30 rounded-xl mt-2">
              {categoryOptions.length === 0 ? (
                <View className="px-4 py-3">
                  <Text className="text-neutral-400 text-sm">
                    Belum ada kategori terverifikasi.
                  </Text>
                </View>
              ) : (
                categoryOptions.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => {
                      setSelectedCategoryId(c.id);
                      setSelectedCategoryLabel(c.label);
                      setShowCategoryList(false);
                    }}
                    className="px-4 py-3 border-b border-[#E7CA66]/10"
                  >
                    <Text className="text-white text-base">{c.label}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
          {/* BOOKING TYPES */}
          <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">
            Tipe Booking yang Dibuka
          </Text>

          <View className="flex-row flex-wrap gap-2">
            {bookingTypes.map((type) => {
              const active = selectedBookings.includes(type);
              return (
                <TouchableOpacity
                  key={type}
                  onPress={() =>
                    setSelectedBookings((prev) =>
                      prev.includes(type)
                        ? prev.filter((t) => t !== type)
                        : [...prev, type]
                    )
                  }
                  className={`px-4 py-2 rounded-full border ${active
                    ? "bg-[#E7CA66] border-[#E7CA66]"
                    : "bg-[#0D0D0D] border-[#E7CA66]/20"
                    }`}
                >
                  <Text
                    className={`font-semibold ${active ? "text-black" : "text-[#E7CA66]"
                      }`}
                  >
                    {type}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* DAYS MULTI SELECT */}
          <Text className="text-[#E7CA66] mt-4 mb-2 font-semibold text-lg">
            Pilih Hari
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {daysList.map((day) => {
              const active = selectedDays.includes(day);
              return (
                <TouchableOpacity
                  key={day}
                  onPress={() => toggleDay(day)}
                  className={`px-4 py-2 rounded-full border ${active
                    ? "bg-[#E7CA66] border-[#E7CA66]"
                    : "bg-[#0D0D0D] border-[#E7CA66]/20"
                    }`}
                >
                  <Text
                    className={`font-semibold ${active ? "text-black" : "text-[#E7CA66]"
                      }`}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* TIME RANGE */}
          <Text className="text-[#E7CA66] mt-6 mb-2 font-semibold text-lg">
            Rentang Waktu
          </Text>

          <View className="flex-row justify-between mt-2">
            {/* START */}
            <TouchableOpacity
              onPress={() => {
                setActiveTarget("start");
                setTempTime(startTime);
                setShowCustomPicker(true);
              }}
              className="flex-1 bg-[#0D0D0D] rounded-2xl py-4 mr-2 border border-[#E7CA66]/30 items-center"
              activeOpacity={0.8}
            >
              <Text className="text-neutral-300 text-[11px]">Mulai</Text>
              <Text className="text-[#E7CA66] text-lg font-semibold">
                {toHHMM(startTime)}
              </Text>
            </TouchableOpacity>

            {/* END */}
            <TouchableOpacity
              onPress={() => {
                setActiveTarget("end");
                setTempTime(endTime);
                setShowCustomPicker(true);
              }}
              className="flex-1 bg-[#0D0D0D] rounded-2xl py-4 ml-2 border border-[#E7CA66]/30 items-center"
              activeOpacity={0.8}
            >
              <Text className="text-neutral-300 text-[11px]">Selesai</Text>
              <Text className="text-[#E7CA66] text-lg font-semibold">
                {toHHMM(endTime)}
              </Text>
            </TouchableOpacity>
          </View>

          {/* MODAL TIME PICKER */}
          <Modal
            visible={showCustomPicker}
            transparent
            animationType="fade"
            statusBarTranslucent
          >
            <View className="flex-1 bg-black/70 justify-center items-center px-3">
              <View
                className="bg-[#1C1B1B] rounded-2xl border border-[#E7CA66]/20"
                style={{ width: modalWidth, padding: 16 }}
              >
                <Text className="text-[#E7CA66] text-center font-bold text-2xl mb-3">
                  {activeTarget === "start"
                    ? "Pilih Jam Mulai"
                    : "Pilih Jam Selesai"}
                </Text>

                <View style={{ alignItems: "center" }}>
                  <View
                    style={{
                      position: "absolute",
                      top: (wheelHeight - itemHeight) / 2,
                      width: modalWidth - 32,
                      height: itemHeight,
                      borderTopWidth: 1,
                      borderBottomWidth: 1,
                      borderColor: "rgba(231,202,102,0.25)",
                      zIndex: 1,
                    }}
                  />
                </View>

                <View className="flex-row justify-center items-center">
                  {/* Hour wheel */}
                  <FlatList
                    ref={hourRef}
                    data={HOURS}
                    keyExtractor={(v) => `h-${v}`}
                    showsVerticalScrollIndicator={false}
                    style={{ height: wheelHeight, width: 80 }}
                    contentContainerStyle={{
                      paddingTop: (wheelHeight - itemHeight) / 2,
                      paddingBottom: (wheelHeight - itemHeight) / 2,
                    }}
                    getItemLayout={(_, index) => ({
                      length: itemHeight,
                      offset: itemHeight * index,
                      index,
                    })}
                    snapToInterval={itemHeight}
                    decelerationRate="fast"
                    onScroll={onHourScroll}
                    onMomentumScrollEnd={onHourSnap}
                    scrollEventThrottle={16}
                    nestedScrollEnabled
                    renderItem={({ item, index }) =>
                      renderWheelItem(item, index === hourIdx)
                    }
                  />

                  <Text className="text-[#E7CA66] text-3xl mx-3 font-bold">
                    :
                  </Text>

                  {/* Minute wheel */}
                  <FlatList
                    ref={minuteRef}
                    data={MINUTES}
                    keyExtractor={(v) => `m-${v}`}
                    showsVerticalScrollIndicator={false}
                    style={{ height: wheelHeight, width: 80 }}
                    contentContainerStyle={{
                      paddingTop: (wheelHeight - itemHeight) / 2,
                      paddingBottom: (wheelHeight - itemHeight) / 2,
                    }}
                    getItemLayout={(_, index) => ({
                      length: itemHeight,
                      offset: itemHeight * index,
                      index,
                    })}
                    snapToInterval={itemHeight}
                    decelerationRate="fast"
                    onScroll={onMinuteScroll}
                    onMomentumScrollEnd={onMinuteSnap}
                    scrollEventThrottle={16}
                    nestedScrollEnabled
                    renderItem={({ item, index }) =>
                      renderWheelItem(item, index === minuteIdx)
                    }
                  />
                </View>

                {/* tombol */}
                <View className="flex-row mt-5">
                  <TouchableOpacity
                    onPress={() => setShowCustomPicker(false)}
                    className="flex-1 py-3 rounded-xl border border-[#E7CA66]/40 mr-2 bg-[#0D0D0D]"
                  >
                    <Text className="text-center text-[#E7CA66] font-semibold">
                      Batal
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      if (activeTarget === "start") setStartTime(tempTime);
                      else setEndTime(tempTime);
                      setShowCustomPicker(false);
                    }}
                    className="flex-1 py-3 rounded-xl bg-[#E7CA66] ml-2"
                  >
                    <Text className="text-center text-black font-bold">
                      Simpan
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          {/* SAVE BUTTON */}
          <TouchableOpacity onPress={handleSave} className="mt-7">
            <LinearGradient
              colors={["#E7CA66", "#C3923A", "#B8860B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 9999,
                paddingVertical: 14,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text className="text-black font-bold text-lg tracking-wide">
                {editingId ? "Perbarui Jadwal" : "Simpan Jadwal"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* LIST SECTION */}
        <Text className="text-[#E7CA66] font-semibold text-xl mb-3">
          Jadwal Anda
        </Text>

        {availLoading ? (
          <Text className="text-gray-400 text-center mt-4">
            Memuat jadwal…
          </Text>
        ) : openWorks.length === 0 ? (
          <Text className="text-gray-400 text-center mt-4">
            Belum ada jadwal.
          </Text>
        ) : (
          openWorks.map((item) => (
            <View
              key={item.id}
              className="bg-[#1C1B1B] border border-[#E7CA66]/20 p-5 rounded-2xl mb-4 shadow-xl"
            >
              <View className="flex-row justify-between items-start">
                <View className="flex-1">
                  <Text className="text-[#E7CA66] font-bold text-lg">
                    {item.categoryLabel}
                  </Text>
                  <Text className="text-gray-300 mt-1 text-sm">
                    Hari:{" "}
                    {item.days?.length ? item.days.join(", ") : "-"}
                  </Text>
                  <Text className="text-gray-300 text-sm mt-1">
                    Jam: {item.start} - {item.end}
                  </Text>
                  <Text className="text-gray-300 text-sm mt-1">
                    Tipe Booking:{" "}
                    {item.bookingTypes?.length ? item.bookingTypes.join(", ") : "-"}
                  </Text>
                </View>
                <View className="flex-row gap-5">
                  <TouchableOpacity onPress={() => handleEdit(item)}>
                    <PencilIcon color="#C79B44" size={wp(6)} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(item.id)}>
                    <TrashIcon color="#B8860B" size={wp(6)} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </LinearGradient>
  );
};

export default TrainerAvailabilityScreen;
