// trainer/trainercalendar/index.tsx
import React, { useMemo, useState, useRef, useEffect, useCallback } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Modal, Pressable, Platform, KeyboardAvoidingView,
  Alert, ActivityIndicator, Dimensions, PanResponder, Animated,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { LinearGradient } from "expo-linear-gradient";
import {
  XMarkIcon, MagnifyingGlassIcon, UserCircleIcon,
  CheckCircleIcon, PlayCircleIcon, ClockIcon,
  ExclamationCircleIcon, CalendarDaysIcon, AdjustmentsHorizontalIcon,
  ChevronDownIcon, BellAlertIcon, ArrowRightIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions from "@ui/BackChatHeader";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase";
import { ScrollView as RNScrollView } from "react-native";

import { useTrainerCalendar, StatusGroup } from "@hooks/trainer/useTrainerCalendarRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useTheme } from "@hooks/useTheme";
import CustomerHealthModal from "./CustomerHealthModal";

const { width: SW } = Dimensions.get("window");

// ─── Utils ────────────────────────────────────────────────────────────────────
const pad2 = (n: number) => String(n).padStart(2, "0");
const normalizeHM = (s: string) => {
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
  return `${pad2(parseInt(h || "0", 10))}:${pad2(parseInt((m || "0").slice(0, 2), 10))}`;
};
const toDateTime = (date: string, time: string) => new Date(`${date}T${normalizeHM(time)}:00`);
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const INDO_DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const dayName = (ymd: string) => INDO_DAYS[new Date(`${ymd}T12:00:00`).getDay()];
const timeText = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const isSessionActive = (s: any) => {
  const st = (s?.status ?? "upcoming").toString();
  return !["completed", "cancelled", "cancel_pending"].includes(st);
};
const canCancel = (date: string, time: string) =>
  toDateTime(date, time).getTime() - Date.now() > 60 * 60 * 1000;

// ─── WheelPicker ─────────────────────────────────────────────────────────────
type WPProps<T extends number | string> = { data: T[]; value: T; onChange: (v: T) => void; itemHeight?: number; visibleCount?: number };
function WheelPicker<T extends number | string>({ data, value, onChange, itemHeight = 40, visibleCount = 5 }: WPProps<T>) {
  const ref = useRef<RNScrollView>(null);
  const [idx, setIdx] = useState(0);
  const valIdx = useMemo(() => { const i = data.findIndex((d) => d === value); return i >= 0 ? i : 0; }, [data, value]);
  const pad = Math.floor(visibleCount / 2) * itemHeight;
  useEffect(() => { setIdx(valIdx); requestAnimationFrame(() => ref.current?.scrollTo({ y: valIdx * itemHeight, animated: false })); }, [valIdx, itemHeight]);
  return (
    <View style={{ width: 80, height: itemHeight * visibleCount }}>
      <RNScrollView ref={ref} showsVerticalScrollIndicator={false} snapToInterval={itemHeight} decelerationRate="fast" overScrollMode="never"
        contentContainerStyle={{ paddingTop: pad, paddingBottom: pad }}
        onMomentumScrollEnd={(e) => { let i = Math.round(e.nativeEvent.contentOffset.y / itemHeight); i = Math.max(0, Math.min(i, data.length - 1)); if (i !== idx) { setIdx(i); onChange(data[i]); } }}
        scrollEventThrottle={16}>
        {data.map((d, i) => (
          <View key={`${d}-${i}`} style={{ height: itemHeight, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: i === idx ? "#E7CA66" : "#555", fontWeight: i === idx ? "800" : "400", fontSize: i === idx ? 20 : 14 }}>
              {typeof d === "number" ? pad2(d) : String(d)}
            </Text>
          </View>
        ))}
      </RNScrollView>
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: (itemHeight * (visibleCount - 1)) / 2, height: itemHeight, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#E7CA66", opacity: 0.5 }} />
    </View>
  );
}

// ─── Status Config ────────────────────────────────────────────────────────────
type StatusCfg = { label: string; color: string; bg: string; desc: string };
const STATUS_CFG: Record<StatusGroup, StatusCfg> = {
  pending_confirmation:      { label: "Perlu Konfirmasi",    color: "#F59E0B", bg: "#F59E0B", desc: "Customer menunggu konfirmasi Anda" },
  upcoming:                  { label: "Terjadwal",           color: "#3b82f6", bg: "#3b82f6", desc: "Sesi sudah dikonfirmasi" },
  ongoing:                   { label: "Hari Ini",            color: "#22c55e", bg: "#22c55e", desc: "Sesi hari ini siap dimulai" },
  in_progress:               { label: "Sedang Latihan",      color: "#a855f7", bg: "#a855f7", desc: "Sesi sedang berlangsung" },
  waiting_customer_confirm:  { label: "Menunggu Customer",   color: "#E7CA66", bg: "#E7CA66", desc: "Menunggu konfirmasi customer" },
};

function StatusPill({ group }: { group: StatusGroup }) {
  const c = STATUS_CFG[group];
  return (
    <View style={{
      paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
      backgroundColor: c.color + "18", borderWidth: 1, borderColor: c.color + "50",
    }}>
      <Text style={{ color: c.color, fontSize: 10, fontWeight: "800" }}>{c.label}</Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function TrainerCalendar() {
  const { colors } = useTheme();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [filterVisible, setFilterVisible] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedTraining, setSelectedTraining] = useState("");
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [activeTimeField, setActiveTimeField] = useState<"start" | "end">("start");
  const [startFilter, setStartFilter] = useState(new Date(2025, 0, 1, 0, 0));
  const [endFilter, setEndFilter] = useState(new Date(2025, 0, 1, 23, 59));
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [tempH, setTempH] = useState(0);
  const [tempM, setTempM] = useState(0);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [healthVisible, setHealthVisible] = useState(false);
  const [pendingStart, setPendingStart] = useState<{
    bookingId: string; sessionDate: string; sessionTime: string;
    customerId: string; customerName: string;
  } | null>(null);
  const [trainerId, setTrainerId] = useState("");
  const [trainerName, setTrainerName] = useState("Trainer");

  // Swipe-down-to-close for detail bottom sheet
  const sheetTranslateY = useRef(new Animated.Value(0)).current;
  const closeDetailRef = useRef<() => void>(() => {});
  const sheetPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && g.dy > Math.abs(g.dx) * 1.2,
      onPanResponderGrant: () => sheetTranslateY.setOffset(0),
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) sheetTranslateY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        sheetTranslateY.flattenOffset();
        if (g.dy > 60 || g.vy > 0.4) {
          Animated.timing(sheetTranslateY, { toValue: 700, duration: 200, useNativeDriver: true }).start(() => {
            sheetTranslateY.setValue(0);
            closeDetailRef.current();
          });
        } else {
          Animated.spring(sheetTranslateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        }
      },
      onPanResponderTerminate: (_, g) => {
        sheetTranslateY.flattenOffset();
        Animated.spring(sheetTranslateY, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  const {
    rows, markedDates, loading,
    confirmBooking, rejectBooking, startSession,
    cancelWithin1Hour, confirmAdditionalSessions, reload,
  } = useTrainerCalendar();
  const { groups } = useCategoriesRealtime();

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user?.id) return;
      setTrainerId(auth.user.id);
      const { data } = await supabase.from("profiles").select("full_name").eq("id", auth.user.id).maybeSingle();
      if (data?.full_name) setTrainerName(data.full_name);
    })();
  }, []);

  // Auto-open detail modal dari push notification (openBookingId param)
  const { openBookingId } = useLocalSearchParams<{ openBookingId?: string }>();
  useEffect(() => {
    if (!openBookingId || loading || !rows.length) return;
    const target = rows.find((r) => r.id === openBookingId);
    if (target) {
      openDetail(target.id);
      router.setParams({ openBookingId: "" });
    }
  }, [openBookingId, loading, rows]);

  const trainings = useMemo(() => {
    const names = groups.flatMap((g) => g.categories.map((c) => c.name)).sort((a, b) => a.localeCompare(b));
    return names.length ? names : ["Yoga", "HIIT", "Gym", "Pilates", "Cardio"];
  }, [groups]);

  const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

  const markedWithSelect = useMemo(() => {
    if (!selectedDate) return markedDates;
    return { ...markedDates, [selectedDate]: { ...(markedDates[selectedDate] || {}), selected: true, selectedColor: "#C79B44" } };
  }, [markedDates, selectedDate]);

  const ALL_GROUPS: StatusGroup[] = ["pending_confirmation", "ongoing", "upcoming", "in_progress", "waiting_customer_confirm"];

  const nextOf = (r: any, base?: string | null) => {
    const sessions = (r.sessions || []) as any[];
    const active = sessions.filter(isSessionActive);
    if (base) {
      const onDay = active.filter((s) => s.date === base).sort((a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime());
      if (onDay[0]) return onDay[0];
    }
    const now = new Date(), today = todayStr();
    const future = active.filter((s) => toDateTime(s.date, s.time) >= now || s.date >= today)
      .sort((a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime());
    return future[0] || active.sort((a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime())[0] || null;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = rows.filter((r: any) => ALL_GROUPS.includes(r.status_group));
    if (selectedDate) list = list.filter((r: any) => (r.sessions || []).some((s: any) => s.date === selectedDate && isSessionActive(s)));
    if (selectedTraining && selectedTraining !== "open") list = list.filter((r: any) => (r.category_name || "").toLowerCase() === selectedTraining.toLowerCase());
    if (selectedDays.length) list = list.filter((r: any) => (r.sessions || []).some((s: any) => selectedDays.includes(dayName(s.date))));
    if (q) list = list.filter((r: any) => (r.customer_name || "").toLowerCase().includes(q) || (r.category_name || "").toLowerCase().includes(q));
    return [...list].sort((a: any, b: any) => {
      const na = nextOf(a, selectedDate), nb = nextOf(b, selectedDate);
      if (!na) return 1; if (!nb) return -1;
      return toDateTime(na.date, na.time).getTime() - toDateTime(nb.date, nb.time).getTime();
    });
  }, [rows, selectedDate, selectedTraining, selectedDays, search]);

  const selected = useMemo(() => filtered.find((r: any) => r.id === detailId) || null, [filtered, detailId]);

  const openDetail = (id: string) => { setDetailId(id); setDetailVisible(true); };
  const closeDetail = useCallback(() => { setDetailVisible(false); setDetailId(null); }, []);
  closeDetailRef.current = closeDetail;

  // counts for tab-like display
  const pendingCount = rows.filter((r: any) => r.status_group === "pending_confirmation").length;

  // ─── Actions ────────────────────────────────────────────────────────────────
  const doConfirm = async () => {
    if (!selected) return;
    setActionLoading(true);
    const res = await confirmBooking(selected.id);
    setActionLoading(false);
    if (!res.ok) { Alert.alert("Gagal", res.error || "Tidak bisa konfirmasi."); return; }
    Alert.alert("Dikonfirmasi", "Booking dikonfirmasi. Customer sudah diberitahu.");
    closeDetail();
  };

  const doReject = async () => {
    if (!selected) return;
    const ok = await new Promise<boolean>((res) =>
      Alert.alert("Tolak Booking", "Yakin menolak booking ini? Customer akan diberitahu.", [
        { text: "Batal", style: "cancel", onPress: () => res(false) },
        { text: "Tolak", style: "destructive", onPress: () => res(true) },
      ])
    );
    if (!ok) return;
    setActionLoading(true);
    const result = await rejectBooking(selected.id);
    setActionLoading(false);
    if (!result.ok) { Alert.alert("Gagal", result.error || "Tidak bisa menolak."); return; }
    Alert.alert("Ditolak", "Booking ditolak. Customer sudah diberitahu.");
    closeDetail();
  };

  const doStart = async () => {
    if (!selected) return;
    const today = todayStr();
    const base = selectedDate || today;
    const sessions = (selected.sessions || []).filter((s: any) => s.date === base && s.status === "ongoing")
      .sort((a: any, b: any) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime());
    const target = sessions[0] || (selected.sessions || []).find((s: any) => s.status === "ongoing");
    if (!target) { Alert.alert("Info", "Tidak ada sesi aktif hari ini untuk dimulai."); return; }
    setPendingStart({ bookingId: selected.id, sessionDate: target.date, sessionTime: target.time, customerId: selected.customer_id, customerName: selected.customer_name });
    closeDetail();
    setTimeout(() => setHealthVisible(true), 250);
  };

  const doHealthChecked = async () => {
    setHealthVisible(false);
    if (!pendingStart) return;
    const res = await startSession(pendingStart.bookingId, pendingStart.sessionDate, pendingStart.sessionTime);
    if (!res.ok) { Alert.alert("Gagal", res.error || "Tidak bisa memulai sesi."); }
    else { Alert.alert("Pelatihan Dimulai! 💪", `Sesi ${pendingStart.sessionDate} pukul ${normalizeHM(pendingStart.sessionTime)} sudah dimulai.`); }
    setPendingStart(null);
  };

  const doDone = () => {
    if (!selected) return;
    const today = todayStr();
    const base = selectedDate || today;
    const inProgress = (selected.sessions || []).filter((s: any) => s.status === "in_progress");
    const target = inProgress[0] || (selected.sessions || []).find((s: any) => ["in_progress", "ongoing"].includes(s.status ?? ""));
    const startHM = target ? normalizeHM(target.time) : "00:00";
    const mins = selected.service_category_session_minutes ?? 60;
    let endHM = startHM;
    if (target) {
      const dt = toDateTime(target.date, target.time);
      dt.setMinutes(dt.getMinutes() + mins);
      endHM = timeText(dt);
    }
    const finalDate = target?.date || base;
    closeDetail();
    setTimeout(() => router.push({
      pathname: "/trainer/TrainingFinish",
      params: {
        bookingId: selected.id,
        customerName: selected.customer_name,
        category: selected.category_name ?? "Personal Coaching",
        date: finalDate, startHour: startHM, endHour: endHM,
        day: dayName(finalDate),
        session: target ? `Sesi ${(selected.sessions || []).indexOf(target) + 1}` : undefined,
        customerId: selected.customer_id,
      },
    }), 200);
  };

  const doCancel = async () => {
    if (!selected) return;
    const next = nextOf(selected, selectedDate);
    if (!next) return;
    if (!canCancel(next.date, next.time)) {
      Alert.alert("Tidak Dapat Dibatalkan", "Pembatalan hanya bisa dilakukan lebih dari 1 jam sebelum jadwal pelatihan.");
      return;
    }
    const ok = await new Promise<boolean>((res) =>
      Alert.alert("Batalkan Sesi", `Batalkan sesi ${next.date} pukul ${normalizeHM(next.time)}?`, [
        { text: "Tidak", style: "cancel", onPress: () => res(false) },
        { text: "Batalkan", style: "destructive", onPress: () => res(true) },
      ])
    );
    if (!ok) return;
    setActionLoading(true);
    const result = await cancelWithin1Hour(selected.id, next.date, next.time);
    setActionLoading(false);
    if (!result.ok) { Alert.alert("Gagal", result.error || "Tidak bisa membatalkan."); return; }
    Alert.alert("Sesi Dibatalkan", "Customer sudah diberitahu.");
    closeDetail();
  };

  const doConfirmAdditional = async () => {
    if (!selected) return;
    const ok = await new Promise<boolean>((res) =>
      Alert.alert("Konfirmasi Sesi Tambahan", "Setujui semua sesi tambahan yang diminta customer?", [
        { text: "Batal", style: "cancel", onPress: () => res(false) },
        { text: "Konfirmasi", onPress: () => res(true) },
      ])
    );
    if (!ok) return;
    setActionLoading(true);
    const result = await confirmAdditionalSessions(selected.id);
    setActionLoading(false);
    if (!result.ok) { Alert.alert("Gagal", result.error || "Tidak bisa konfirmasi."); return; }
    Alert.alert("Sesi Tambahan Dikonfirmasi", "Customer sudah diberitahu.");
    closeDetail();
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>

        {/* Header */}
        <View style={{ paddingTop: hp("5.5%"), paddingHorizontal: wp("5%"), marginBottom: 16 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View>
              <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: wp("6%") }}>Jadwal Saya</Text>
              <Text style={{ color: "#555", fontSize: 11, marginTop: 2 }}>Kelola semua booking & sesi latihan</Text>
            </View>
            {pendingCount > 0 && (
              <View style={{
                backgroundColor: "#F59E0B18", borderWidth: 1, borderColor: "#F59E0B40",
                borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
                flexDirection: "row", alignItems: "center", gap: 5,
              }}>
                <BellAlertIcon size={13} color="#F59E0B" />
                <Text style={{ color: "#F59E0B", fontSize: 11, fontWeight: "700" }}>
                  {pendingCount} perlu konfirmasi
                </Text>
              </View>
            )}
          </View>
        </View>

        <HeaderActions backTo="/trainer" showChatDot onPressChat={() => router.push("/trainer/message/TrainerChatList")} />

        <ScrollView contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: wp("5%") }}>

          {/* Search + filter */}
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 16, marginTop: 8 }}>
            <View style={{
              flex: 1, flexDirection: "row", alignItems: "center",
              backgroundColor: "#141414", borderRadius: 14,
              borderWidth: 1, borderColor: "#E7CA6620", paddingHorizontal: 14, paddingVertical: 11,
            }}>
              <MagnifyingGlassIcon size={16} color="#E7CA66" />
              <TextInput
                placeholder="Cari customer atau kategori..."
                placeholderTextColor="#444"
                value={search} onChangeText={setSearch}
                style={{ flex: 1, marginLeft: 10, color: "#fff", fontSize: 13 }}
              />
            </View>
            <TouchableOpacity
              onPress={() => setFilterVisible(true)}
              style={{
                width: 48, backgroundColor: "#141414", borderRadius: 14,
                borderWidth: 1, borderColor: "#E7CA6620",
                alignItems: "center", justifyContent: "center",
              }}
            >
              <AdjustmentsHorizontalIcon size={20} color="#E7CA66" />
            </TouchableOpacity>
          </View>

          {/* Calendar */}
          <View style={{ borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: "#E7CA6615", marginBottom: 20 }}>
            <Calendar
              theme={{
                backgroundColor: "#141414", calendarBackground: "#141414",
                dayTextColor: "#E7CA66", monthTextColor: "#C79B44",
                arrowColor: "#E7CA66", todayTextColor: "#22c55e",
                textDayFontWeight: "600",
              }}
              onDayPress={(day) => setSelectedDate(day.dateString)}
              markedDates={markedWithSelect as any}
            />
            {/* Legend */}
            <View style={{
              backgroundColor: "#0E0E0E", padding: 12,
              flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center",
            }}>
              {[
                { color: "#F59E0B", label: "Perlu konfirmasi" },
                { color: "#22c55e", label: "Hari ini" },
                { color: "#E7CA66", label: "Upcoming" },
                { color: "#a855f7", label: "Latihan aktif" },
              ].map((l) => (
                <View key={l.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: l.color }} />
                  <Text style={{ color: "#666", fontSize: 10 }}>{l.label}</Text>
                </View>
              ))}
            </View>
            {selectedDate && (
              <TouchableOpacity onPress={() => setSelectedDate(null)} style={{ padding: 10, backgroundColor: "#E7CA6615", alignItems: "center" }}>
                <Text style={{ color: "#E7CA66", fontSize: 12, fontWeight: "600" }}>✕ Reset Tanggal</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Section label */}
          <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: wp("4.5%"), marginBottom: 12 }}>
            {selectedDate ? `Jadwal — ${selectedDate}` : "Semua Jadwal"}
            {loading && <Text style={{ color: "#555", fontSize: 12 }}> · Memuat...</Text>}
          </Text>

          {/* Booking cards */}
          {filtered.length === 0 ? (
            <View style={{
              backgroundColor: "#141414", borderRadius: 20, padding: 32, alignItems: "center",
              borderWidth: 1, borderColor: "#ffffff08", borderStyle: "dashed",
            }}>
              <CalendarDaysIcon size={40} color="#333" />
              <Text style={{ color: "#555", fontSize: 13, marginTop: 14, fontWeight: "600" }}>
                {loading ? "Memuat data..." : "Tidak ada jadwal"}
              </Text>
            </View>
          ) : (
            filtered.map((r: any) => {
              const next = nextOf(r, selectedDate);
              const cfg = STATUS_CFG[r.status_group as StatusGroup] || STATUS_CFG.upcoming;
              return (
                <TouchableOpacity
                  key={r.id}
                  onPress={() => openDetail(r.id)}
                  activeOpacity={0.85}
                  style={{
                    backgroundColor: "#141414", borderRadius: 18, marginBottom: 12,
                    borderWidth: 1,
                    borderColor: r.status_group === "pending_confirmation" ? "#F59E0B30"
                      : r.status_group === "in_progress" ? "#a855f730"
                      : r.status_group === "waiting_customer_confirm" ? "#E7CA6630"
                      : "#ffffff0A",
                    overflow: "hidden",
                  }}
                >
                  {/* Top bar */}
                  <View style={{ height: 3, backgroundColor: cfg.color + "80" }} />

                  <View style={{ padding: wp("4.5%") }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <View style={{
                            width: 32, height: 32, borderRadius: 16,
                            backgroundColor: cfg.color + "20",
                            borderWidth: 1, borderColor: cfg.color + "40",
                            alignItems: "center", justifyContent: "center",
                          }}>
                            <Text style={{ color: cfg.color, fontWeight: "800", fontSize: 13 }}>
                              {r.customer_name[0]?.toUpperCase() || "C"}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: "#fff", fontWeight: "700", fontSize: wp("3.8%") }} numberOfLines={1}>
                              {r.customer_name}
                            </Text>
                            <Text style={{ color: "#666", fontSize: 11, marginTop: 1 }} numberOfLines={1}>
                              {r.category_name || "Personal Coaching"}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <StatusPill group={r.status_group} />
                    </View>

                    <View style={{
                      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                      marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#ffffff08",
                    }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <CalendarDaysIcon size={13} color="#666" />
                        <Text style={{ color: "#777", fontSize: 11 }}>
                          {next ? `${next.date} • ${normalizeHM(next.time)}` : "—"}
                        </Text>
                      </View>

                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        {r.has_pending_sessions && r.status_group !== "pending_confirmation" && (
                          <View style={{
                            backgroundColor: "#F59E0B18", paddingHorizontal: 8, paddingVertical: 2,
                            borderRadius: 8, borderWidth: 1, borderColor: "#F59E0B30",
                            flexDirection: "row", alignItems: "center", gap: 4,
                          }}>
                            <ExclamationCircleIcon size={10} color="#F59E0B" />
                            <Text style={{ color: "#F59E0B", fontSize: 9 }}>Sesi tambahan</Text>
                          </View>
                        )}
                        <ArrowRightIcon size={14} color="#333" />
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Filter Modal ── */}
      <Modal visible={filterVisible} transparent animationType="fade" onRequestClose={() => setFilterVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "#000000BB", justifyContent: "flex-end" }}>
          <View style={{
            backgroundColor: "#141414", borderTopLeftRadius: 28, borderTopRightRadius: 28,
            padding: wp("6%"), paddingBottom: hp("4%"),
            borderTopWidth: 1, borderTopColor: "#E7CA6620", maxHeight: hp("80%"),
          }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: wp("5%") }}>Filter</Text>
              <Pressable onPress={() => setFilterVisible(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#1F1F1F", alignItems: "center", justifyContent: "center" }}>
                <XMarkIcon size={16} color="#888" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Time filter */}
              <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13, marginBottom: 10 }}>Rentang Jam</Text>
              <View style={{ flexDirection: "row", gap: 10, marginBottom: showTimePicker ? 0 : 20 }}>
                {(["start", "end"] as const).map((field) => {
                  const t = field === "start" ? startFilter : endFilter;
                  return (
                    <TouchableOpacity
                      key={field}
                      onPress={() => {
                        setActiveTimeField(field);
                        setTempH(t.getHours());
                        setTempM(Math.round(t.getMinutes() / 5) * 5);
                        setShowTimePicker(true);
                      }}
                      style={{
                        flex: 1, backgroundColor: "#1A1A1A", borderRadius: 12,
                        borderWidth: 1, borderColor: "#E7CA6620",
                        padding: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "#E7CA66", fontSize: 16, fontWeight: "700" }}>
                        {timeText(t)}
                      </Text>
                      <ClockIcon size={16} color="#E7CA66" />
                    </TouchableOpacity>
                  );
                })}
              </View>

              {showTimePicker && (
                <View style={{ backgroundColor: "#1A1A1A", borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: "#E7CA6620" }}>
                  <Text style={{ color: "#E7CA66", fontWeight: "700", textAlign: "center", marginBottom: 14 }}>
                    Pilih {activeTimeField === "start" ? "Jam Mulai" : "Jam Selesai"}
                  </Text>
                  <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 }}>
                    <WheelPicker data={Array.from({ length: 24 }, (_, h) => h)} value={tempH} onChange={setTempH} />
                    <Text style={{ color: "#E7CA66", fontSize: 32, fontWeight: "700" }}>:</Text>
                    <WheelPicker data={[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]} value={tempM} onChange={setTempM} />
                  </View>
                  <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
                    <TouchableOpacity onPress={() => setShowTimePicker(false)} style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: "#252525", alignItems: "center" }}>
                      <Text style={{ color: "#888", fontWeight: "600" }}>Batal</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        const base = new Date(activeTimeField === "start" ? startFilter : endFilter);
                        base.setHours(tempH); base.setMinutes(tempM); base.setSeconds(0);
                        if (activeTimeField === "start") setStartFilter(base); else setEndFilter(base);
                        setShowTimePicker(false);
                      }}
                      style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: "#E7CA66", alignItems: "center" }}
                    >
                      <Text style={{ color: "#000", fontWeight: "800" }}>Simpan</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Category */}
              <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13, marginBottom: 10 }}>Kategori</Text>
              <View style={{ backgroundColor: "#1A1A1A", borderRadius: 12, borderWidth: 1, borderColor: "#E7CA6620", marginBottom: 20 }}>
                <TouchableOpacity
                  style={{ padding: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
                  onPress={() => setSelectedTraining((p) => p === "open" ? "" : "open")}
                >
                  <Text style={{ color: selectedTraining && selectedTraining !== "open" ? "#E7CA66" : "#666", fontSize: 14 }}>
                    {selectedTraining && selectedTraining !== "open" ? selectedTraining : "Semua kategori"}
                  </Text>
                  <ChevronDownIcon size={18} color="#E7CA66" />
                </TouchableOpacity>
                {selectedTraining === "open" && (
                  <View style={{ borderTopWidth: 1, borderTopColor: "#E7CA6615" }}>
                    {trainings.map((t, i) => (
                      <TouchableOpacity key={i} onPress={() => setSelectedTraining(t)} style={{ padding: 14, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: "#ffffff08" }}>
                        <Text style={{ color: "#ccc", fontSize: 14 }}>{t}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Day chips */}
              <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13, marginBottom: 10 }}>Hari</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
                {DAYS.map((d) => {
                  const active = selectedDays.includes(d);
                  return (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setSelectedDays((p) => p.includes(d) ? p.filter((x) => x !== d) : [...p, d])}
                      style={{
                        paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
                        backgroundColor: active ? "#E7CA66" : "#1A1A1A",
                        borderWidth: 1, borderColor: active ? "#E7CA66" : "#333",
                      }}
                    >
                      <Text style={{ color: active ? "#000" : "#888", fontWeight: "600", fontSize: 12 }}>{d}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                onPress={() => { setSelectedTraining(""); setSelectedDays([]); setStartFilter(new Date(2025, 0, 1, 0, 0)); setEndFilter(new Date(2025, 0, 1, 23, 59)); }}
                style={{ flex: 1, padding: 14, borderRadius: 14, backgroundColor: "#1F1F1F", alignItems: "center" }}
              >
                <Text style={{ color: "#888", fontWeight: "700" }}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFilterVisible(false)}
                style={{ flex: 2, padding: 14, borderRadius: 14, backgroundColor: "#E7CA66", alignItems: "center" }}
              >
                <Text style={{ color: "#000", fontWeight: "800" }}>Terapkan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Detail Modal ── */}
      <Modal visible={detailVisible} transparent animationType="slide" onRequestClose={closeDetail}>
        <View style={{ flex: 1 }}>
          {/* Backdrop — tap to close */}
          <Pressable
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#000000AA" }}
            onPress={closeDetail}
          />
          {/* Sheet — absolute at bottom, touches don't propagate to backdrop */}
          <Animated.View
            style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              backgroundColor: "#141414", borderTopLeftRadius: 28, borderTopRightRadius: 28,
              maxHeight: hp("88%"), borderTopWidth: 1, borderTopColor: "#E7CA6620",
              transform: [{ translateY: sheetTranslateY }],
            }}
          >
            {/* Handle bar — full-width drag area */}
            <View
              style={{ alignItems: "center", paddingTop: 16, paddingBottom: 16, width: "100%" }}
              {...sheetPanResponder.panHandlers}
            >
              <View style={{ width: 48, height: 5, borderRadius: 3, backgroundColor: "#666" }} />
            </View>

            <ScrollView contentContainerStyle={{ padding: wp("5.5%"), paddingTop: 12, paddingBottom: hp("3%") }}>
              {selected ? (
                <>
                  {/* Customer info */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 }}>
                    <View style={{
                      width: 52, height: 52, borderRadius: 26,
                      backgroundColor: (STATUS_CFG[selected.status_group]?.color || "#E7CA66") + "20",
                      borderWidth: 2, borderColor: (STATUS_CFG[selected.status_group]?.color || "#E7CA66") + "50",
                      alignItems: "center", justifyContent: "center",
                    }}>
                      <Text style={{ color: STATUS_CFG[selected.status_group]?.color || "#E7CA66", fontWeight: "900", fontSize: 20 }}>
                        {selected.customer_name[0]?.toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#fff", fontWeight: "800", fontSize: wp("4.5%") }}>{selected.customer_name}</Text>
                      <Text style={{ color: "#888", fontSize: 12, marginTop: 2 }}>{selected.category_name || "Personal Coaching"}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        closeDetail();
                        setTimeout(() => router.push({ pathname: "/trainer/customer-preview", params: { customerId: selected.customer_id } }), 200);
                      }}
                      style={{ backgroundColor: "#E7CA6615", padding: 8, borderRadius: 12, borderWidth: 1, borderColor: "#E7CA6625" }}
                    >
                      <UserCircleIcon size={20} color="#E7CA66" />
                    </TouchableOpacity>
                  </View>

                  {/* Status */}
                  <View style={{
                    backgroundColor: (STATUS_CFG[selected.status_group]?.color || "#E7CA66") + "10",
                    borderWidth: 1, borderColor: (STATUS_CFG[selected.status_group]?.color || "#E7CA66") + "30",
                    borderRadius: 14, padding: 14, marginBottom: 20,
                    flexDirection: "row", alignItems: "center", gap: 10,
                  }}>
                    <View style={{
                      width: 36, height: 36, borderRadius: 18,
                      backgroundColor: (STATUS_CFG[selected.status_group]?.color || "#E7CA66") + "20",
                      alignItems: "center", justifyContent: "center",
                    }}>
                      {selected.status_group === "pending_confirmation" && <ExclamationCircleIcon size={18} color="#F59E0B" />}
                      {selected.status_group === "upcoming" && <ClockIcon size={18} color="#3b82f6" />}
                      {selected.status_group === "ongoing" && <PlayCircleIcon size={18} color="#22c55e" />}
                      {selected.status_group === "in_progress" && <PlayCircleIcon size={18} color="#a855f7" />}
                      {selected.status_group === "waiting_customer_confirm" && <CheckCircleIcon size={18} color="#E7CA66" />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: STATUS_CFG[selected.status_group]?.color || "#E7CA66", fontWeight: "700", fontSize: 14 }}>
                        {STATUS_CFG[selected.status_group]?.label}
                      </Text>
                      <Text style={{ color: "#888", fontSize: 11, marginTop: 2 }}>
                        {STATUS_CFG[selected.status_group]?.desc}
                      </Text>
                    </View>
                  </View>

                  {/* Sessions list */}
                  <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13, marginBottom: 10 }}>Jadwal Sesi</Text>
                  <View style={{ backgroundColor: "#1A1A1A", borderRadius: 14, overflow: "hidden", marginBottom: 20 }}>
                    {selected.sessions.map((s: any, i: number) => {
                      const statusColor: Record<string, string> = {
                        pending_confirmation: "#F59E0B",
                        upcoming: "#3b82f6", ongoing: "#22c55e",
                        in_progress: "#a855f7", waiting_customer_confirm: "#E7CA66",
                        completed: "#10B981", cancelled: "#EF4444", cancel_pending: "#EF4444",
                      };
                      const st = s.status || "upcoming";
                      const col = statusColor[st] || "#888";
                      return (
                        <View key={i} style={{
                          flexDirection: "row", alignItems: "center", padding: 12,
                          borderBottomWidth: i < selected.sessions.length - 1 ? 1 : 0,
                          borderBottomColor: "#ffffff08",
                        }}>
                          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: col, marginRight: 10 }} />
                          <Text style={{ color: "#ccc", fontSize: 12, flex: 1 }}>
                            {s.date} — {normalizeHM(s.time)}
                          </Text>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: col + "20" }}>
                            <Text style={{ color: col, fontSize: 9, fontWeight: "700" }}>{st.replace(/_/g, " ").toUpperCase()}</Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  {/* Additional sessions notice */}
                  {selected.has_pending_sessions && selected.status_group !== "pending_confirmation" && (
                    <View style={{
                      backgroundColor: "#1A1000", borderRadius: 14, padding: 14, marginBottom: 20,
                      borderWidth: 1, borderColor: "#F59E0B25",
                      flexDirection: "row", gap: 10, alignItems: "flex-start",
                    }}>
                      <ExclamationCircleIcon size={16} color="#F59E0B" style={{ marginTop: 1 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: "#FDE68A", fontWeight: "700", fontSize: 13 }}>Sesi Tambahan Menunggu</Text>
                        <Text style={{ color: "#A89060", fontSize: 11, marginTop: 3, lineHeight: 16 }}>
                          Customer meminta sesi tambahan. Konfirmasi untuk menambahkan ke jadwal.
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* Action buttons */}
                  <View style={{ gap: 10 }}>

                    {/* PENDING CONFIRMATION */}
                    {selected.status_group === "pending_confirmation" && (
                      <>
                        <TouchableOpacity
                          onPress={doConfirm} disabled={actionLoading}
                          style={{ borderRadius: 14, overflow: "hidden" }}
                        >
                          <LinearGradient colors={["#22c55e", "#16a34a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                            style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                            {actionLoading ? <ActivityIndicator color="#fff" size="small" /> : <CheckCircleIcon size={18} color="#fff" />}
                            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Konfirmasi Booking</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={doReject} disabled={actionLoading}
                          style={{ padding: 16, borderRadius: 14, backgroundColor: "#EF444415", borderWidth: 1, borderColor: "#EF444440", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
                        >
                          <XMarkIcon size={16} color="#EF4444" />
                          <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 15 }}>Tolak Booking</Text>
                        </TouchableOpacity>
                      </>
                    )}

                    {/* ADDITIONAL SESSIONS */}
                    {selected.has_pending_sessions && selected.status_group !== "pending_confirmation" && (
                      <TouchableOpacity
                        onPress={doConfirmAdditional} disabled={actionLoading}
                        style={{ padding: 15, borderRadius: 14, backgroundColor: "#F59E0B15", borderWidth: 1, borderColor: "#F59E0B40", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
                      >
                        <CheckCircleIcon size={16} color="#F59E0B" />
                        <Text style={{ color: "#F59E0B", fontWeight: "700", fontSize: 14 }}>Konfirmasi Sesi Tambahan</Text>
                      </TouchableOpacity>
                    )}

                    {/* UPCOMING — Cancel option */}
                    {selected.status_group === "upcoming" && (() => {
                      const next = nextOf(selected, selectedDate);
                      return next && canCancel(next.date, next.time) ? (
                        <TouchableOpacity
                          onPress={doCancel} disabled={actionLoading}
                          style={{ padding: 15, borderRadius: 14, backgroundColor: "#EF444415", borderWidth: 1, borderColor: "#EF444440", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
                        >
                          <XMarkIcon size={16} color="#EF4444" />
                          <Text style={{ color: "#EF4444", fontWeight: "700" }}>Batalkan Sesi</Text>
                        </TouchableOpacity>
                      ) : next ? (
                        <View style={{ padding: 14, borderRadius: 14, backgroundColor: "#EF444408", borderWidth: 1, borderColor: "#EF444420" }}>
                          <Text style={{ color: "#EF4444", fontSize: 12, textAlign: "center" }}>
                            Pembatalan tidak tersedia — kurang dari 1 jam sebelum sesi
                          </Text>
                        </View>
                      ) : null;
                    })()}

                    {/* ONGOING — Start */}
                    {selected.status_group === "ongoing" && (
                      <TouchableOpacity
                        onPress={doStart} disabled={actionLoading}
                        style={{ borderRadius: 14, overflow: "hidden" }}
                      >
                        <LinearGradient colors={["#22c55e", "#15803d"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                          style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                          <PlayCircleIcon size={20} color="#fff" />
                          <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Mulai Pelatihan</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    )}

                    {/* IN_PROGRESS — Done */}
                    {selected.status_group === "in_progress" && (
                      <TouchableOpacity
                        onPress={doDone} disabled={actionLoading}
                        style={{ borderRadius: 14, overflow: "hidden" }}
                      >
                        <LinearGradient colors={["#E7CA66", "#C79B44"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                          style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                          <CheckCircleIcon size={20} color="#000" />
                          <Text style={{ color: "#000", fontWeight: "800", fontSize: 15 }}>Selesaikan Pelatihan</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    )}

                    {/* WAITING CUSTOMER */}
                    {selected.status_group === "waiting_customer_confirm" && (
                      <View style={{
                        padding: 16, borderRadius: 14, backgroundColor: "#E7CA6610",
                        borderWidth: 1, borderColor: "#E7CA6630",
                        flexDirection: "row", alignItems: "center", gap: 10,
                      }}>
                        <ClockIcon size={18} color="#E7CA66" />
                        <Text style={{ color: "#E7CA66", fontWeight: "600", fontSize: 13, flex: 1 }}>
                          Laporan terkirim. Menunggu customer konfirmasi selesai.
                        </Text>
                      </View>
                    )}

                  </View>
                </>
              ) : (
                <View style={{ alignItems: "center", padding: 32 }}>
                  <ActivityIndicator color="#E7CA66" />
                </View>
              )}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* ── Health Modal ── */}
      {pendingStart && (
        <CustomerHealthModal
          visible={healthVisible}
          customerId={pendingStart.customerId}
          customerName={pendingStart.customerName}
          trainerId={trainerId}
          trainerName={trainerName}
          onClose={() => { setHealthVisible(false); setPendingStart(null); }}
          onHealthChecked={doHealthChecked}
        />
      )}
    </LinearGradient>
  );
}
