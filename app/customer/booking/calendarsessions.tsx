// app/customer/booking/calendarsessions.tsx
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Alert, Animated, Platform,
  Modal,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Calendar } from "react-native-calendars";
import DateTimePicker from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  PencilIcon, TrashIcon, PlusCircleIcon, CalendarDaysIcon, ClockIcon, CheckCircleIcon, ChevronDownIcon,
} from "react-native-heroicons/solid";
import { RESCHEDULE_SESSIONS_KEY, BOOKING_SESSIONS_KEY } from "@lib/bookingStorageKeys";
import { supabase } from "@lib/supabase";
import { useTrainerAvailabilityRealtime } from "@hooks/useTrainerAvailabilityRealtime";

// === Konstanta baru ===
const ROLLING_DAYS = 90;       // disable tanggal di luar 90 hari ke depan
const MIN_LEAD_HOURS = 2;      // lead time minimal
const DEFAULT_SLOT_MIN = 60;   // fallback slot

// Opsional: durasi per kategori (kalau tabel availability tidak punya duration_minutes)
const CATEGORY_SLOT_MIN: Record<string, number> = {
  // "Yoga & Flexibility": 90,
  // "Strength & Conditioning": 60,
  // ...
};

type Session = {
  date: string; // YYYY-MM-DD
  time: string; // "HH:MM" atau "HH:MM AM/PM"
};

// Perluas type hook agar mendukung duration_minutes (opsional, aman bila kolom belum ada)
type Avail = ReturnType<typeof useTrainerAvailabilityRealtime>["items"][number] & {
  duration_minutes?: number | null;
};

export default function CalendarSessionScreen() {
  const router = useRouter();
  const { mode, trainerId, category, bookingId, originalCount: originalCountParam } = useLocalSearchParams<{ mode?: string; trainerId?: string; category?: string; bookingId?: string; originalCount?: string }>();
  const [maxReschedSessions, setMaxReschedSessions] = useState<number | null>(null);

  const STORAGE_KEY = mode === "reschedule" ? RESCHEDULE_SESSIONS_KEY : BOOKING_SESSIONS_KEY;

  const [markedDates, setMarkedDates] = useState<Record<string, any>>({});
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<Date>(new Date());
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [busyTimes, setBusyTimes] = useState<string[]>([]);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [disabledMap, setDisabledMap] = useState<Record<string, { disabled: boolean; disableTouchEvent: boolean }>>({});
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const { items: rawAvailability } = useTrainerAvailabilityRealtime(trainerId || undefined);
  const availability = rawAvailability as Avail[];

  // ==== Helpers tanggal & waktu
  const toISODate = (input: string) => (/^\d{4}-\d{2}-\d{2}$/.test(input) ? input : (d => isNaN(d.getTime()) ? input : d.toISOString().split("T")[0])(new Date(input)));
  const dayOfWeekNumber = (iso: string) => { const js = new Date(iso + "T00:00:00").getDay(); return js === 0 ? 7 : js; };
  const hmFromDate = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }).padStart(5, "0");
  const parseHM = (s: string): { h: number; m: number } => {
    if (!s) return { h: 0, m: 0 };
    const up = s.trim().toUpperCase();
    if (up.endsWith("AM") || up.endsWith("PM")) {
      const [hm, ap] = up.split(" ");
      const [hStr, mStr] = hm.split(":"); let h = parseInt(hStr || "0", 10); const m = parseInt(mStr || "0", 10);
      if (ap === "PM" && h < 12) h += 12; if (ap === "AM" && h === 12) h = 0; return { h, m };
    }
    const [hStr, mStr] = s.split(":"); return { h: parseInt(hStr || "0", 10), m: parseInt((mStr || "0").slice(0, 2), 10) };
  };
  const addMinutesHM = (hm: string, minutes: number) => { const { h, m } = parseHM(hm); const d = new Date(); d.setHours(h, m, 0, 0); d.setMinutes(d.getMinutes() + minutes); return hmFromDate(d); };
  const compareHM = (a: string, b: string) => { const A = parseHM(a), B = parseHM(b); return A.h !== B.h ? A.h - B.h : A.m - B.m; };
  const normalizeHM = (s?: string | null) => { if (!s) return null; const { h, m } = parseHM(s); const d = new Date(); d.setHours(h, m, 0, 0); return hmFromDate(d); };

  // Durasi slot efektif (per window → per kategori → default)
  const slotMinutesFor = (w?: Avail) => w?.duration_minutes || (category ? CATEGORY_SLOT_MIN[category] : undefined) || DEFAULT_SLOT_MIN;

  // Build slot dari satu window
  const buildSlots = (start: string, end: string, stepMin: number) => {
    const s = start.slice(0, 5), e = end.slice(0, 5);
    const out: string[] = []; let cur = s;
    while (compareHM(addMinutesHM(cur, stepMin), e) <= 0) { out.push(cur); cur = addMinutesHM(cur, stepMin); }
    return out;
  };

  // Mark tanggal yang sudah dipilih user (dot)
  const markDatesFromSessions = (list: Session[]) => {
    const m: Record<string, any> = {};
    list.forEach((s) => {
      const d = toISODate(s.date);
      m[d] = { ...(m[d] || {}), marked: true, dotColor: "#E7CA66", customStyles: { container: { backgroundColor: "#1B1B1B" }, text: { color: "#E7CA66", fontWeight: "600" } } };
    });
    setMarkedDates(m);
  };

  // ==== Load draft session
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 700, useNativeDriver: true }).start();
    (async () => {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) { const parsed: Session[] = JSON.parse(raw); setSessions(parsed); markDatesFromSessions(parsed); }
      else { setSessions([]); setMarkedDates({}); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [STORAGE_KEY]);

  // ==== Disable hari tanpa availability (rolling 90 hari)
  useEffect(() => {
    if (!trainerId || availability.length === 0) { setDisabledMap({}); return; }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const out: Record<string, { disabled: boolean; disableTouchEvent: boolean }> = {};
    for (let i = 0; i <= ROLLING_DAYS; i++) {
      const d = new Date(today); d.setDate(today.getDate() + i);
      const iso = d.toISOString().split("T")[0];
      const dow = dayOfWeekNumber(iso);
      const has = availability.some((row) => (row.days || []).includes(dow) && (!category || String(row.category || "").toLowerCase() === String(category).toLowerCase()));
      if (!has) out[iso] = { disabled: true, disableTouchEvent: true };
    }
    setDisabledMap(out);
  }, [trainerId, availability, category]);

  useEffect(() => {
    if (mode !== "reschedule") {
      setMaxReschedSessions(null); // tidak dibatasi untuk booking baru
      return;
    }

    // 1) kalau sudah dikirim via params, pakai itu
    const fromParam = Number(originalCountParam);
    if (!Number.isNaN(fromParam) && fromParam > 0) {
      setMaxReschedSessions(fromParam);
      return;
    }

    // 2) fallback: ambil dari DB
    const loadOriginal = async () => {
      if (!bookingId) return;
      const { data, error } = await supabase
        .from("bookings")
        .select("id, sessions")
        .eq("id", bookingId)
        .maybeSingle();

      if (!error && data) {
        const count = Array.isArray(data.sessions) ? data.sessions.length : 1;
        setMaxReschedSessions(Math.max(1, count));
      } else {
        setMaxReschedSessions(1); // fallback aman
      }
    };
    loadOriginal();
  }, [mode, bookingId, originalCountParam]);

  // ==== Ambil booking lain yang bentrok pada selectedDate
  useEffect(() => {
    const fetchBusy = async () => {
      if (!trainerId || !selectedDate) { setBusyTimes([]); return; }
      const { data, error } = await supabase
        .from("bookings")
        .select("id, sessions, status")
        .eq("trainer_id", trainerId)
        .in("status", ["paid", "pending_payment", "cod_pending", "ongoing"]);
      if (error) { console.error(error); setBusyTimes([]); return; }

      const times: string[] = [];
      (data || []).forEach((b: any) => {
        if (bookingId && b.id === bookingId) return; // jangan blokir diri sendiri saat reschedule
        const ss: { date: string; time: string }[] = Array.isArray(b.sessions) ? b.sessions : [];
        ss.forEach((s) => {
          if (toISODate(s.date) === selectedDate) {
            const t = normalizeHM(s.time);
            if (t) times.push(t);
          }
        });
      });

      // hindari juga tabrakan dengan draft lokal selain yang sedang diedit
      sessions.forEach((s, idx) => {
        if (toISODate(s.date) === selectedDate && editingIndex !== idx) {
          const t = normalizeHM(s.time);
          if (t) times.push(t);
        }
      });

      setBusyTimes(Array.from(new Set(times)).sort(compareHM));
    };
    fetchBusy();
  }, [trainerId, selectedDate, sessions, bookingId, editingIndex]);

  // ==== Hitung slot tersedia (availability + busyTimes) + validasi lead time
  useEffect(() => {
    if (!selectedDate) { setAvailableSlots([]); return; }
    const dow = dayOfWeekNumber(selectedDate);

    // windows sesuai hari & kategori
    const windows = availability.filter((row) => (row.days || []).includes(dow) && (!category || String(row.category || "").toLowerCase() === String(category).toLowerCase()));

    // buat semua slot (gabung semua window, step per window)
    let all = windows.flatMap((w) => buildSlots(w.start_time, w.end_time, slotMinutesFor(w)));

    // filter busy
    all = all.filter((hm) => !busyTimes.includes(hm));

    // filter lead-time (>= 2 jam dari sekarang)
    const now = new Date();
    const slotsLeadOk = all.filter((hm) => {
      const { h, m } = parseHM(hm);
      const dt = new Date(`${selectedDate}T00:00:00`);
      dt.setHours(h, m, 0, 0);
      const diffH = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
      return diffH >= MIN_LEAD_HOURS;
    });

    setAvailableSlots(Array.from(new Set(slotsLeadOk)).sort(compareHM));
  }, [selectedDate, availability, busyTimes, category]);

  // ==== UI handlers
  const handleDayPress = (day: any) => {
    const iso = day.dateString as string;
    if (disabledMap[iso]?.disabled) {
      Alert.alert("Tidak tersedia", "Coach tidak memiliki slot pada tanggal ini.");
      return;
    }
    setSelectedDate(iso);
  };

  const addOrEditSession = () => {
    if (!selectedDate) { Alert.alert("Peringatan", "Pilih tanggal terlebih dahulu!"); return; }

    // validasi slot tersedia & lead time
    const pickedHM = hmFromDate(selectedTime);
    if (!availableSlots.includes(pickedHM)) {
      Alert.alert("Tidak tersedia", "Jam ini tidak tersedia (di luar ketersediaan, tabrakan, atau kurang dari lead time). Pilih jam lain.");
      return;
    }

    // 🔒 Batas jumlah sesi saat RESCHEDULE
    if (mode === "reschedule" && maxReschedSessions !== null) {
      // Kalau lagi edit, tidak menambah total. Kalau tambah baru, cek limit.
      const isAdding = editingIndex === null;
      if (isAdding && sessions.length >= maxReschedSessions) {
        Alert.alert(
          "Batas sesi tercapai",
          `Kamu hanya boleh memilih hingga ${maxReschedSessions} sesi sesuai jumlah sesi awal.`
        );
        return;
      }
    }

    const newSession: Session = { date: selectedDate, time: pickedHM };

    let updated: Session[];
    if (editingIndex !== null) {
      updated = [...sessions];
      updated[editingIndex] = newSession;
    } else {
      updated = [...sessions, newSession];
    }
    setEditingIndex(null);
    setSessions(updated);
    markDatesFromSessions(updated);
    setSelectedDate("");
    Alert.alert("Sesi Disimpan", "Sesi latihan telah ditambahkan!");
  };

  const editSession = (i: number) => {
    const s = sessions[i];
    setSelectedDate(toISODate(s.date));
    const { h, m } = parseHM(s.time);
    const d = new Date(); d.setHours(h, m, 0, 0);
    setSelectedTime(d); setEditingIndex(i);
  };

  const deleteSession = (i: number) => {
    Alert.alert("Hapus Sesi", "Yakin hapus sesi ini?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus", style: "destructive", onPress: () => {
          const updated = sessions.filter((_, idx) => idx !== i);
          setSessions(updated); markDatesFromSessions(updated);
        }
      },
    ]);
  };

  const saveSessions = async () => {
    if (sessions.length === 0) { Alert.alert("Peringatan", "Tambahkan minimal satu sesi latihan!"); return; }
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    Alert.alert(
      "Berhasil",
      mode === "reschedule" ? "Jadwal reschedule tersimpan. Lanjutkan 'Confirm Reschedule' di halaman sebelumnya." : "Semua sesi berhasil disimpan!",
      [{ text: "OK", onPress: () => router.back() }]
    );
  };

  // Chip slot
  const SlotChips: React.FC = () => {
    if (!selectedDate) return null;
    return (
      <View className="mt-3 flex-row flex-wrap">
        {availableSlots.length === 0 ? (
          <Text className="text-neutral-400 text-xs">Tidak ada jam tersedia pada tanggal ini.</Text>
        ) : (
          availableSlots.map((hm) => {
            const picked = hmFromDate(selectedTime) === hm;
            return (
              <TouchableOpacity
                key={hm}
                onPress={() => { const { h, m } = parseHM(hm); const d = new Date(); d.setHours(h, m, 0, 0); setSelectedTime(d); }}
                className={`px-3 py-2 mr-2 mb-2 rounded-full border ${picked ? "bg-[#E7CA66] border-[#E7CA66]" : "bg-[#1B1B1B] border-[#E7CA66]/30"}`}
              >
                <Text className={picked ? "text-black font-semibold" : "text-[#E7CA66]"}>{hm}</Text>
              </TouchableOpacity>
            );
          })
        )}
      </View>
    );
  };

  const reachedLimit =
    mode === "reschedule" &&
    maxReschedSessions !== null &&
    editingIndex === null &&
    sessions.length >= maxReschedSessions;

  // === Render
  return (
    <LinearGradient colors={["#000000", "#121212", "#0A0A0A"]} style={{ flex: 1 }}>
      <ScrollView className="flex-1 p-5">
        <Animated.View style={{ opacity: fadeAnim }}>
          {/* Header */}
          <View className="items-center mb-6 mt-8">
            <CalendarDaysIcon color="#E7CA66" size={38} />
            <Text className="text-[#E7CA66] text-2xl font-bold mt-2">
              {mode === "reschedule" ? "Reschedule Jadwal" : "Atur Jadwal Latihan"}
            </Text>
            <Text className="text-neutral-400 text-sm mt-1">Pilih tanggal & jam yang tersedia sesuai jadwal coach</Text>
          </View>

          {/* Kalender */}
          <View className="rounded-2xl overflow-hidden border border-[#E7CA66]/40 mb-6">
            <Calendar
              onDayPress={handleDayPress}
              markingType="custom"
              markedDates={{
                ...disabledMap,     // 🔒 hari tanpa availability → disabled
                ...markedDates,     // dot utk sesi yang sudah dipilih
                ...(selectedDate ? {
                  [selectedDate]: {
                    ...(disabledMap[selectedDate] || {}),
                    selected: true,
                    customStyles: { container: { backgroundColor: "#E7CA66", borderRadius: 12 }, text: { color: "#000", fontWeight: "700" } },
                  },
                } : {}),
              }}
              disableAllTouchEventsForDisabledDays
              theme={{
                calendarBackground: "#0A0A0A",
                monthTextColor: "#E7CA66",
                dayTextColor: "#E7CA66",
                arrowColor: "#E7CA66",
                textDisabledColor: "#444",
                textSectionTitleColor: "#888",
              }}
              // batas tanggal (opsional)
              minDate={new Date().toISOString().split("T")[0]}
              maxDate={(() => { const d = new Date(); d.setDate(d.getDate() + ROLLING_DAYS); return d.toISOString().split("T")[0]; })()}
            />
          </View>

          {/* Pilih Jam */}
          <View className="mb-2">
            <View className="flex-row items-center mb-2">
              <ClockIcon size={18} color="#E7CA66" />
              <Text className="text-[#E7CA66] font-semibold ml-2 text-base">Pilih Jam (hanya slot tersedia)</Text>
            </View>

            <SlotChips />

            {/* Picker manual (tetap tervalidasi saat tambah) */}
            <TouchableOpacity
              onPress={() => setShowTimePicker((v) => !v)}
              activeOpacity={0.8}
              className="bg-[#1B1B1B] rounded-2xl border border-[#E7CA66]/30 p-4 flex-row justify-between items-center mt-3"
            >
              <Text className="text-[#E7CA66] text-lg font-semibold">
                {hmFromDate(selectedTime)}
              </Text>
              <ChevronDownIcon size={20} color="#E7CA66" />
            </TouchableOpacity>

            {/* 2) ANDROID: pakai picker bawaan (modal) dan selalu tutup setelah pilih/dismiss */}
            {showTimePicker && Platform.OS === "android" && (
              <DateTimePicker
                value={selectedTime}
                mode="time"
                display="default"
                is24Hour={false}
                onChange={(e, time) => {
                  // e.type: 'set' saat pilih, 'dismissed' saat batal
                  if (e.type === "set" && time) setSelectedTime(time);
                  setShowTimePicker(false);
                }}
              />
            )}

            {/* 3) iOS: bungkus spinner dalam Modal transparan supaya bisa ditutup
            - tap tombol toggle lagi -> setShowTimePicker(false)
            - tap di luar panel -> setShowTimePicker(false)
            - tombol Done juga menutup */}
            {showTimePicker && Platform.OS === "ios" && (
              <Modal
                transparent
                animationType="fade"
                visible
                onRequestClose={() => setShowTimePicker(false)}
              >
                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => setShowTimePicker(false)}           // tap backdrop tutup
                  style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}
                >
                  {/* stopPropagation: biar tap di panel gak nutup */}
                  <View
                    style={{ backgroundColor: "#1B1B1B", padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}
                    onStartShouldSetResponder={() => true}
                  >
                    <DateTimePicker
                      value={selectedTime}
                      mode="time"
                      display="spinner"
                      is24Hour={false}
                      onChange={(_, time) => {
                        if (time) setSelectedTime(time);
                      }}
                    />
                    <TouchableOpacity
                      onPress={() => setShowTimePicker(false)}
                      style={{
                        marginTop: 12, alignSelf: "center", paddingVertical: 10, paddingHorizontal: 18,
                        borderRadius: 999, backgroundColor: "#E7CA66"
                      }}
                    >
                      <Text style={{ color: "#000", fontWeight: "600" }}>Done</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              </Modal>
            )}
          </View>

          {/* Tambah / Edit */}
          {mode === "reschedule" && maxReschedSessions !== null && (
            <Text className="text-neutral-400 text-xs mb-2">
              Reschedule: {sessions.length}/{maxReschedSessions} sesi terpilih
            </Text>
          )}
          <TouchableOpacity
            onPress={addOrEditSession}
            disabled={reachedLimit}
            activeOpacity={0.8}
            className={`py-3 rounded-full flex-row items-center justify-center gap-2 mt-4 ${reachedLimit ? "bg-[#555]" : "bg-[#E7CA66]"}`}
          >
            <PlusCircleIcon color={reachedLimit ? "#222" : "black"} size={20} />
            <Text className={`font-bold text-center ${reachedLimit ? "text-[#222]" : "text-black"}`}>
              {editingIndex !== null ? "Simpan Perubahan" : "Tambah Sesi"}
            </Text>
          </TouchableOpacity>

          {/* Daftar Sesi */}
          {sessions.length > 0 && (
            <View className="mt-10">
              {sessions.map((s, i) => (
                <LinearGradient key={i} colors={["#1a1a1a", "#0d0d0d"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} className="rounded-2xl mb-4 border border-[#E7CA66]/25 shadow-md shadow-black/30">
                  <View className="flex-row justify-between items-center px-4 py-3 border-b border-[#E7CA66]/10">
                    <View>
                      <Text className="text-white font-semibold text-base">{toISODate(s.date)}</Text>
                      <Text className="text-[#E7CA66] mt-1 font-medium">{normalizeHM(s.time)}</Text>
                    </View>
                    <View className="flex-row gap-3">
                      <TouchableOpacity onPress={() => editSession(i)} activeOpacity={0.7} className="p-2 bg-[#E7CA66]/10 rounded-full border border-[#E7CA66]/30">
                        <PencilIcon color="#E7CA66" size={18} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteSession(i)} activeOpacity={0.7} className="p-2 bg-red-500/10 rounded-full border border-red-500/30">
                        <TrashIcon color="#ff5555" size={18} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View className="flex-row justify-between items-center px-4 py-3">
                    <View className="flex-row items-center px-3 py-1 rounded-full border w-fit self-start" style={{ backgroundColor: `#E7CA6620`, borderColor: `#E7CA6640` }}>
                      <CheckCircleIcon color="#E7CA66" size={14} />
                      <Text className="text-[#E7CA66] text-xs font-semibold ml-1">Sesi ke-{i + 1}</Text>
                    </View>
                    <View className="flex-row items-center">
                      <View className="w-2 h-2 rounded-full bg-[#E7CA66] mr-2" />
                      <Text className="text-gray-400 text-xs">Terjadwal</Text>
                    </View>
                  </View>
                </LinearGradient>
              ))}
            </View>
          )}

          {/* Simpan */}
          {sessions.length > 0 && (
            <TouchableOpacity onPress={saveSessions} activeOpacity={0.9} className="bg-[#E7CA66] py-3 rounded-full mt-8 mb-10 flex-row justify-center items-center">
              <CheckCircleIcon color="black" size={20} />
              <Text className="text-black font-bold text-center text-base ml-2">Simpan & Kembali</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      </ScrollView>
    </LinearGradient>
  );
}
