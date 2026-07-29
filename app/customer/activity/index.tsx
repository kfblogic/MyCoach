// app/customer/activity/index.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Modal,
  Pressable, ActivityIndicator, RefreshControl,
  Animated, PanResponder, Dimensions, Image, TextInput,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Calendar } from "react-native-calendars";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ClockIcon, CheckCircleIcon, ExclamationCircleIcon,
  CalendarDaysIcon, PlayCircleIcon, XMarkIcon, PlusCircleIcon,
  ChevronRightIcon, ArrowPathIcon, UserCircleIcon,
  BellAlertIcon, StarIcon,
  ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon, ChevronDownIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useBookingsRealtime, EnrichedBooking } from "@hooks/useBookingsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTheme } from "@hooks/useTheme";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import { useTrainingSessionReportsRealtime, type TrainingSessionReport } from "@hooks/useTrainingSessionReportsRealtime";
import { useProfile } from "@hooks/useProfile";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const pad2 = (n: number) => String(n).padStart(2, "0");
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const normalizeHM = (s: string) => {
  if (!s) return "00:00";
  const [h, m] = s.split(":");
  return `${pad2(parseInt(h || "0", 10))}:${pad2(parseInt((m || "0").slice(0, 2), 10))}`;
};
const formatDateID = (d: string) => {
  try {
    return new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", {
      day: "numeric", month: "short", year: "numeric",
    });
  } catch { return d; }
};

// ─── Slot helpers (selaras dgn calendarsessions) ───────────────────────────────
const ADD_SESSION_MIN_LEAD_HOURS = 1;
const ADD_SESSION_ROLLING_DAYS = 90;

const dowNumber = (iso: string) => {
  const js = new Date(`${iso}T00:00:00`).getDay();
  return js === 0 ? 7 : js;
};
const hmToMinutes = (hm: string) => {
  const n = normalizeHM(hm);
  const [h, m] = n.split(":").map((x) => parseInt(x, 10));
  return (h || 0) * 60 + (m || 0);
};
const minutesToHM = (mins: number) => {
  const clamped = Math.max(0, Math.min(1440, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
};
const compareHM = (a: string, b: string) => hmToMinutes(a) - hmToMinutes(b);
const buildSlots = (start: string, end: string, stepMin: number) => {
  const sHM = normalizeHM(start);
  const eHM = normalizeHM(end);
  let s = hmToMinutes(sHM);
  let e = hmToMinutes(eHM);
  if (e <= s) e += 24 * 60; // crossing midnight
  const out: string[] = [];
  let cur = s;
  const step = Math.max(1, stepMin);
  while (cur + step <= e) {
    out.push(minutesToHM(cur % (24 * 60)));
    cur += step;
  }
  return out;
};

type FlowStatus =
  | "pending_payment"
  | "pending_confirmation"
  | "upcoming_confirmed"
  | "ongoing_today"
  | "in_progress"
  | "waiting_confirm"
  | "completed"
  | "cancelled";

type Session = { date: string; time: string; status?: string };

function deriveFlow(booking: EnrichedBooking): FlowStatus {
  if (booking.status_group === "pending_payment") return "pending_payment";
  if (booking.status_group === "cancelled") return "cancelled";

  const sessions = (booking.sessions || []) as Session[];
  const active = sessions.filter(
    (s) => !["completed", "cancelled", "cancel_pending"].includes(s.status || "upcoming")
  );

  if (sessions.every((s) => s.status === "completed")) return "completed";
  if (active.some((s) => s.status === "waiting_customer_confirm")) return "waiting_confirm";
  if (active.some((s) => s.status === "in_progress")) return "in_progress";

  const today = todayStr();
  if (active.some((s) => s.date === today && s.status === "ongoing")) return "ongoing_today";
  if (active.every((s) => s.status === "pending_confirmation")) return "pending_confirmation";
  if (active.some((s) => s.status === "pending_confirmation")) return "pending_confirmation";

  return "upcoming_confirmed";
}

function nextSession(sessions: Session[]): Session | null {
  const today = todayStr();
  const active = sessions.filter(
    (s) => !["completed", "cancelled", "cancel_pending"].includes(s.status || "upcoming")
  );
  const future = active
    .filter((s) => s.date >= today)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  return future[0] || active[0] || null;
}

function canAddSession(sessions: Session[]): boolean {
  const hasLate = sessions.some((s) =>
    ["in_progress", "waiting_customer_confirm"].includes(s.status || "")
  );
  return !hasLate;
}

// ─── Flow Step Indicator ───────────────────────────────────────────────────────
const FLOW_STEPS = [
  { key: "book", label: "Booking" },
  { key: "confirm", label: "Konfirmasi" },
  { key: "train", label: "Latihan" },
  { key: "done", label: "Selesai" },
];

function stepIndexFromFlow(flow: FlowStatus): number {
  if (flow === "pending_payment" || flow === "pending_confirmation") return 0;
  if (flow === "upcoming_confirmed") return 1;
  if (flow === "ongoing_today" || flow === "in_progress") return 2;
  if (flow === "waiting_confirm") return 3;
  if (flow === "completed") return 4;
  return 0;
}

function FlowIndicator({ flow }: { flow: FlowStatus }) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const inactiveDotBg = isLight ? "#F3F4F6" : "#1A1A1A";
  const inactiveDotBorder = isLight ? "#D1D5DB" : "#333";
  const inactiveConnector = isLight ? "#E5E7EB" : "#2A2A2A";
  const inactiveStepNum = isLight ? "#9CA3AF" : "#555";
  const inactiveLabel = isLight ? "#6B7280" : "#444";

  if (flow === "cancelled") return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
      <XMarkIcon size={14} color="#EF4444" />
      <Text style={{ color: "#EF4444", fontSize: 11, fontWeight: "600" }}>Dibatalkan</Text>
    </View>
  );

  const activeStep = stepIndexFromFlow(flow);
  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {FLOW_STEPS.map((step, i) => {
          const isCurrent = i === Math.max(0, activeStep - 1);
          const dotBg = activeStep > i ? "#22c55e20" : i === activeStep - 1 ? "#E7CA6620" : inactiveDotBg;
          const dotBorder = activeStep > i ? "#22c55e" : isCurrent ? "#E7CA66" : inactiveDotBorder;
          return (
            <React.Fragment key={step.key}>
              <View style={{ alignItems: "center" }}>
                <View style={{
                  width: 22, height: 22, borderRadius: 11,
                  backgroundColor: dotBg,
                  borderWidth: 1.5, borderColor: dotBorder,
                  alignItems: "center", justifyContent: "center",
                }}>
                  {activeStep > i ? (
                    <CheckCircleIcon size={12} color="#22c55e" />
                  ) : (
                    <Text style={{
                      color: isCurrent ? "#E7CA66" : inactiveStepNum,
                      fontSize: 9, fontWeight: "700",
                    }}>{i + 1}</Text>
                  )}
                </View>
                <Text style={{
                  fontSize: 8,
                  color: activeStep > i ? "#22c55e" : isCurrent ? "#E7CA66" : inactiveLabel,
                  marginTop: 3, fontWeight: "600",
                }}>{step.label}</Text>
              </View>
              {i < FLOW_STEPS.length - 1 && (
                <View style={{
                  flex: 1, height: 1.5,
                  backgroundColor: activeStep > i + 1 ? "#22c55e" : inactiveConnector,
                  marginBottom: 10, marginHorizontal: 2,
                }} />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ flow }: { flow: FlowStatus }) {
  const cfg: Record<FlowStatus, { label: string; color: string; bg: string }> = {
    pending_payment:       { label: "Menunggu Pembayaran", color: "#F59E0B", bg: "#F59E0B15" },
    pending_confirmation:  { label: "Menunggu Konfirmasi Trainer", color: "#F59E0B", bg: "#F59E0B15" },
    upcoming_confirmed:    { label: "Dikonfirmasi — Terjadwal", color: "#22c55e", bg: "#22c55e15" },
    ongoing_today:         { label: "Hari Ini", color: "#3b82f6", bg: "#3b82f615" },
    in_progress:           { label: "Sedang Berlangsung", color: "#a855f7", bg: "#a855f715" },
    waiting_confirm:       { label: "Menunggu Konfirmasi Anda", color: "#E7CA66", bg: "#E7CA6615" },
    completed:             { label: "Selesai", color: "#10B981", bg: "#10B98115" },
    cancelled:             { label: "Dibatalkan", color: "#EF4444", bg: "#EF444415" },
  };
  const c = cfg[flow];
  return (
    <View style={{
      alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3,
      borderRadius: 20, backgroundColor: c.bg,
      borderWidth: 1, borderColor: c.color + "50",
    }}>
      <Text style={{ color: c.color, fontSize: 10, fontWeight: "700" }}>{c.label}</Text>
    </View>
  );
}

// ─── Per-session status info ───────────────────────────────────────────────────
function sessionStatusInfo(status?: string): { label: string; color: string } {
  switch (status) {
    case "pending_confirmation": return { label: "Menunggu Konfirmasi", color: "#F59E0B" };
    case "ongoing": return { label: "Hari Ini", color: "#3b82f6" };
    case "in_progress": return { label: "Berlangsung", color: "#a855f7" };
    case "waiting_customer_confirm": return { label: "Konfirmasi Anda", color: "#E7CA66" };
    case "completed": return { label: "Selesai", color: "#10B981" };
    case "cancelled":
    case "cancel_pending": return { label: "Dibatalkan", color: "#EF4444" };
    default: return { label: "Terjadwal", color: "#22c55e" }; // upcoming / no-status
  }
}

// ─── Booking Card ─────────────────────────────────────────────────────────────
function BookingCard({
  booking,
  onAction,
  onAddSession,
  onTapSession,
}: {
  booking: EnrichedBooking;
  onAction: (booking: EnrichedBooking, flow: FlowStatus) => void;
  onAddSession: (booking: EnrichedBooking) => void;
  onTapSession: (booking: EnrichedBooking, session: Session) => void;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const flow = deriveFlow(booking);
  const next = nextSession(booking.sessions as Session[]);
  const showAddSession = (flow === "upcoming_confirmed" || flow === "ongoing_today") &&
    canAddSession(booking.sessions as Session[]);

  const pendingSessions = (booking.sessions as Session[]).filter(
    (s) => s.status === "pending_confirmation"
  ).length;

  const completedSessions = (booking.sessions as Session[]).filter(
    (s) => s.status === "completed"
  ).length;

  const totalSessions = booking.sessions.length;

  // sesi diurutkan tanggal+jam untuk tampilan detail
  const sortedSessions = useMemo(
    () => [...(booking.sessions as Session[])].sort((a, b) =>
      `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
    ),
    [booking.sessions]
  );

  // jumlah status berbeda → tandai booking dengan campuran status
  const distinctStatuses = useMemo(() => {
    const set = new Set(
      (booking.sessions as Session[]).map((s) => s.status || "upcoming")
    );
    return set.size;
  }, [booking.sessions]);
  const isMixed = distinctStatuses > 1;

  const actionLabel: Partial<Record<FlowStatus, string>> = {
    waiting_confirm: "Konfirmasi & Beri Feedback",
    ongoing_today: "Lihat Detail",
    in_progress: "Latihan Berlangsung",
  };

  const actionColor: Partial<Record<FlowStatus, string>> = {
    waiting_confirm: "#E7CA66",
    ongoing_today: "#3b82f6",
    in_progress: "#a855f7",
  };

  return (
    <View style={{
      backgroundColor: colors.surface, borderRadius: 20, marginBottom: 12,
      borderWidth: 1,
      borderColor: flow === "waiting_confirm" ? "#E7CA6640"
        : flow === "in_progress" ? "#a855f740"
        : flow === "pending_confirmation" ? "#F59E0B30"
        : colors.border,
      overflow: "hidden",
    }}>
      {/* Top accent bar */}
      {flow === "waiting_confirm" && (
        <View style={{ height: 3, backgroundColor: "#E7CA66" }} />
      )}
      {flow === "in_progress" && (
        <View style={{ height: 3, backgroundColor: "#a855f7" }} />
      )}
      {flow === "pending_confirmation" && (
        <View style={{ height: 3, backgroundColor: "#F59E0B" }} />
      )}

      <View style={{ padding: wp("4%") }}>
        {/* Header row */}
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 }}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 3 }}>
              <View style={{
                width: 28, height: 28, borderRadius: 14,
                backgroundColor: "#2A2110", borderWidth: 1, borderColor: "#E7CA6640",
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: 12 }}>
                  {booking.coach_name[0]?.toUpperCase() || "T"}
                </Text>
              </View>
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: wp("3.8%") }} numberOfLines={1}>
                {booking.coach_name}
              </Text>
            </View>
            <Text style={{ color: colors.subtext, fontSize: wp("3%") }} numberOfLines={1}>
              {booking.category_names[0] || "Personal Coaching"}
            </Text>
          </View>
          <StatusBadge flow={flow} />
        </View>

        {/* Flow indicator */}
        <FlowIndicator flow={flow} />

        {/* Session info */}
        <View style={{
          flexDirection: "row", justifyContent: "space-between",
          marginTop: 12, paddingTop: 10,
          borderTopWidth: 1, borderTopColor: colors.border,
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <CalendarDaysIcon size={13} color="#888" />
            <Text style={{ color: colors.subtext, fontSize: 11 }}>
              {next ? `${formatDateID(next.date)} • ${normalizeHM(next.time)}` : "Tidak ada jadwal"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ color: colors.placeholder, fontSize: 10 }}>{completedSessions}/{totalSessions} sesi</Text>
            {pendingSessions > 0 && (
              <View style={{
                backgroundColor: "#F59E0B20", paddingHorizontal: 6, paddingVertical: 1,
                borderRadius: 8, borderWidth: 1, borderColor: "#F59E0B40",
              }}>
                <Text style={{ color: "#F59E0B", fontSize: 9 }}>+{pendingSessions} pending</Text>
              </View>
            )}
          </View>
        </View>

        {/* Toggle detail sesi (selalu bisa dibuka jika >1 sesi) */}
        {totalSessions > 1 && (
          <TouchableOpacity
            onPress={() => setExpanded((v) => !v)}
            activeOpacity={0.7}
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "center",
              gap: 5, marginTop: 10,
              paddingVertical: 7, borderRadius: 10,
              backgroundColor: colors.surfaceMuted,
              borderWidth: 1, borderColor: colors.border,
            }}
          >
            <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "600" }}>
              {expanded ? "Sembunyikan detail sesi" : `Lihat detail ${totalSessions} sesi`}
            </Text>
            {isMixed && !expanded && (
              <View style={{
                paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6,
                backgroundColor: "#F59E0B20",
              }}>
                <Text style={{ color: "#F59E0B", fontSize: 8, fontWeight: "700" }}>status campuran</Text>
              </View>
            )}
            <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}>
              <ChevronDownIcon size={13} color="#E7CA66" />
            </View>
          </TouchableOpacity>
        )}

        {/* Detail sesi per-sesi dgn status masing-masing */}
        {expanded && totalSessions > 1 && (
          <View style={{ marginTop: 8, gap: 6 }}>
            {sortedSessions.map((s, i) => {
              const info = sessionStatusInfo(s.status);
              return (
                <TouchableOpacity
                  key={`${s.date}-${s.time}-${i}`}
                  activeOpacity={0.8}
                  onPress={() => onTapSession(booking, s)}
                  style={{
                    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10,
                    backgroundColor: colors.surfaceMuted,
                    borderWidth: 1, borderColor: colors.border,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    <Text style={{ color: colors.placeholder, fontSize: 10, fontWeight: "700", width: 18 }}>
                      {i + 1}.
                    </Text>
                    <CalendarDaysIcon size={12} color={colors.subtext} />
                    <Text style={{ color: colors.text, fontSize: 11 }} numberOfLines={1}>
                      {formatDateID(s.date)} • {normalizeHM(s.time)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={{
                      paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20,
                      backgroundColor: info.color + "18",
                      borderWidth: 1, borderColor: info.color + "50",
                    }}>
                      <Text style={{ color: info.color, fontSize: 9, fontWeight: "700" }}>{info.label}</Text>
                    </View>
                    <ChevronRightIcon size={12} color={colors.subtext} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Action buttons */}
        <View style={{ marginTop: 12, gap: 8 }}>
          {actionLabel[flow] && (
            <TouchableOpacity
              onPress={() => onAction(booking, flow)}
              style={{
                backgroundColor: (actionColor[flow] || "#E7CA66") + "18",
                borderWidth: 1,
                borderColor: (actionColor[flow] || "#E7CA66") + "60",
                borderRadius: 12, padding: 12,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
              }}
            >
              {flow === "waiting_confirm" && <StarIcon size={14} color="#E7CA66" />}
              {flow === "in_progress" && <PlayCircleIcon size={14} color="#a855f7" />}
              <Text style={{
                color: actionColor[flow] || "#E7CA66",
                fontWeight: "700", fontSize: wp("3.3%"),
              }}>{actionLabel[flow]}</Text>
            </TouchableOpacity>
          )}

          {showAddSession && (
            <TouchableOpacity
              onPress={() => onAddSession(booking)}
              style={{
                borderWidth: 1, borderColor: "#E7CA6620",
                borderRadius: 12, padding: 10,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
                borderStyle: "dashed",
              }}
            >
              <PlusCircleIcon size={14} color="#E7CA66" />
              <Text style={{ color: "#E7CA66", fontWeight: "600", fontSize: wp("3%") }}>
                Tambah Sesi
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// ─── Add Session Modal ────────────────────────────────────────────────────────
const SCREEN_H = Dimensions.get("window").height;

function AddSessionModal({
  visible,
  booking,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  booking: EnrichedBooking | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const calcSeqRef = useRef(0);

  const { items: availability } = useTrainerAvailabilityRealtime(booking?.coach_id || undefined);

  // ── Swipe-down sheet ──
  const translateY = useRef(new Animated.Value(0)).current;
  const closeSheet = useCallback(() => {
    Animated.timing(translateY, { toValue: SCREEN_H, duration: 220, useNativeDriver: true }).start(() => {
      onClose();
    });
  }, [translateY, onClose]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) translateY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 0.8) {
          closeSheet();
        } else {
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        }
      },
    })
  ).current;

  // reset state tiap kali modal dibuka
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      setSelectedDate("");
      setSelectedTime("");
      setAvailableSlots([]);
    }
  }, [visible, translateY]);

  // match availability window dgn kategori booking (null = umum → match)
  const matchCategory = useCallback(
    (row: any) => {
      const want = booking?.category_id ? String(booking.category_id) : null;
      const have = row?.service_category_id ? String(row.service_category_id) : null;
      if (have === null || want === null) return true;
      return have === want;
    },
    [booking?.category_id]
  );

  // Window waktu: 1-2 jam setelah sesi terakhir selesai (durasi default 60 menit)
  const lastSessionInfo = useMemo(() => {
    if (!booking?.sessions) return null;
    const sessions = (booking.sessions as any[])
      .filter((s) => s.date && s.time)
      .sort((a, b) => {
        const dc = b.date.localeCompare(a.date);
        return dc !== 0 ? dc : b.time.localeCompare(a.time);
      });
    if (!sessions.length) return null;
    const last = sessions[0];
    const [h, m] = last.time.split(":").map(Number);
    const lastStartMin = h * 60 + m;
    const lastEndMin = lastStartMin + 60; // default 60 menit per sesi
    return {
      date: last.date,
      windowStartMin: lastEndMin,
      windowEndMin: lastEndMin + 120,
    };
  }, [booking?.sessions]);

  // Auto-set tanggal ke hari sesi terakhir saat modal dibuka
  useEffect(() => {
    if (visible && lastSessionInfo?.date && !selectedDate) {
      setSelectedDate(lastSessionInfo.date);
    }
  }, [visible, lastSessionInfo?.date]);

  // disabled map kalender: tanggal lampau + hari tanpa availability (rolling 90 hari)
  const calendarMarked = useMemo(() => {
    const marked: Record<string, any> = {};
    if (!availability.length) return marked;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const availDows = new Set<number>();
    availability.forEach((row: any) => {
      const days = Array.isArray(row.days) ? row.days.map((d: any) => Number(d)) : [];
      days.forEach((d: number) => availDows.add(d));
    });
    for (let i = 0; i <= ADD_SESSION_ROLLING_DAYS; i++) {
      const d = new Date(today); d.setDate(today.getDate() + i);
      const iso = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      if (!availDows.has(dowNumber(iso))) {
        marked[iso] = { disabled: true, disableTouchEvent: true };
      }
    }
    return marked;
  }, [availability]);

  const markedDates = useMemo(() => {
    const m = { ...calendarMarked };
    if (selectedDate) {
      m[selectedDate] = {
        ...(m[selectedDate] || {}),
        selected: true,
        selectedColor: "#E7CA66",
        disableTouchEvent: false,
      };
    }
    return m;
  }, [calendarMarked, selectedDate]);

  // hitung slot tersedia saat tanggal dipilih
  useEffect(() => {
    const run = async () => {
      if (!selectedDate || !booking?.coach_id) {
        setAvailableSlots([]);
        return;
      }
      const mySeq = ++calcSeqRef.current;
      setSlotsLoading(true);
      try {
        // 1) jam bentrok dari semua booking aktif trainer + sesi booking ini sendiri
        const { data } = await supabase
          .from("bookings")
          .select("id, sessions, status")
          .eq("trainer_id", booking.coach_id)
          .in("status", ["ongoing", "upcoming"]);

        const times: string[] = [];
        (data || []).forEach((b: any) => {
          const ss: any[] = Array.isArray(b.sessions) ? b.sessions : [];
          ss.forEach((s) => {
            if (["cancelled", "cancel_pending", "completed"].includes(s?.status)) return;
            if (s?.date === selectedDate && s?.time) times.push(normalizeHM(s.time));
          });
        });
        (booking.sessions || []).forEach((s: any) => {
          if (["cancelled", "cancel_pending", "completed"].includes(s?.status)) return;
          if (s?.date === selectedDate && s?.time) times.push(normalizeHM(s.time));
        });
        const busy = new Set(times);

        // 2) slot dari availability (filter kategori, fallback ke umum)
        const dow = dowNumber(selectedDate);
        const windowsRaw = availability.filter((row: any) => {
          const days = Array.isArray(row.days) ? row.days.map((d: any) => Number(d)) : [];
          return days.includes(dow);
        });
        const windowsCat = windowsRaw.filter((row: any) => matchCategory(row));
        const windows = windowsCat.length > 0 ? windowsCat : windowsRaw;
        let all = windows.flatMap((w: any) =>
          buildSlots(w.start_time, w.end_time, Number(w.duration_minutes) || 60)
        );

        // 3) filter bentrok + lead-time + window 1-2 jam setelah sesi terakhir selesai
        all = all.filter((hm) => !busy.has(hm));
        const now = new Date();
        let slots = all.filter((hm) => {
          const [h, m] = hm.split(":").map((x) => parseInt(x, 10));
          const dt = new Date(`${selectedDate}T00:00:00`);
          dt.setHours(h, m, 0, 0);
          const diffH = (dt.getTime() - now.getTime()) / (1000 * 60 * 60);
          return diffH >= ADD_SESSION_MIN_LEAD_HOURS;
        });
        // Filter ke window jika ada info sesi terakhir (date matches)
        if (lastSessionInfo && selectedDate === lastSessionInfo.date) {
          slots = slots.filter((hm) => {
            const [h, m] = hm.split(":").map(Number);
            const totalMin = h * 60 + m;
            return totalMin >= lastSessionInfo.windowStartMin && totalMin <= lastSessionInfo.windowEndMin;
          });
        }

        if (calcSeqRef.current === mySeq) {
          setAvailableSlots(Array.from(new Set(slots)).sort(compareHM));
        }
      } catch {
        if (calcSeqRef.current === mySeq) setAvailableSlots([]);
      } finally {
        setSlotsLoading(false);
      }
    };
    run();
  }, [selectedDate, booking?.coach_id, booking?.sessions, availability, matchCategory, lastSessionInfo]);

  const handleAdd = async () => {
    if (!booking) return;
    if (!selectedDate) {
      showAppAlert({ type: "warning", title: "Pilih Tanggal", message: "Pilih tanggal sesi terlebih dahulu." });
      return;
    }
    if (!selectedTime) {
      showAppAlert({ type: "warning", title: "Pilih Waktu", message: "Pilih jam sesi dari slot yang tersedia." });
      return;
    }
    // Tulis sesi ke AsyncStorage agar booking page auto-load & hitung harga
    await AsyncStorage.setItem("booking_sessions", JSON.stringify([
      { date: selectedDate, time: selectedTime, status: "pending_confirmation" },
    ]));
    onClose();
    router.push({
      pathname: "/customer/booking",
      params: {
        coachId: booking.coach_id,
        serviceCategoryId: booking.category_id ?? "",
        serviceCategoryName: booking.category_names?.[0] ?? "",
        skipTnc: "true",
      },
    });
  };

  const todayISO = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  })();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={closeSheet}>
      <View style={{ flex: 1, backgroundColor: "#000000AA", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={closeSheet} />
        <Animated.View
          style={{
            transform: [{ translateY }],
            backgroundColor: colors.surface,
            borderTopLeftRadius: 28, borderTopRightRadius: 28,
            borderTopWidth: 1, borderColor: "#E7CA6620",
            maxHeight: SCREEN_H * 0.88,
            paddingBottom: hp("3%"),
          }}
        >
          {/* Drag handle (swipe down to close) */}
          <View {...panResponder.panHandlers} style={{ paddingTop: 10, paddingBottom: 6, alignItems: "center" }}>
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: isLight ? "#D1D5DB" : "#444" }} />
          </View>

          <View style={{ paddingHorizontal: wp("6%") }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: wp("4.5%") }}>Tambah Sesi</Text>
                <Text style={{ color: colors.subtext, fontSize: 11, marginTop: 2 }}>
                  {booking?.coach_name} • {booking?.category_names[0] || "Gym"}
                </Text>
              </View>
              <Pressable onPress={closeSheet} style={{
                width: 32, height: 32, borderRadius: 16,
                backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center",
              }}>
                <XMarkIcon size={16} color={colors.subtext} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={{ paddingHorizontal: wp("6%") }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: hp("2%") }}
          >
            <View style={{
              backgroundColor: isLight ? "#FFFBEB" : "#1A1000", borderRadius: 12, padding: 12,
              borderWidth: 1, borderColor: "#F59E0B30", marginBottom: 18,
              flexDirection: "row", gap: 8,
            }}>
              <ExclamationCircleIcon size={16} color="#F59E0B" style={{ marginTop: 1 }} />
              <Text style={{ color: isLight ? "#92400E" : "#FDE68A", fontSize: 11, flex: 1, lineHeight: 17 }}>
                Sesi tambahan akan menunggu konfirmasi trainer sebelum aktif.
              </Text>
            </View>

            {/* Kalender tanggal */}
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: wp("3.5%"), marginBottom: 8 }}>
              Pilih Tanggal
            </Text>
            <View style={{
              borderRadius: 16, overflow: "hidden", marginBottom: 18,
              borderWidth: 1, borderColor: colors.border,
            }}>
              <Calendar
                minDate={todayISO}
                onDayPress={(day: any) => {
                  setSelectedDate(day.dateString);
                  setSelectedTime("");
                }}
                markedDates={markedDates}
                theme={{
                  calendarBackground: colors.surface,
                  dayTextColor: colors.text,
                  monthTextColor: colors.text,
                  textDisabledColor: isLight ? "#D1D5DB" : "#3A3A3A",
                  todayTextColor: "#E7CA66",
                  selectedDayBackgroundColor: "#E7CA66",
                  selectedDayTextColor: "#111",
                  arrowColor: "#E7CA66",
                  textSectionTitleColor: colors.subtext,
                }}
              />
            </View>

            {/* Slot waktu */}
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: wp("3.5%"), marginBottom: 8 }}>
              Pilih Waktu
            </Text>

            {!selectedDate ? (
              <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 8 }}>
                Pilih tanggal dulu untuk melihat jam tersedia.
              </Text>
            ) : slotsLoading ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <ActivityIndicator color="#E7CA66" size="small" />
                <Text style={{ color: colors.subtext, fontSize: 12 }}>Memuat slot tersedia...</Text>
              </View>
            ) : availableSlots.length === 0 ? (
              <View style={{
                padding: 16, borderRadius: 12, borderWidth: 1, borderStyle: "dashed",
                borderColor: colors.border, marginBottom: 8,
              }}>
                <Text style={{ color: colors.subtext, fontSize: 12, textAlign: "center" }}>
                  Tidak ada slot tersedia pada tanggal ini.
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                {availableSlots.map((hm) => {
                  const active = selectedTime === hm;
                  return (
                    <TouchableOpacity
                      key={hm}
                      onPress={() => setSelectedTime(hm)}
                      activeOpacity={0.8}
                      style={{
                        paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12,
                        borderWidth: 1.5,
                        borderColor: active ? "#E7CA66" : colors.border,
                        backgroundColor: active ? "#E7CA6620" : colors.surfaceMuted,
                        flexDirection: "row", alignItems: "center", gap: 5,
                      }}
                    >
                      <ClockIcon size={13} color={active ? "#E7CA66" : colors.subtext} />
                      <Text style={{
                        color: active ? "#E7CA66" : colors.text,
                        fontSize: 13, fontWeight: active ? "700" : "500",
                      }}>{hm}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              onPress={handleAdd}
              disabled={loading || !selectedDate || !selectedTime}
              activeOpacity={0.9}
              style={{ borderRadius: 14, overflow: "hidden", marginTop: 16, opacity: (!selectedDate || !selectedTime) ? 0.5 : 1 }}
            >
              <LinearGradient
                colors={loading ? ["#555", "#333"] : ["#E7CA66", "#C79B44"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{ padding: 15, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
              >
                {loading ? <ActivityIndicator color="#fff" size="small" /> : <PlusCircleIcon size={18} color="#111" />}
                <Text style={{ color: "#111", fontWeight: "800", fontSize: wp("3.8%") }}>
                  {loading ? "Mengirim..." : "Kirim Permintaan Sesi"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, count, color = "#E7CA66" }: { title: string; count: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12, marginTop: 8 }}>
      <View style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: color }} />
      <Text style={{ color: colors.text, fontWeight: "800", fontSize: wp("4%") }}>{title}</Text>
      <View style={{
        paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10,
        backgroundColor: color + "20",
      }}>
        <Text style={{ color, fontSize: 11, fontWeight: "700" }}>{count}</Text>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function MyActivity() {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const { gymOnly } = useLocalSearchParams<{ gymOnly?: string }>();
  const isGymOnly = gymOnly === "true";
  const { bookings: allBookings, loading, reload } = useBookingsRealtime();
  const { unreadCount } = useNotifications();
  const { user, profile } = useProfile();
  const { reports } = useTrainingSessionReportsRealtime({ customerId: user?.id ?? undefined });

  // State untuk detail sesi + complaint + photo viewer
  const [detailInfo, setDetailInfo] = useState<{ booking: EnrichedBooking; session: Session; report: TrainingSessionReport | null } | null>(null);
  const [kendalaInfo, setKendalaInfo] = useState<{ booking: EnrichedBooking; session: Session; report: TrainingSessionReport | null } | null>(null);

  // Map report by bookingId-date-time
  const reportBySlot = useMemo(() => {
    const map = new Map<string, TrainingSessionReport>();
    reports.forEach((r) => {
      const key = `${r.booking_id}-${r.session_date}-${normalizeHM(r.session_time ?? "")}`;
      map.set(key, r);
    });
    return map;
  }, [reports]);

  const handleTapSession = useCallback((booking: EnrichedBooking, session: Session) => {
    const key = `${booking.id}-${session.date}-${normalizeHM(session.time)}`;
    const report = reportBySlot.get(key) ?? null;
    setDetailInfo({ booking, session, report });
  }, [reportBySlot]);

  const bookings = useMemo(() => {
    if (!isGymOnly) return allBookings;
    return allBookings.filter((b) =>
      b.category_names?.some((n: string) =>
        n.toLowerCase().includes("gym") ||
        n.toLowerCase().includes("fitness") ||
        n.toLowerCase().includes("personal training")
      )
    );
  }, [allBookings, isGymOnly]);
  const [addSessionBooking, setAddSessionBooking] = useState<EnrichedBooking | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  // Categorize by flow
  const categorized = useMemo(() => {
    const needsAction: EnrichedBooking[] = [];
    const active: EnrichedBooking[] = [];
    const pending: EnrichedBooking[] = [];
    const history: EnrichedBooking[] = [];

    bookings.forEach((b) => {
      const flow = deriveFlow(b);
      if (flow === "waiting_confirm") needsAction.push(b);
      else if (flow === "in_progress" || flow === "ongoing_today") active.push(b);
      else if (flow === "pending_confirmation" || flow === "upcoming_confirmed") pending.push(b);
      else history.push(b);
    });

    return { needsAction, active, pending, history };
  }, [bookings]);

  const totalSessions = useMemo(() =>
    bookings.reduce((sum, b) => sum + (b.sessions || []).length, 0), [bookings]);

  const completedSessions = useMemo(() =>
    bookings.reduce((sum, b) =>
      sum + (b.sessions || []).filter((s: any) => s.status === "completed").length, 0), [bookings]);

  const handleAction = (booking: EnrichedBooking, flow: FlowStatus) => {
    if (flow === "waiting_confirm") {
      const waitingSession = (booking.sessions as Session[]).find(
        (s) => s.status === "waiting_customer_confirm"
      );
      router.push({
        pathname: "/customer/feedback",
        params: {
          bookingId: booking.id,
          trainerId: booking.coach_id,
          coachName: booking.coach_name,
          category: booking.category_names[0] || "Gym",
          date: waitingSession?.date || "",
          time: waitingSession?.time || "",
        },
      });
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: isLight ? "#FAFAFA" : "#0A0A0C" }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: hp("5%") }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" />
        }
      >
        {/* ── Header ── */}
        <LinearGradient
          colors={isLight ? ["#FFFBEB", "#FFF3D6"] : ["#1A1500", "#0F0F0F"]}
          style={{ paddingHorizontal: wp("5%"), paddingTop: hp("1.5%"), paddingBottom: hp("3%") }}
        >
          {/* Top bar: back + chat (simetris & responsif) */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: hp("2%") }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.back()}
              style={{
                width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"),
                alignItems: "center", justifyContent: "center",
                backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border,
              }}
            >
              <ArrowLeftIcon size={wp("5.5%")} color="#D6B24E" />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/customer/message/CustomerChatList")}
              style={{
                width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"),
                alignItems: "center", justifyContent: "center",
                backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border,
              }}
            >
              <ChatBubbleOvalLeftEllipsisIcon size={wp("5.5%")} color="#D6B24E" />
              {unreadCount > 0 && (
                <View style={{
                  position: "absolute", top: wp("2.5%"), right: wp("2.5%"),
                  width: wp("2.5%"), height: wp("2.5%"), borderRadius: wp("1.25%"),
                  backgroundColor: "#EF4444",
                }} />
              )}
            </TouchableOpacity>
          </View>

          <Text style={{ color: "#C79B44", fontWeight: "800", fontSize: wp("7%") }}>
            {isGymOnly ? "Activity Gym" : "My Activity"}
          </Text>
          <Text style={{ color: colors.subtext, fontSize: wp("3%"), marginTop: 4 }}>
            {isGymOnly ? "Semua booking gym Anda" : "Pantau semua sesi pelatihan Anda"}
          </Text>

          <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
            {[
              { label: "Total Sesi", value: totalSessions, color: "#E7CA66" },
              { label: "Selesai", value: completedSessions, color: "#22c55e" },
              { label: "Perlu Aksi", value: categorized.needsAction.length, color: "#a855f7" },
            ].map((stat) => (
              <View key={stat.label} style={{
                flex: 1, backgroundColor: colors.surface, borderRadius: 14,
                padding: 14, borderWidth: 1, borderColor: stat.color + "20",
              }}>
                <Text style={{ color: stat.color, fontWeight: "800", fontSize: wp("6%") }}>
                  {stat.value}
                </Text>
                <Text style={{ color: colors.subtext, fontSize: wp("2.8%"), marginTop: 2 }}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        <View style={{ paddingHorizontal: wp("5%"), paddingTop: hp("2%") }}>

          {loading && !refreshing && (
            <View style={{ alignItems: "center", padding: 40 }}>
              <ActivityIndicator color="#E7CA66" size="large" />
              <Text style={{ color: colors.subtext, marginTop: 12, fontSize: 13 }}>Memuat aktivitas...</Text>
            </View>
          )}

          {/* ── Perlu Tindakan ── */}
          {categorized.needsAction.length > 0 && (
            <View style={{ marginBottom: 8 }}>
              <SectionHeader
                title="Perlu Konfirmasi Anda"
                count={categorized.needsAction.length}
                color="#E7CA66"
              />
              <View style={{
                backgroundColor: "#1A1000", borderRadius: 16, padding: 14,
                borderWidth: 1, borderColor: "#E7CA6625", marginBottom: 12,
                flexDirection: "row", gap: 10,
              }}>
                <BellAlertIcon size={18} color="#E7CA66" />
                <Text style={{ color: "#FDE68A", fontSize: 12, flex: 1, lineHeight: 18 }}>
                  Trainer sudah menyelesaikan sesi. Konfirmasi selesai dan beri feedback untuk melanjutkan.
                </Text>
              </View>
              {categorized.needsAction.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  onAction={handleAction}
                  onAddSession={setAddSessionBooking}
                  onTapSession={handleTapSession}
                />
              ))}
            </View>
          )}

          {/* ── Sedang Berlangsung ── */}
          {categorized.active.length > 0 && (
            <View style={{ marginBottom: 8 }}>
              <SectionHeader title="Sedang Berlangsung" count={categorized.active.length} color="#a855f7" />
              {categorized.active.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  onAction={handleAction}
                  onAddSession={setAddSessionBooking}
                  onTapSession={handleTapSession}
                />
              ))}
            </View>
          )}

          {/* ── Aktif & Terjadwal ── */}
          {categorized.pending.length > 0 && (
            <View style={{ marginBottom: 8 }}>
              <SectionHeader title="Aktif & Terjadwal" count={categorized.pending.length} color="#3b82f6" />
              {categorized.pending.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  onAction={handleAction}
                  onAddSession={setAddSessionBooking}
                  onTapSession={handleTapSession}
                />
              ))}
            </View>
          )}

          {/* ── Riwayat ── */}
          {categorized.history.length > 0 && (
            <View style={{ marginBottom: 8 }}>
              <SectionHeader title="Riwayat" count={categorized.history.length} color="#555" />
              {categorized.history.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  onAction={handleAction}
                  onAddSession={setAddSessionBooking}
                  onTapSession={handleTapSession}
                />
              ))}
            </View>
          )}

          {/* Empty state */}
          {!loading && bookings.length === 0 && (
            <View style={{
              alignItems: "center", padding: hp("6%"),
              borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1,
              borderColor: colors.border, borderStyle: "dashed",
            }}>
              <View style={{
                width: 72, height: 72, borderRadius: 36,
                backgroundColor: isLight ? "#F3F4F6" : "#1A1A1A",
                borderWidth: 1, borderColor: "#E7CA6630",
                alignItems: "center", justifyContent: "center", marginBottom: 4,
              }}>
                <CalendarDaysIcon size={36} color={isLight ? "#D1D5DB" : "#333"} />
              </View>
              <Text style={{ color: colors.subtext, fontSize: wp("4%"), fontWeight: "700", marginTop: 16 }}>
                Belum Ada Aktivitas
              </Text>
              <Text style={{ color: colors.placeholder, fontSize: 12, textAlign: "center", marginTop: 8, lineHeight: 18 }}>
                Booking sesi latihan gym pertama Anda untuk mulai.
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/customer/gym" as any)}
                style={{
                  marginTop: 20, backgroundColor: "#E7CA6620",
                  borderWidth: 1, borderColor: "#E7CA6640",
                  paddingHorizontal: 24, paddingVertical: 12, borderRadius: 30,
                }}
              >
                <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13 }}>
                  Cari Trainer Gym
                </Text>
              </TouchableOpacity>
            </View>
          )}

        </View>
      </ScrollView>

      <AddSessionModal
        visible={!!addSessionBooking}
        booking={addSessionBooking}
        onClose={() => setAddSessionBooking(null)}
        onSuccess={reload}
      />

      {/* ── Session Detail Modal ── */}
      <SessionDetailModal
        info={detailInfo}
        colors={colors}
        onClose={() => setDetailInfo(null)}
        onAjukanKendala={(info) => { setDetailInfo(null); setKendalaInfo(info); }}
        onKonfirmasi={(info) => {
          setDetailInfo(null);
          router.push({
            pathname: "/customer/feedback",
            params: {
              bookingId: info.booking.id,
              trainerId: info.booking.coach_id,
              coachName: info.booking.coach_name,
              category: info.booking.category_names?.[0] ?? "",
              sessionDate: info.session.date,
              sessionTime: normalizeHM(info.session.time),
            },
          });
        }}
      />

      {/* ── Ajukan Kendala Modal ── */}
      <AjukanKendalaActivity
        info={kendalaInfo}
        customerName={profile?.full_name ?? ""}
        colors={colors}
        onClose={() => setKendalaInfo(null)}
      />

    </SafeAreaView>
  );
}

// ─── Session Detail Modal ─────────────────────────────────────────────────────
type DetailInfo = { booking: EnrichedBooking; session: Session; report: TrainingSessionReport | null };

function SessionDetailModal({
  info,
  colors,
  onClose,
  onAjukanKendala,
  onKonfirmasi,
}: {
  info: DetailInfo | null;
  colors: any;
  onClose: () => void;
  onAjukanKendala: (info: DetailInfo) => void;
  onKonfirmasi: (info: DetailInfo) => void;
}): React.ReactNode {
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [localPhotoUrl, setLocalPhotoUrl] = useState<string | null>(null);
  const isWaiting = info?.session.status === "waiting_customer_confirm";

  useEffect(() => {
    if (!info) { setLocalPhotoUrl(null); return; }
    const paths = info?.report?.photo_path;
    if (!paths?.length) { setPhotoUrls([]); return; }
    (async () => {
      const urls = await Promise.all(
        (paths as string[]).map(async (p) => {
          const { data } = await supabase.storage.from("training-session-photos").createSignedUrl(p, 3600);
          return data?.signedUrl ?? "";
        })
      );
      setPhotoUrls(urls.filter(Boolean));
    })();
  }, [info?.report?.photo_path, info]);

  return (
    <Modal visible={!!info} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={onClose}>
        {/* Photo viewer overlay — dalam Modal yang sama */}
        {localPhotoUrl ? (
          <Pressable
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.95)", zIndex: 999, justifyContent: "center", alignItems: "center" }}
            onPress={() => setLocalPhotoUrl(null)}
          >
            <Image source={{ uri: localPhotoUrl }} style={{ width: "100%", height: "70%" }} resizeMode="contain" />
            <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 16 }}>Tap untuk tutup</Text>
          </Pressable>
        ) : null}
        {info ? (() => {
          const { booking, session, report } = info;
          const sessionStatus = sessionStatusInfo(session.status);
          return <Pressable
          style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" }}
          onPress={(e) => e.stopPropagation()}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16 }}>{info.booking.category_names?.[0] ?? "Detail Sesi"}</Text>
                <Text style={{ color: colors.subtext, fontSize: 12, marginTop: 2 }}>{info.booking.coach_name} • {formatDateID(info.session.date)} {normalizeHM(info.session.time)}</Text>
              </View>
              <TouchableOpacity onPress={onClose}><XMarkIcon color={colors.subtext} size={22} /></TouchableOpacity>
            </View>

            {/* Status badge */}
            <View style={{ alignSelf: "flex-start", backgroundColor: sessionStatus.color + "18", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: sessionStatus.color + "40", marginBottom: 16 }}>
              <Text style={{ color: sessionStatus.color, fontSize: 11, fontWeight: "700" }}>{sessionStatus.label}</Text>
            </View>

            {/* Info konfirmasi */}
            {isWaiting && (
              <View style={{ backgroundColor: "#E7CA6612", borderRadius: 12, borderWidth: 1, borderColor: "#E7CA6630", padding: 12, marginBottom: 16 }}>
                <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: 12 }}>
                  {report ? "Periksa laporan dan bukti di bawah, lalu tekan Konfirmasi Selesai." : "Trainer telah menyelesaikan sesi. Konfirmasi untuk melanjutkan."}
                </Text>
              </View>
            )}

            {/* Laporan latihan */}
            {report ? (
              <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 16 }}>
                <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: 14, marginBottom: 12 }}>Laporan Latihan</Text>

                <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.subtext, fontSize: 10 }}>Durasi</Text>
                    <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16 }}>{report.duration_minutes ?? 0} mnt</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.subtext, fontSize: 10 }}>Kalori</Text>
                    <Text style={{ color: "#EF4444", fontWeight: "900", fontSize: 16 }}>{report.calories_burned ?? 0} kkal</Text>
                  </View>
                </View>

                {(report.trainings as string[])?.length ? (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ color: colors.subtext, fontWeight: "800", fontSize: 11, marginBottom: 6 }}>Latihan yang dilakukan</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {(report.trainings as string[]).map((t, i) => (
                        <View key={i} style={{ backgroundColor: "#E7CA6616", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: "#E7CA6630" }}>
                          <Text style={{ color: "#E7CA66", fontSize: 10, fontWeight: "700" }}>{t}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {(report.needs as string[])?.length ? (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ color: colors.subtext, fontWeight: "800", fontSize: 11, marginBottom: 4 }}>Catatan trainer</Text>
                    {(report.needs as string[]).map((n, i) => (
                      <Text key={i} style={{ color: colors.text, fontSize: 11, lineHeight: 18 }}>- {n}</Text>
                    ))}
                  </View>
                ) : null}

                {report.feedback ? (
                  <View style={{ borderLeftWidth: 3, borderLeftColor: "#E7CA66", paddingLeft: 10, marginBottom: 12 }}>
                    <Text style={{ color: colors.subtext, fontWeight: "800", fontSize: 11, marginBottom: 4 }}>Feedback trainer</Text>
                    <Text style={{ color: colors.text, fontSize: 11, lineHeight: 18 }}>{report.feedback}</Text>
                  </View>
                ) : null}

                {/* Bukti foto */}
                {photoUrls.length > 0 ? (
                  <View>
                    <Text style={{ color: colors.subtext, fontWeight: "800", fontSize: 11, marginBottom: 8 }}>Bukti Pelatihan</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {photoUrls.map((url, i) => (
                        <TouchableOpacity key={i} activeOpacity={0.85} onPress={() => setLocalPhotoUrl(url)}>
                          <Image source={{ uri: url }} style={{ width: 120, height: 120, borderRadius: 10 }} resizeMode="cover" />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Tombol aksi */}
            <View style={{ gap: 10 }}>
              {isWaiting ? (
                <TouchableOpacity
                  onPress={() => onKonfirmasi(info)}
                  activeOpacity={0.9}
                  style={{ backgroundColor: "#E7CA66", borderRadius: 14, paddingVertical: 14, alignItems: "center" }}
                >
                  <Text style={{ color: "#000", fontWeight: "900", fontSize: 13 }}>Konfirmasi Selesai</Text>
                </TouchableOpacity>
              ) : null}
              {isWaiting ? (
                <TouchableOpacity
                  onPress={() => onAjukanKendala(info)}
                  activeOpacity={0.9}
                  style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: "#EF444440", borderRadius: 14, paddingVertical: 14, alignItems: "center" }}
                >
                  <Text style={{ color: "#EF4444", fontWeight: "900", fontSize: 13 }}>Ajukan Kendala</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  router.push({
                    pathname: "/customer/message",
                    params: { otherName: booking.coach_name, meRole: "customer", trainerId: booking.coach_id, conversationId: "" },
                  });
                }}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingVertical: 14, alignItems: "center" }}
              >
                <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: 13 }}>Chat {booking.coach_name}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Pressable>;
        })() : null}
      </Pressable>
    </Modal>
  );
}

// ─── Ajukan Kendala (Activity) ────────────────────────────────────────────────
function AjukanKendalaActivity({
  info,
  customerName,
  colors,
  onClose,
}: {
  info: DetailInfo | null;
  customerName: string;
  colors: any;
  onClose: () => void;
}): React.ReactNode {
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => { setDescription(""); setPhotos([]); };

  const pickPhoto = async () => {
    if (photos.length >= 3) { showAppAlert({ type: "warning", title: "Maks 3 foto" }); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (!result.canceled && result.assets[0]) {
      setPhotos((prev) => [...prev, result.assets[0].uri]);
    }
  };

  const handleSubmit = async () => {
    if (!info || !description.trim()) { showAppAlert({ type: "warning", title: "Isi kendala terlebih dahulu" }); return; }
    setSubmitting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) throw new Error("Not authenticated");

      const uploadedPaths: string[] = [];
      for (const uri of photos) {
        const fileName = `complaint_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`;
        const formData = new FormData();
        formData.append("file", { uri, name: fileName, type: "image/jpeg" } as any);
        const { data: up, error: upErr } = await supabase.storage.from("training-session-photos").upload(`complaints/${userId}/${fileName}`, formData);
        if (upErr) throw upErr;
        uploadedPaths.push(up.path);
      }

      const { error } = await supabase.from("booking_complaints").insert({
        booking_id: info.booking.id,
        customer_id: userId,
        trainer_id: info.booking.coach_id,
        customer_name: customerName || "Customer",
        trainer_name: info.booking.coach_name,
        session_date: info.session.date,
        session_time: info.session.time,
        description: description.trim(),
        photo_paths: uploadedPaths,
      });
      if (error) throw error;

      await supabase.from("notifications").insert({
        user_id: info.booking.coach_id,
        role: "trainer",
        type: "booking_cancelled",
        title: "Ada Kendala dari Customer",
        message: `${customerName} mengajukan kendala pada sesi ${info.session.date}`,
        booking_id: info.booking.id,
        data: { bookingId: info.booking.id },
      });

      showAppAlert({ type: "success", title: "Berhasil", message: "Kendala berhasil diajukan." });
      reset();
      onClose();
    } catch (err: any) {
      logErrorToServer({ error: err, tag: "AjukanKendalaActivity:submit" });
      showAppAlert({ type: "error", title: "Gagal", message: err.message || "Terjadi kesalahan" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={!!info} transparent animationType="slide" onRequestClose={() => { reset(); onClose(); }}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => { reset(); onClose(); }}>
        {info ? <Pressable
          style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" }}
          onPress={(e) => e.stopPropagation()}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16, flex: 1 }}>Ajukan Kendala</Text>
              <TouchableOpacity onPress={() => { reset(); onClose(); }}><XMarkIcon color={colors.subtext} size={22} /></TouchableOpacity>
            </View>

            {[
              { label: "Nama Customer", value: customerName || "—" },
              { label: "Trainer", value: info.booking.coach_name },
              { label: "Sesi", value: `${formatDateID(info.session.date)} • ${normalizeHM(info.session.time)}` },
            ].map((row, i) => (
              <View key={i} style={{ marginBottom: 10 }}>
                <Text style={{ color: colors.subtext, fontSize: 10, marginBottom: 4 }}>{row.label}</Text>
                <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 10 }}>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>{row.value}</Text>
                </View>
              </View>
            ))}

            <View style={{ marginBottom: 14 }}>
              <Text style={{ color: colors.subtext, fontSize: 10, marginBottom: 4 }}>Kendala *</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={4}
                placeholder="Ceritakan kendala yang dialami..."
                placeholderTextColor={colors.placeholder}
                style={{ backgroundColor: colors.input, borderRadius: 10, borderWidth: 1, borderColor: colors.border, padding: 10, color: colors.text, fontSize: 12, textAlignVertical: "top", minHeight: 100 }}
              />
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: colors.subtext, fontSize: 10, marginBottom: 8 }}>Bukti Foto (maks 3)</Text>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {photos.map((uri, i) => (
                  <View key={i} style={{ position: "relative" }}>
                    <Image source={{ uri }} style={{ width: 80, height: 80, borderRadius: 8 }} />
                    <TouchableOpacity
                      onPress={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      style={{ position: "absolute", top: -6, right: -6, backgroundColor: "#EF4444", borderRadius: 10, width: 20, height: 20, alignItems: "center", justifyContent: "center" }}
                    >
                      <Text style={{ color: "#fff", fontSize: 12, fontWeight: "900" }}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {photos.length < 3 && (
                  <TouchableOpacity
                    onPress={pickPhoto}
                    style={{ width: 80, height: 80, borderRadius: 8, borderWidth: 1, borderColor: colors.border, borderStyle: "dashed", alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceMuted }}
                  >
                    <Text style={{ color: colors.subtext, fontSize: 24 }}>+</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting || !description.trim()}
              style={{ backgroundColor: submitting || !description.trim() ? colors.border : "#EF4444", borderRadius: 14, paddingVertical: 14, alignItems: "center" }}
            >
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>Kirim Kendala</Text>}
            </TouchableOpacity>
          </ScrollView>
        </Pressable> : null}
      </Pressable>
    </Modal>
  );
}
