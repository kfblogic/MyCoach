// trainer/trainercalendar/index.tsx
import React, { useMemo, useState, useRef, useEffect, useCallback } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Modal, Pressable, Platform, KeyboardAvoidingView,
  Alert, ActivityIndicator, Dimensions, PanResponder, Animated,
  Linking, ActionSheetIOS,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { LinearGradient } from "expo-linear-gradient";
import {
  XMarkIcon, MagnifyingGlassIcon, UserCircleIcon,
  CheckCircleIcon, PlayCircleIcon, ClockIcon,
  ExclamationCircleIcon, CalendarDaysIcon, AdjustmentsHorizontalIcon,
  ChevronDownIcon, ChevronUpIcon, BellAlertIcon, ArrowRightIcon,
  ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon, LockClosedIcon,
  MapPinIcon, PencilSquareIcon, ArrowPathIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase";
import { ScrollView as RNScrollView } from "react-native";

import { useTrainerCalendar, StatusGroup, firstActionableSession } from "@hooks/trainer/useTrainerCalendarRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useTheme } from "@hooks/useTheme";
import CustomerHealthModal from "./CustomerHealthModal";
import StartChoiceModal from "./StartChoiceModal";
import AddSessionPlanModal from "./AddSessionPlanModal";
import { loadSessionPlans } from "@lib/trainer/sessionPlanActions";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import SessionAttachmentsModal from "@components/trainer/SessionAttachmentsModal";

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

const openNavigation = (lat: number, lng: number, name: string) => {
  const label = encodeURIComponent(name || "Lokasi Customer");
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const appleUrl = `maps://maps.apple.com/?daddr=${lat},${lng}&q=${label}`;
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      { title: "Buka Navigasi dengan", options: ["Apple Maps", "Google Maps", "Batal"], cancelButtonIndex: 2 },
      (index) => {
        if (index === 0) Linking.openURL(appleUrl);
        if (index === 1) Linking.openURL(googleUrl);
      }
    );
  } else {
    Alert.alert("Buka Navigasi", "Pilih aplikasi peta:", [
      { text: "Google Maps", onPress: () => Linking.openURL(googleUrl) },
      { text: "Batal", style: "cancel" },
    ]);
  }
};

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
  const [startChoiceVisible, setStartChoiceVisible] = useState(false);
  const [sessionPlanVisible, setSessionPlanVisible] = useState(false);
  const [sessionPlansMap, setSessionPlansMap] = useState<Record<string, string>>({});
  const [rescheduleTarget, setRescheduleTarget] = useState<{ bookingId: string; date: string; time: string } | null>(null);
  const [coachNotesMap, setCoachNotesMap] = useState<Record<string, string>>({});
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [attachmentsVisible, setAttachmentsVisible] = useState(false);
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
    confirmBooking, confirmSession, rejectSession, rejectBooking, startSession,
    cancelWithin1Hour, confirmAdditionalSessions, reload,
  } = useTrainerCalendar();
  const { groups } = useCategoriesRealtime();
  const { status: verifStatus, loading: verifLoading } = useVerificationStatus();
  const { reschedDraft, confirming: confirmingReschedule, confirmReschedule } = useRescheduleDraft(() => reload());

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

  const planKey = (date: string, time: string) => `${date}|${normalizeHM(time)}`;
  const reloadSessionPlans = useCallback(async (bookingId: string) => {
    try {
      const rows = await loadSessionPlans(bookingId);
      const map: Record<string, string> = {};
      rows.forEach((r) => { map[planKey(r.session_date, r.session_time)] = r.plan_text; });
      setSessionPlansMap(map);
    } catch {
      setSessionPlansMap({});
    }
  }, []);

  useEffect(() => {
    if (detailId) reloadSessionPlans(detailId); else setSessionPlansMap({});
  }, [detailId, reloadSessionPlans]);

  useEffect(() => {
    if (!detailId) { setCoachNotesMap({}); return; }
    (async () => {
      const { data } = await supabase
        .from("training_session_reports")
        .select("session_date, session_time, feedback")
        .eq("booking_id", detailId);
      const map: Record<string, string> = {};
      (data ?? []).forEach((r: any) => {
        if (!r.feedback) return;
        map[planKey(r.session_date, r.session_time)] = r.feedback;
      });
      setCoachNotesMap(map);
    })();
  }, [detailId]);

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
    setTimeout(() => setStartChoiceVisible(true), 250);
  };

  const doStartNow = () => {
    setStartChoiceVisible(false);
    doHealthChecked();
  };

  const doOpenAssessment = () => {
    setStartChoiceVisible(false);
    setTimeout(() => setHealthVisible(true), 200);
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
      pathname: "/trainer/training-finish",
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

  // ─── Per-session actions ──────────────────────────────────────────────────────
  const doConfirmSession = async (s: any) => {
    if (!selected) return;
    setActionLoading(true);
    const res = await confirmSession(selected.id, s.date, s.time);
    setActionLoading(false);
    if (!res.ok) { Alert.alert("Gagal", res.error || "Tidak bisa konfirmasi sesi."); return; }
    Alert.alert("Sesi Dikonfirmasi", `Sesi ${s.date} ${normalizeHM(s.time)} dikonfirmasi. Customer diberitahu.`);
  };

  const doRejectSession = async (s: any) => {
    if (!selected) return;
    const ok = await new Promise<boolean>((res) =>
      Alert.alert("Tolak Sesi", `Tolak sesi ${s.date} ${normalizeHM(s.time)}? Customer akan diberitahu.`, [
        { text: "Batal", style: "cancel", onPress: () => res(false) },
        { text: "Tolak", style: "destructive", onPress: () => res(true) },
      ])
    );
    if (!ok) return;
    setActionLoading(true);
    const res = await rejectSession(selected.id, s.date, s.time);
    setActionLoading(false);
    if (!res.ok) { Alert.alert("Gagal", res.error || "Tidak bisa menolak sesi."); return; }
    Alert.alert("Sesi Ditolak", "Customer sudah diberitahu.");
  };

  const doStartSession = (s: any) => {
    if (!selected) return;
    setPendingStart({ bookingId: selected.id, sessionDate: s.date, sessionTime: s.time, customerId: selected.customer_id, customerName: selected.customer_name });
    closeDetail();
    setTimeout(() => setStartChoiceVisible(true), 250);
  };

  const doDoneSession = (s: any) => {
    if (!selected) return;
    const startHM = normalizeHM(s.time);
    const mins = selected.service_category_session_minutes ?? 60;
    const dt = toDateTime(s.date, s.time);
    dt.setMinutes(dt.getMinutes() + mins);
    const endHM = timeText(dt);
    const idx = (selected.sessions || []).findIndex((x: any) => x.date === s.date && normalizeHM(x.time) === startHM);
    closeDetail();
    setTimeout(() => router.push({
      pathname: "/trainer/training-finish",
      params: {
        bookingId: selected.id,
        customerName: selected.customer_name,
        category: selected.category_name ?? "Personal Coaching",
        date: s.date, startHour: startHM, endHour: endHM,
        day: dayName(s.date),
        session: idx >= 0 ? `Sesi ${idx + 1}` : undefined,
        customerId: selected.customer_id,
      },
    }), 200);
  };

  const doRescheduleSession = (s: any) => {
    if (!selected) return;
    setRescheduleTarget({ bookingId: selected.id, date: s.date, time: s.time });
    closeDetail();
    setTimeout(() => router.push({
      pathname: "/customer/booking/calendarsessions",
      params: {
        mode: "reschedule",
        bookingId: selected.id,
        trainerId: (selected as any)?.trainer_id ?? trainerId,
        serviceCategoryId: (selected as any)?.category_id,
        originalCount: "1",
      },
    }), 200);
  };

  const doConfirmReschedule = async () => {
    if (!rescheduleTarget) return;
    const res = await confirmReschedule({ date: rescheduleTarget.date, time: rescheduleTarget.time });
    if (!res.ok) { Alert.alert("Gagal", res.error || "Tidak bisa konfirmasi reschedule."); return; }
    setRescheduleTarget(null);
    Alert.alert("Berhasil", "Reschedule berhasil dikonfirmasi.");
  };

  const doCancelSession = async (s: any) => {
    if (!selected) return;
    if (!canCancel(s.date, s.time)) {
      Alert.alert("Tidak Dapat Dibatalkan", "Pembatalan hanya bisa dilakukan lebih dari 1 jam sebelum jadwal pelatihan.");
      return;
    }
    const ok = await new Promise<boolean>((res) =>
      Alert.alert("Batalkan Sesi", `Batalkan sesi ${s.date} pukul ${normalizeHM(s.time)}?`, [
        { text: "Tidak", style: "cancel", onPress: () => res(false) },
        { text: "Batalkan", style: "destructive", onPress: () => res(true) },
      ])
    );
    if (!ok) return;
    setActionLoading(true);
    const res = await cancelWithin1Hour(selected.id, s.date, s.time);
    setActionLoading(false);
    if (!res.ok) { Alert.alert("Gagal", res.error || "Tidak bisa membatalkan."); return; }
    Alert.alert("Sesi Dibatalkan", "Customer sudah diberitahu.");
  };

  // ─── Render ──────────────────────────────────────────────────────────────────
  if (!verifLoading && verifStatus !== "approved") {
    return (
      <LinearGradient colors={colors.gradient} style={{ flex: 1 }}>
        <View style={{ paddingTop: hp("5.5%"), paddingHorizontal: wp("5%"), flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push("/trainer")}
            style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
          >
            <ArrowLeftIcon size={wp("5.5%")} color="#D6B24E" />
          </TouchableOpacity>
          <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: wp("5.5%"), marginLeft: 12 }}>Jadwal Saya</Text>
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#F59E0B18", borderWidth: 1, borderColor: "#F59E0B40", marginBottom: 16 }}>
            <LockClosedIcon size={32} color="#F59E0B" />
          </View>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: "center" }}>Butuh Verifikasi</Text>
          <Text style={{ color: colors.subtext, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 19 }}>
            Selesaikan verifikasi akun trainer untuk mengelola jadwal & sesi.
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/trainer/profile/verify")}
            style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 30, backgroundColor: "#E7CA66" }}
          >
            <Text style={{ color: "#111", fontWeight: "800", fontSize: 13 }}>Verifikasi Sekarang</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>

        {/* Header — inline (back + chat) */}
        <View style={{ paddingTop: hp("5.5%"), paddingHorizontal: wp("5%"), marginBottom: 16 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/trainer")}
              style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
            >
              <ArrowLeftIcon size={wp("5.5%")} color="#D6B24E" />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/trainer/message/TrainerChatList")}
              style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
            >
              <ChatBubbleOvalLeftEllipsisIcon size={wp("5.5%")} color="#D6B24E" />
            </TouchableOpacity>
          </View>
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

                  {/* Lokasi latihan customer */}
                  {selected.address?.latitude && selected.address?.longitude && (
                    <View style={{
                      backgroundColor: "#1A1A1A", borderRadius: 14, padding: 14, marginBottom: 20,
                      borderWidth: 1, borderColor: "#E7CA6620",
                    }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                        <MapPinIcon size={15} color="#E7CA66" />
                        <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13 }}>Lokasi Latihan</Text>
                      </View>
                      {!!selected.address.name && (
                        <Text style={{ color: "#fff", fontSize: 13, fontWeight: "600", marginBottom: 2 }}>
                          {selected.address.name}
                        </Text>
                      )}
                      {!!selected.address.address && (
                        <Text style={{ color: "#999", fontSize: 11, lineHeight: 16, marginBottom: 10 }}>
                          {selected.address.address}
                        </Text>
                      )}
                      <TouchableOpacity
                        onPress={() => openNavigation(selected.address!.latitude, selected.address!.longitude, selected.address!.name)}
                        style={{
                          flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
                          paddingVertical: 10, borderRadius: 10,
                          backgroundColor: "#3B82F615", borderWidth: 1, borderColor: "#3B82F640",
                        }}
                      >
                        <MapPinIcon size={14} color="#3B82F6" />
                        <Text style={{ color: "#3B82F6", fontWeight: "700", fontSize: 12 }}>Buka Navigasi</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Sessions list — aksi PER-SESI */}
                  <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13, marginBottom: 6 }}>Jadwal Sesi</Text>
                  <Text style={{ color: "#777", fontSize: 11, marginBottom: 10, lineHeight: 16 }}>
                    Setiap sesi dikelola terpisah. Sesi dijalankan berurutan sesuai waktu — hanya 1 sesi bisa berlangsung dalam satu waktu. Tap ikon pensil di tiap sesi untuk isi rencana sesi.
                  </Text>
                  <TouchableOpacity
                    onPress={() => setAttachmentsVisible(true)}
                    style={{
                      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
                      paddingVertical: 10, borderRadius: 10, marginBottom: 12,
                      backgroundColor: "#ffffff08", borderWidth: 1, borderColor: "#ffffff15",
                    }}
                  >
                    <Text style={{ color: "#ccc", fontWeight: "700", fontSize: 12 }}>Attachments</Text>
                  </TouchableOpacity>
                  <View style={{ gap: 10, marginBottom: 8 }}>
                    {(() => {
                      const statusColor: Record<string, string> = {
                        pending_confirmation: "#F59E0B",
                        upcoming: "#3b82f6", ongoing: "#22c55e",
                        in_progress: "#a855f7", waiting_customer_confirm: "#E7CA66",
                        completed: "#10B981", cancelled: "#EF4444", cancel_pending: "#EF4444",
                      };
                      const statusLabel: Record<string, string> = {
                        pending_confirmation: "Perlu Konfirmasi", upcoming: "Terjadwal",
                        ongoing: "Hari Ini", in_progress: "Berlangsung",
                        waiting_customer_confirm: "Menunggu Customer", completed: "Selesai",
                        cancelled: "Dibatalkan", cancel_pending: "Batal Diproses",
                      };
                      const sortedSessions = [...(selected.sessions as any[])].sort(
                        (a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime()
                      );
                      const firstActive = firstActionableSession(selected.sessions as any);
                      const bookingHasInProgress = (selected.sessions as any[]).some((x) => x.status === "in_progress");

                      return sortedSessions.map((s: any, i: number) => {
                        const st = s.status || "upcoming";
                        const col = statusColor[st] || "#888";
                        const isFirstActive = !!firstActive && firstActive.date === s.date && normalizeHM(firstActive.time) === normalizeHM(s.time);
                        const canStart = st === "ongoing" && isFirstActive && !bookingHasInProgress;
                        const lockedStart = st === "ongoing" && !canStart;
                        return (
                          <View key={i} style={{
                            backgroundColor: "#1A1A1A", borderRadius: 14, padding: 12,
                            borderWidth: 1, borderColor: col + "30",
                          }}>
                            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: (st === "completed" || st === "cancelled" || st === "cancel_pending" || st === "waiting_customer_confirm") ? 0 : 10 }}>
                              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: col, marginRight: 10 }} />
                              <View style={{ flex: 1 }}>
                                <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>Sesi {i + 1}</Text>
                                <Text style={{ color: "#999", fontSize: 11, marginTop: 1 }}>{s.date} — {normalizeHM(s.time)}</Text>
                              </View>
                              <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: col + "20" }}>
                                <Text style={{ color: col, fontSize: 9, fontWeight: "800" }}>{statusLabel[st] || st.toUpperCase()}</Text>
                              </View>
                              <TouchableOpacity onPress={() => setSessionPlanVisible(true)} style={{ marginLeft: 8, padding: 4 }} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                                <PencilSquareIcon size={15} color="#E7CA66" />
                              </TouchableOpacity>
                            </View>
                            {!!sessionPlansMap[planKey(s.date, s.time)] && (
                              <Text style={{ color: "#ccc", fontSize: 11.5, marginTop: -4, marginBottom: 10, lineHeight: 16 }} numberOfLines={2}>
                                {sessionPlansMap[planKey(s.date, s.time)]}
                              </Text>
                            )}
                            {!!coachNotesMap[planKey(s.date, s.time)] && (
                              <TouchableOpacity
                                onPress={() => setExpandedNotes((p) => ({ ...p, [i]: !p[i] }))}
                                style={{ backgroundColor: "#141210", borderWidth: 1, borderColor: "#2E2A1E", borderRadius: 10, padding: 9, marginBottom: 10 }}
                              >
                                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                                  <Text style={{ color: "#A89060", fontSize: 10.5 }}>Coach Notes</Text>
                                  {expandedNotes[i] ? <ChevronUpIcon size={13} color="#A89060" /> : <ChevronDownIcon size={13} color="#A89060" />}
                                </View>
                                <Text style={{ color: "#F3E8C9", fontSize: 11.5, marginTop: 4 }} numberOfLines={expandedNotes[i] ? undefined : 1}>
                                  {coachNotesMap[planKey(s.date, s.time)]}
                                </Text>
                              </TouchableOpacity>
                            )}

                            {/* Aksi per status sesi */}
                            {st === "pending_confirmation" && (
                              <View style={{ flexDirection: "row", gap: 8 }}>
                                <TouchableOpacity onPress={() => doConfirmSession(s)} disabled={actionLoading}
                                  style={{ flex: 1, borderRadius: 10, overflow: "hidden" }}>
                                  <LinearGradient colors={["#22c55e", "#16a34a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                                    style={{ paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                    <CheckCircleIcon size={15} color="#fff" />
                                    <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>Konfirmasi</Text>
                                  </LinearGradient>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => doRejectSession(s)} disabled={actionLoading}
                                  style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, backgroundColor: "#EF444415", borderWidth: 1, borderColor: "#EF444440", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                  <XMarkIcon size={14} color="#EF4444" />
                                  <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 12 }}>Tolak</Text>
                                </TouchableOpacity>
                              </View>
                            )}

                            {canStart && (
                              <TouchableOpacity onPress={() => doStartSession(s)} disabled={actionLoading}
                                style={{ borderRadius: 10, overflow: "hidden" }}>
                                <LinearGradient colors={["#22c55e", "#15803d"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                                  style={{ paddingVertical: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                  <PlayCircleIcon size={17} color="#fff" />
                                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 13 }}>Mulai Pelatihan</Text>
                                </LinearGradient>
                              </TouchableOpacity>
                            )}

                            {lockedStart && (
                              <View style={{ paddingVertical: 9, borderRadius: 10, backgroundColor: "#ffffff08", borderWidth: 1, borderColor: "#ffffff10" }}>
                                <Text style={{ color: "#888", fontSize: 11, textAlign: "center" }}>
                                  {bookingHasInProgress ? "Selesaikan sesi yang sedang berlangsung dulu" : "Selesaikan sesi sebelumnya dulu"}
                                </Text>
                              </View>
                            )}

                            {st === "in_progress" && (
                              <TouchableOpacity onPress={() => doDoneSession(s)} disabled={actionLoading}
                                style={{ borderRadius: 10, overflow: "hidden" }}>
                                <LinearGradient colors={["#E7CA66", "#C79B44"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                                  style={{ paddingVertical: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                  <CheckCircleIcon size={17} color="#000" />
                                  <Text style={{ color: "#000", fontWeight: "800", fontSize: 13 }}>Selesaikan Pelatihan</Text>
                                </LinearGradient>
                              </TouchableOpacity>
                            )}

                            {st === "upcoming" && (
                              reschedDraft && selected && reschedDraft.bookingId === selected.id
                                && rescheduleTarget && rescheduleTarget.date === s.date && normalizeHM(rescheduleTarget.time) === normalizeHM(s.time) ? (
                                <View style={{ backgroundColor: "#3B82F612", borderWidth: 1, borderColor: "#3B82F640", borderRadius: 10, padding: 10 }}>
                                  <Text style={{ color: "#888", fontSize: 11, textDecorationLine: "line-through" }}>{s.date} — {normalizeHM(s.time)}</Text>
                                  <Text style={{ color: "#3B82F6", fontSize: 12, fontWeight: "700", marginTop: 2 }}>
                                    → {reschedDraft.sessions[0].date} — {normalizeHM(reschedDraft.sessions[0].time)}
                                  </Text>
                                  <TouchableOpacity onPress={doConfirmReschedule} disabled={confirmingReschedule} style={{ marginTop: 8, borderRadius: 10, overflow: "hidden" }}>
                                    <LinearGradient colors={confirmingReschedule ? ["#3A3324", "#2E2820"] : ["#E7CA66", "#C79B44"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                                      style={{ paddingVertical: 10, alignItems: "center" }}>
                                      <Text style={{ color: confirmingReschedule ? "#aaa" : "#000", fontWeight: "800", fontSize: 12 }}>
                                        {confirmingReschedule ? "Memproses..." : "Confirm Reschedule"}
                                      </Text>
                                    </LinearGradient>
                                  </TouchableOpacity>
                                </View>
                              ) : canCancel(s.date, s.time) ? (
                                <View style={{ flexDirection: "row", gap: 8 }}>
                                  <TouchableOpacity onPress={() => doCancelSession(s)} disabled={actionLoading}
                                    style={{ flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: "#EF444412", borderWidth: 1, borderColor: "#EF444433", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                    <XMarkIcon size={14} color="#EF4444" />
                                    <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 12 }}>Batalkan</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity onPress={() => doRescheduleSession(s)}
                                    style={{ flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: "#3B82F612", borderWidth: 1, borderColor: "#3B82F640", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                    <ArrowPathIcon size={14} color="#3B82F6" />
                                    <Text style={{ color: "#3B82F6", fontWeight: "700", fontSize: 12 }}>Reschedule</Text>
                                  </TouchableOpacity>
                                </View>
                              ) : (
                                <View style={{ paddingVertical: 9, borderRadius: 10, backgroundColor: "#ffffff06" }}>
                                  <Text style={{ color: "#777", fontSize: 11, textAlign: "center" }}>Belum waktunya & tak bisa dibatalkan/reschedule ({"<"} 1 jam)</Text>
                                </View>
                              )
                            )}

                            {st === "waiting_customer_confirm" && (
                              <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8 }}>
                                <ClockIcon size={14} color="#E7CA66" />
                                <Text style={{ color: "#E7CA66", fontSize: 11, flex: 1 }}>Menunggu customer konfirmasi selesai.</Text>
                              </View>
                            )}
                          </View>
                        );
                      });
                    })()}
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

      {/* ── Add Session Plan Modal ── */}
      {selected && (
        <AddSessionPlanModal
          visible={sessionPlanVisible}
          bookingId={selected.id}
          trainerId={trainerId}
          sessions={(selected.sessions as any[]).map((s: any) => ({ date: s.date, time: s.time }))}
          onClose={() => setSessionPlanVisible(false)}
          onSaved={() => reloadSessionPlans(selected.id)}
        />
      )}

      {/* ── Attachments Modal ── */}
      {selected && (
        <SessionAttachmentsModal
          visible={attachmentsVisible}
          bookingId={selected.id}
          trainerId={trainerId}
          mode="active"
          onClose={() => setAttachmentsVisible(false)}
        />
      )}

      {/* ── Start Choice Modal ── */}
      {pendingStart && (
        <StartChoiceModal
          visible={startChoiceVisible}
          onClose={() => { setStartChoiceVisible(false); setPendingStart(null); }}
          onStartNow={doStartNow}
          onCompleteAssessment={doOpenAssessment}
        />
      )}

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
