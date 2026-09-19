// app/customer/activity/index.tsx
//
// Layar ini ikut folder Figma Customer: dark-only token C/F, ikon dari paket
// Figma (`@lib/icons`), dan header standar `HeaderActions`. Sebelumnya masih
// memakai `useTheme()` + heroicons + emas legacy #E7CA66, satu-satunya layar
// customer yang tertinggal dari rombak Figma.
import { sendNotification } from "@lib/notifications/sendNotification";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Modal,
  Pressable, ActivityIndicator, RefreshControl,
  Animated, PanResponder, useWindowDimensions, Image, TextInput,
  KeyboardAvoidingView, Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Calendar } from "react-native-calendars";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ClockIcon, CheckIcon, WarningIcon, CalendarIcon, PlayIconFigma,
  CrossIcon, AddIcon, ChevronRightIcon, ChevronDownIcon,
  NotificationIcon, StarIcon, PhotoIcon, TrashIconFigma,
  BookingsCompleteIcon, FlashIcon, TrainingIcon, SendIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useBookingsRealtime, EnrichedBooking } from "@hooks/useBookingsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { showAppAlert } from "@components/ui/AppAlert";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { useTrainerAvailabilityRealtime } from "@hooks/trainer/useTrainerAvailabilityRealtime";
import { useTrainingSessionReportsRealtime, type TrainingSessionReport } from "@hooks/useTrainingSessionReportsRealtime";
import { useProfile } from "@hooks/useProfile";
import { blocksSlot } from "@lib/booking/slotConflict";

// ─── Palet ────────────────────────────────────────────────────────────────────
// Bentuknya sengaja meniru objek `colors` dari useTheme() supaya seluruh isi
// layar bisa pindah ke token Figma tanpa mengubah tiap pemakaian satu per satu.
// Pola yang sama dipakai GYM_PALETTE di Gym Hub.
const P = {
  bg: C.bg,
  surface: C.surface,
  surfaceAlt: C.surfaceAlt,
  surfaceMuted: C.surfaceAlt,
  border: C.border,
  text: C.textPrimary,
  subtext: C.textSecondary,
  placeholder: C.textMuted,
  input: C.surfaceAlt,
} as const;

// Aksen status memakai palet Accent Figma, bukan warna Tailwind acak.
const ACCENT = {
  gold: C.primary,
  goldSurface: C.primarySurface,
  green: "#2AC659",
  greenSurface: "#1D2D22",
  blue: "#499FE8",
  blueSurface: "#202930",
  purple: "#8D6AFF",
  purpleSurface: "#272432",
  orange: "#E0974D",
  orangeSurface: "#2F2821",
  red: "#E56D61",
  redSurface: "#302423",
  grey: "#808080",
  greySurface: "#262626",
} as const;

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
  if (flow === "cancelled")
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.5), marginTop: cw(2.5) }}>
        <CrossIcon size={cw(3.4)} color={ACCENT.red} />
        <Text style={{ color: ACCENT.red, fontFamily: F.bodySemiBold, fontSize: cw(2.9) }}>Dibatalkan</Text>
      </View>
    );

  const activeStep = stepIndexFromFlow(flow);
  const dot = cw(5.6);
  return (
    <View style={{ marginTop: cw(3), flexDirection: "row", alignItems: "flex-start" }}>
      {FLOW_STEPS.map((step, i) => {
        const done = activeStep > i;
        const isCurrent = i === Math.max(0, activeStep - 1);
        const tone = done ? ACCENT.green : isCurrent ? ACCENT.gold : P.subtext;
        return (
          <React.Fragment key={step.key}>
            <View style={{ alignItems: "center", width: cw(15) }}>
              <View
                style={{
                  width: dot,
                  height: dot,
                  borderRadius: dot / 2,
                  backgroundColor: done ? ACCENT.greenSurface : isCurrent ? ACCENT.goldSurface : C.surfaceAlt,
                  borderWidth: 1.5,
                  borderColor: done ? ACCENT.green : isCurrent ? ACCENT.gold : P.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {done ? (
                  <CheckIcon size={cw(3)} color={ACCENT.green} />
                ) : (
                  <Text style={{ color: tone, fontFamily: F.bodySemiBold, fontSize: cw(2.4) }}>{i + 1}</Text>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={{ fontSize: cw(2.3), color: tone, marginTop: cw(1), fontFamily: F.bodyMedium }}
              >
                {step.label}
              </Text>
            </View>
            {i < FLOW_STEPS.length - 1 && (
              <View
                style={{
                  flex: 1,
                  height: 1.5,
                  backgroundColor: activeStep > i + 1 ? ACCENT.green : P.border,
                  marginTop: dot / 2,
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
const FLOW_CFG: Record<FlowStatus, { label: string; color: string; bg: string }> = {
  pending_payment:      { label: "Menunggu Pembayaran", color: ACCENT.orange, bg: ACCENT.orangeSurface },
  pending_confirmation: { label: "Menunggu Konfirmasi Trainer", color: ACCENT.orange, bg: ACCENT.orangeSurface },
  upcoming_confirmed:   { label: "Terjadwal", color: ACCENT.green, bg: ACCENT.greenSurface },
  ongoing_today:        { label: "Hari Ini", color: ACCENT.blue, bg: ACCENT.blueSurface },
  in_progress:          { label: "Sedang Berlangsung", color: ACCENT.purple, bg: ACCENT.purpleSurface },
  waiting_confirm:      { label: "Menunggu Konfirmasi Anda", color: ACCENT.gold, bg: ACCENT.goldSurface },
  completed:            { label: "Selesai", color: ACCENT.green, bg: ACCENT.greenSurface },
  cancelled:            { label: "Dibatalkan", color: ACCENT.red, bg: ACCENT.redSurface },
};

function StatusBadge({ flow }: { flow: FlowStatus }) {
  const c = FLOW_CFG[flow];
  return (
    <View
      style={{
        alignSelf: "flex-start",
        maxWidth: wp("38%"),
        paddingHorizontal: cw(2.2),
        paddingVertical: cw(1),
        borderRadius: cw(1.8),
        backgroundColor: c.bg,
      }}
    >
      <Text numberOfLines={1} style={{ color: c.color, fontSize: cw(2.6), fontFamily: F.bodySemiBold }}>
        {c.label}
      </Text>
    </View>
  );
}

// ─── Per-session status info ───────────────────────────────────────────────────
function sessionStatusInfo(status?: string): { label: string; color: string; bg: string } {
  switch (status) {
    case "pending_confirmation": return { label: "Menunggu Konfirmasi", color: ACCENT.orange, bg: ACCENT.orangeSurface };
    case "ongoing": return { label: "Hari Ini", color: ACCENT.blue, bg: ACCENT.blueSurface };
    case "in_progress": return { label: "Berlangsung", color: ACCENT.purple, bg: ACCENT.purpleSurface };
    case "waiting_customer_confirm": return { label: "Konfirmasi Anda", color: ACCENT.gold, bg: ACCENT.goldSurface };
    case "completed": return { label: "Selesai", color: ACCENT.green, bg: ACCENT.greenSurface };
    case "cancelled":
    case "cancel_pending": return { label: "Dibatalkan", color: ACCENT.red, bg: ACCENT.redSurface };
    default: return { label: "Terjadwal", color: ACCENT.green, bg: ACCENT.greenSurface }; // upcoming / no-status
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
  const colors = P;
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
    waiting_confirm: ACCENT.gold,
    ongoing_today: ACCENT.blue,
    in_progress: ACCENT.purple,
  };
  const actionSurface: Partial<Record<FlowStatus, string>> = {
    waiting_confirm: ACCENT.goldSurface,
    ongoing_today: ACCENT.blueSurface,
    in_progress: ACCENT.purpleSurface,
  };

  const accentBar =
    flow === "waiting_confirm" ? ACCENT.gold
      : flow === "in_progress" ? ACCENT.purple
      : flow === "pending_confirmation" ? ACCENT.orange
      : null;
  const avatar = cw(8);

  return (
    <View style={{
      backgroundColor: colors.surface, borderRadius: cw(3.2), marginBottom: hp("1.4%"),
      overflow: "hidden",
    }}>
      {/* Garis aksen atas menandai kartu yang butuh perhatian */}
      {accentBar && <View style={{ height: 3, backgroundColor: accentBar }} />}

      <View style={{ padding: cw(4) }}>
        {/* Header row */}
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: cw(2) }}>
          <View style={{ flex: 1, marginRight: cw(2) }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginBottom: cw(1) }}>
              <View style={{
                width: avatar, height: avatar, borderRadius: avatar / 2,
                backgroundColor: C.primarySurface,
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ color: C.primary, fontFamily: F.bodySemiBold, fontSize: cw(3.2) }}>
                  {booking.coach_name[0]?.toUpperCase() || "T"}
                </Text>
              </View>
              <Text style={{ flex: 1, color: colors.text, fontFamily: F.bodySemiBold, fontSize: cw(3.6) }} numberOfLines={1}>
                {booking.coach_name}
              </Text>
            </View>
            <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(3) }} numberOfLines={1}>
              {booking.category_names[0] || "Personal Coaching"}
            </Text>
          </View>
          <StatusBadge flow={flow} />
        </View>

        {/* Flow indicator */}
        <FlowIndicator flow={flow} />

        {/* Session info */}
        <View style={{
          flexDirection: "row", justifyContent: "space-between", alignItems: "center",
          marginTop: cw(3), paddingTop: cw(2.5), gap: cw(2),
          borderTopWidth: 1, borderTopColor: colors.border,
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.5), flex: 1 }}>
            <CalendarIcon size={cw(3.6)} color={colors.subtext} />
            <Text numberOfLines={1} style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.9), flex: 1 }}>
              {next ? `${formatDateID(next.date)} • ${normalizeHM(next.time)}` : "Tidak ada jadwal"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.5) }}>
            <Text style={{ color: colors.placeholder, fontFamily: F.body, fontSize: cw(2.7) }}>
              {completedSessions}/{totalSessions} sesi
            </Text>
            {pendingSessions > 0 && (
              <View style={{
                backgroundColor: ACCENT.orangeSurface, paddingHorizontal: cw(1.8), paddingVertical: cw(0.6),
                borderRadius: cw(1.4),
              }}>
                <Text style={{ color: ACCENT.orange, fontFamily: F.bodySemiBold, fontSize: cw(2.4) }}>
                  +{pendingSessions}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Toggle detail sesi (selalu bisa dibuka jika >1 sesi) */}
        {totalSessions > 1 && (
          <TouchableOpacity
            onPress={() => setExpanded((v) => !v)}
            activeOpacity={0.7}
            accessibilityRole="button"
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "center",
              gap: cw(1.5), marginTop: cw(2.5), minHeight: 40,
              borderRadius: cw(2.4),
              backgroundColor: colors.surfaceMuted,
            }}
          >
            <Text style={{ color: C.primary, fontFamily: F.bodySemiBold, fontSize: cw(2.9) }}>
              {expanded ? "Sembunyikan detail sesi" : `Lihat detail ${totalSessions} sesi`}
            </Text>
            {isMixed && !expanded && (
              <View style={{
                paddingHorizontal: cw(1.6), paddingVertical: cw(0.5), borderRadius: cw(1.2),
                backgroundColor: ACCENT.orangeSurface,
              }}>
                <Text style={{ color: ACCENT.orange, fontFamily: F.bodySemiBold, fontSize: cw(2.3) }}>campuran</Text>
              </View>
            )}
            <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}>
              <ChevronDownIcon size={cw(3.4)} color={C.primary} />
            </View>
          </TouchableOpacity>
        )}

        {/* Detail sesi per-sesi dgn status masing-masing */}
        {expanded && totalSessions > 1 && (
          <View style={{ marginTop: cw(2), gap: cw(1.5) }}>
            {sortedSessions.map((s, i) => {
              const info = sessionStatusInfo(s.status);
              return (
                <TouchableOpacity
                  key={`${s.date}-${s.time}-${i}`}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  onPress={() => onTapSession(booking, s)}
                  style={{
                    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                    paddingHorizontal: cw(2.5), minHeight: 44, gap: cw(2),
                    borderRadius: cw(2.4),
                    backgroundColor: colors.surfaceMuted,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.5), flex: 1 }}>
                    <Text style={{ color: colors.placeholder, fontFamily: F.bodySemiBold, fontSize: cw(2.6) }}>
                      {i + 1}.
                    </Text>
                    <CalendarIcon size={cw(3.2)} color={colors.subtext} />
                    <Text numberOfLines={1} style={{ flex: 1, color: colors.text, fontFamily: F.body, fontSize: cw(2.9) }}>
                      {formatDateID(s.date)} • {normalizeHM(s.time)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.5) }}>
                    <View style={{
                      paddingHorizontal: cw(2), paddingVertical: cw(0.8), borderRadius: cw(1.6),
                      backgroundColor: info.bg,
                    }}>
                      <Text style={{ color: info.color, fontFamily: F.bodySemiBold, fontSize: cw(2.3) }}>{info.label}</Text>
                    </View>
                    <ChevronRightIcon size={cw(3)} color={colors.subtext} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Action buttons */}
        <View style={{ marginTop: cw(3), gap: cw(2) }}>
          {actionLabel[flow] && (
            <TouchableOpacity
              onPress={() => onAction(booking, flow)}
              activeOpacity={0.85}
              accessibilityRole="button"
              style={{
                backgroundColor: actionSurface[flow] || C.primarySurface,
                borderRadius: cw(2.6), minHeight: 48,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: cw(2),
              }}
            >
              {flow === "waiting_confirm" && <StarIcon size={cw(3.8)} color={ACCENT.gold} />}
              {flow === "in_progress" && <PlayIconFigma size={cw(3.4)} color={ACCENT.purple} />}
              <Text style={{
                color: actionColor[flow] || ACCENT.gold,
                fontFamily: F.bodySemiBold, fontSize: cw(3.3),
              }}>{actionLabel[flow]}</Text>
            </TouchableOpacity>
          )}

          {showAddSession && (
            <TouchableOpacity
              onPress={() => onAddSession(booking)}
              activeOpacity={0.85}
              accessibilityRole="button"
              style={{
                borderWidth: 1, borderColor: C.primary,
                borderRadius: cw(2.6), minHeight: 44,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: cw(2),
              }}
            >
              <AddIcon size={cw(3.8)} color={C.primary} />
              <Text style={{ color: C.primary, fontFamily: F.bodySemiBold, fontSize: cw(3.1) }}>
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
  const colors = P;
  const insets = useSafeAreaInsets();
  // Tinggi layar dibaca reaktif (bukan Dimensions.get sekali saat modul dimuat)
  // supaya sheet tetap benar setelah rotasi atau di mode layar terbagi.
  const { height: SCREEN_H } = useWindowDimensions();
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
  }, [translateY, onClose, SCREEN_H]);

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
        selectedColor: C.primary,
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
        // `bookings` tidak punya kolom `status`; status ada per-sesi di jsonb
        // `sessions`. Menyaring kolom yang tidak ada membuat seluruh permintaan
        // ditolak, jadi tidak ada satu pun jam bentrok yang terdeteksi.
        const { data } = await supabase
          .from("bookings")
          .select("id, sessions")
          .eq("trainer_id", booking.coach_id);

        const times: string[] = [];
        (data || []).forEach((b: any) => {
          const ss: any[] = Array.isArray(b.sessions) ? b.sessions : [];
          ss.forEach((s) => {
            if (!blocksSlot(s?.status)) return;
            if (s?.date === selectedDate && s?.time) times.push(normalizeHM(s.time));
          });
        });
        (booking.sessions || []).forEach((s: any) => {
          if (!blocksSlot(s?.status)) return;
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={closeSheet} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.66)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={closeSheet} />
        <Animated.View
          style={{
            transform: [{ translateY }],
            backgroundColor: colors.surface,
            borderTopLeftRadius: cw(6), borderTopRightRadius: cw(6),
            maxHeight: SCREEN_H * 0.88,
            // Inset bawah wajib ditambahkan; tanpa ini tombol kirim tertimpa
            // navigation bar Android / home indicator iOS.
            paddingBottom: insets.bottom + cw(3),
          }}
        >
          {/* Drag handle (swipe down to close) */}
          <View {...panResponder.panHandlers} style={{ paddingTop: cw(2.5), paddingBottom: cw(1.5), alignItems: "center" }}>
            <View style={{ width: cw(11), height: 5, borderRadius: 3, backgroundColor: P.border }} />
          </View>

          <View style={{ paddingHorizontal: cw(5) }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: cw(3.5), gap: cw(2) }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.primary, fontFamily: F.bodySemiBold, fontSize: cw(4.4) }}>Tambah Sesi</Text>
                <Text numberOfLines={1} style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.9), marginTop: 2 }}>
                  {booking?.coach_name} • {booking?.category_names[0] || "Gym"}
                </Text>
              </View>
              <Pressable
                onPress={closeSheet}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                hitSlop={8}
                style={{
                  width: cw(9), height: cw(9), borderRadius: cw(2.4),
                  backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center",
                }}
              >
                <CrossIcon size={cw(4)} color={colors.subtext} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={{ paddingHorizontal: cw(5) }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: cw(4) }}
          >
            <View style={{
              backgroundColor: ACCENT.orangeSurface, borderRadius: cw(2.6), padding: cw(3),
              marginBottom: cw(4.5), flexDirection: "row", gap: cw(2), alignItems: "flex-start",
            }}>
              <WarningIcon size={cw(4)} color={ACCENT.orange} />
              <Text style={{ color: ACCENT.orange, fontFamily: F.body, fontSize: cw(2.9), flex: 1, lineHeight: cw(4.4) }}>
                Sesi tambahan akan menunggu konfirmasi trainer sebelum aktif.
              </Text>
            </View>

            {/* Kalender tanggal */}
            <Text style={{ color: colors.text, fontFamily: F.bodySemiBold, fontSize: cw(3.5), marginBottom: cw(2) }}>
              Pilih Tanggal
            </Text>
            <View style={{
              borderRadius: cw(3.2), overflow: "hidden", marginBottom: cw(4.5),
              backgroundColor: colors.surfaceAlt,
            }}>
              <Calendar
                minDate={todayISO}
                onDayPress={(day: any) => {
                  setSelectedDate(day.dateString);
                  setSelectedTime("");
                }}
                markedDates={markedDates}
                theme={{
                  calendarBackground: colors.surfaceAlt,
                  dayTextColor: colors.text,
                  monthTextColor: colors.text,
                  textDisabledColor: P.border,
                  todayTextColor: C.primary,
                  selectedDayBackgroundColor: C.primary,
                  selectedDayTextColor: "#111",
                  arrowColor: C.primary,
                  textSectionTitleColor: colors.subtext,
                }}
              />
            </View>

            {/* Slot waktu */}
            <Text style={{ color: colors.text, fontFamily: F.bodySemiBold, fontSize: cw(3.5), marginBottom: cw(2) }}>
              Pilih Waktu
            </Text>

            {!selectedDate ? (
              <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(3), marginBottom: cw(2) }}>
                Pilih tanggal dulu untuk melihat jam tersedia.
              </Text>
            ) : slotsLoading ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginBottom: cw(2) }}>
                <ActivityIndicator color={C.primary} size="small" />
                <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(3) }}>Memuat slot tersedia...</Text>
              </View>
            ) : availableSlots.length === 0 ? (
              <View style={{
                padding: cw(4), borderRadius: cw(2.6),
                backgroundColor: colors.surfaceMuted, marginBottom: cw(2),
              }}>
                <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(3), textAlign: "center" }}>
                  Tidak ada slot tersedia pada tanggal ini.
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2), marginBottom: cw(2) }}>
                {availableSlots.map((hm) => {
                  const active = selectedTime === hm;
                  return (
                    <TouchableOpacity
                      key={hm}
                      onPress={() => setSelectedTime(hm)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={{
                        paddingHorizontal: cw(4), minHeight: 44, justifyContent: "center",
                        borderRadius: cw(2.4),
                        borderWidth: 1,
                        borderColor: active ? C.primary : "transparent",
                        backgroundColor: active ? C.primarySurface : colors.surfaceMuted,
                        flexDirection: "row", alignItems: "center", gap: cw(1.5),
                      }}
                    >
                      <ClockIcon size={cw(3.4)} color={active ? C.primary : colors.subtext} />
                      <Text style={{
                        color: active ? C.primary : colors.text,
                        fontFamily: active ? F.bodySemiBold : F.body, fontSize: cw(3.3),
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
              accessibilityRole="button"
              style={{
                borderRadius: cw(2.8), marginTop: cw(4), minHeight: 52,
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: cw(2),
                backgroundColor: C.primary,
                opacity: !selectedDate || !selectedTime ? 0.4 : 1,
              }}
            >
              {loading ? <ActivityIndicator color="#111" size="small" /> : <SendIcon size={cw(4.2)} color="#111" />}
              <Text style={{ color: "#111", fontFamily: F.bodySemiBold, fontSize: cw(3.6) }}>
                {loading ? "Mengirim..." : "Kirim Permintaan Sesi"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({
  title,
  count,
  color = C.primary,
  surface = C.primarySurface,
}: {
  title: string;
  count: number;
  color?: string;
  surface?: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginBottom: cw(3), marginTop: cw(2) }}>
      <View style={{ width: 4, height: cw(4), borderRadius: 2, backgroundColor: color }} />
      <Text style={{ color: P.text, fontFamily: F.bodySemiBold, fontSize: cw(4) }}>{title}</Text>
      <View style={{
        paddingHorizontal: cw(2), paddingVertical: cw(0.6), borderRadius: cw(1.6),
        backgroundColor: surface,
      }}>
        <Text style={{ color, fontFamily: F.bodySemiBold, fontSize: cw(2.8) }}>{count}</Text>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function MyActivity() {
  const colors = P;
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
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

  const STATS = [
    { label: "Total Sesi", value: totalSessions, color: ACCENT.gold, icon: TrainingIcon },
    { label: "Selesai", value: completedSessions, color: ACCENT.green, icon: BookingsCompleteIcon },
    { label: "Perlu Aksi", value: categorized.needsAction.length, color: ACCENT.purple, icon: FlashIcon },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions
        backTo="back"
        forceDark
        showChatDot={unreadCount > 0}
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: cw(4.3),
          paddingTop: headerTop,
          paddingBottom: insets.bottom + cw(10),
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {/* ── Judul + ringkasan ── */}
        <Text style={{ color: P.text, fontFamily: F.heading, fontSize: cw(7.5), letterSpacing: 0.5 }}>
          {isGymOnly ? "ACTIVITY GYM" : "MY ACTIVITY"}
        </Text>
        <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(3.1), marginTop: 2 }}>
          {isGymOnly ? "Semua booking gym Anda" : "Pantau semua sesi pelatihan Anda"}
        </Text>

        <View style={{ flexDirection: "row", gap: cw(2.5), marginTop: hp("2%") }}>
          {STATS.map((stat) => {
            const Icon = stat.icon;
            return (
              <View
                key={stat.label}
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderRadius: cw(3.2),
                  padding: cw(3.2),
                }}
              >
                <Icon size={cw(4.4)} color={stat.color} />
                <Text style={{ color: stat.color, fontFamily: F.bodySemiBold, fontSize: cw(5.6), marginTop: cw(1.5) }}>
                  {stat.value}
                </Text>
                <Text numberOfLines={1} style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.7) }}>
                  {stat.label}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={{ paddingTop: hp("2%") }}>

          {loading && !refreshing && (
            <View style={{ alignItems: "center", paddingVertical: hp("6%") }}>
              <ActivityIndicator color={C.primary} size="large" />
              <Text style={{ color: colors.subtext, fontFamily: F.body, marginTop: cw(3), fontSize: cw(3.2) }}>
                Memuat aktivitas...
              </Text>
            </View>
          )}

          {/* ── Perlu Tindakan ── */}
          {categorized.needsAction.length > 0 && (
            <View style={{ marginBottom: cw(2) }}>
              <SectionHeader title="Perlu Konfirmasi Anda" count={categorized.needsAction.length} />
              <View style={{
                backgroundColor: C.primarySurface, borderRadius: cw(3.2), padding: cw(3.5),
                marginBottom: cw(3), flexDirection: "row", gap: cw(2.5), alignItems: "flex-start",
              }}>
                <NotificationIcon size={cw(4.6)} color={C.primary} />
                <Text style={{ color: C.primary, fontFamily: F.body, fontSize: cw(3), flex: 1, lineHeight: cw(4.6) }}>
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
            <View style={{ marginBottom: cw(2) }}>
              <SectionHeader
                title="Sedang Berlangsung"
                count={categorized.active.length}
                color={ACCENT.purple}
                surface={ACCENT.purpleSurface}
              />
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
            <View style={{ marginBottom: cw(2) }}>
              <SectionHeader
                title="Aktif & Terjadwal"
                count={categorized.pending.length}
                color={ACCENT.blue}
                surface={ACCENT.blueSurface}
              />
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
            <View style={{ marginBottom: cw(2) }}>
              <SectionHeader
                title="Riwayat"
                count={categorized.history.length}
                color={ACCENT.grey}
                surface={ACCENT.greySurface}
              />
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
              alignItems: "center", paddingVertical: hp("6%"), paddingHorizontal: cw(6),
              borderRadius: cw(3.2), backgroundColor: colors.surface,
            }}>
              <View style={{
                width: cw(18), height: cw(18), borderRadius: cw(9),
                backgroundColor: C.primarySurface,
                alignItems: "center", justifyContent: "center",
              }}>
                <CalendarIcon size={cw(8)} color={C.primary} />
              </View>
              <Text style={{ color: P.text, fontFamily: F.bodySemiBold, fontSize: cw(4), marginTop: cw(4) }}>
                Belum Ada Aktivitas
              </Text>
              <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(3), textAlign: "center", marginTop: cw(2), lineHeight: cw(4.6) }}>
                Booking sesi latihan gym pertama Anda untuk mulai.
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/customer/gym" as any)}
                activeOpacity={0.85}
                accessibilityRole="button"
                style={{
                  marginTop: cw(5), backgroundColor: C.primary,
                  paddingHorizontal: cw(6), minHeight: 48, justifyContent: "center", borderRadius: cw(2.8),
                }}
              >
                <Text style={{ color: "#111", fontFamily: F.bodySemiBold, fontSize: cw(3.3) }}>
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

    </View>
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
  const insets = useSafeAreaInsets();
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
    <Modal visible={!!info} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.66)" }} onPress={onClose}>
        {/* Photo viewer overlay — dalam Modal yang sama */}
        {localPhotoUrl ? (
          <Pressable
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.95)", zIndex: 999, justifyContent: "center", alignItems: "center" }}
            onPress={() => setLocalPhotoUrl(null)}
          >
            <Image source={{ uri: localPhotoUrl }} style={{ width: "100%", height: "70%" }} resizeMode="contain" />
            <Text style={{ color: "rgba(255,255,255,0.55)", fontFamily: F.body, fontSize: cw(3), marginTop: cw(4) }}>
              Tap untuk tutup
            </Text>
          </Pressable>
        ) : null}
        {info ? (() => {
          const { booking, session, report } = info;
          const sessionStatus = sessionStatusInfo(session.status);
          return <Pressable
          style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            backgroundColor: colors.surface,
            borderTopLeftRadius: cw(6), borderTopRightRadius: cw(6),
            paddingHorizontal: cw(5), paddingTop: cw(5),
            paddingBottom: insets.bottom + cw(4),
            maxHeight: "88%",
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: cw(4), gap: cw(2) }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontFamily: F.bodySemiBold, fontSize: cw(4.2) }}>
                  {info.booking.category_names?.[0] ?? "Detail Sesi"}
                </Text>
                <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(3), marginTop: 2 }}>
                  {info.booking.coach_name} • {formatDateID(info.session.date)} {normalizeHM(info.session.time)}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Tutup">
                <CrossIcon color={colors.subtext} size={cw(5.5)} />
              </TouchableOpacity>
            </View>

            {/* Status badge */}
            <View style={{ alignSelf: "flex-start", backgroundColor: sessionStatus.bg, borderRadius: cw(1.8), paddingHorizontal: cw(2.5), paddingVertical: cw(1), marginBottom: cw(4) }}>
              <Text style={{ color: sessionStatus.color, fontFamily: F.bodySemiBold, fontSize: cw(2.8) }}>{sessionStatus.label}</Text>
            </View>

            {/* Info konfirmasi */}
            {isWaiting && (
              <View style={{ backgroundColor: C.primarySurface, borderRadius: cw(2.6), padding: cw(3), marginBottom: cw(4) }}>
                <Text style={{ color: C.primary, fontFamily: F.bodyMedium, fontSize: cw(3), lineHeight: cw(4.6) }}>
                  {report ? "Periksa laporan dan bukti di bawah, lalu tekan Konfirmasi Selesai." : "Trainer telah menyelesaikan sesi. Konfirmasi untuk melanjutkan."}
                </Text>
              </View>
            )}

            {/* Laporan latihan */}
            {report ? (
              <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: cw(3.2), padding: cw(4), marginBottom: cw(4) }}>
                <Text style={{ color: C.primary, fontFamily: F.bodySemiBold, fontSize: cw(3.6), marginBottom: cw(3) }}>Laporan Latihan</Text>

                <View style={{ flexDirection: "row", gap: cw(3), marginBottom: cw(3) }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.7) }}>Durasi</Text>
                    <Text style={{ color: colors.text, fontFamily: F.bodySemiBold, fontSize: cw(4.2) }}>{report.duration_minutes ?? 0} mnt</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.7) }}>Kalori</Text>
                    <Text style={{ color: ACCENT.red, fontFamily: F.bodySemiBold, fontSize: cw(4.2) }}>{report.calories_burned ?? 0} kkal</Text>
                  </View>
                </View>

                {(report.trainings as string[])?.length ? (
                  <View style={{ marginBottom: cw(3) }}>
                    <Text style={{ color: colors.subtext, fontFamily: F.bodySemiBold, fontSize: cw(2.9), marginBottom: cw(1.5) }}>Latihan yang dilakukan</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(1.5) }}>
                      {(report.trainings as string[]).map((t, i) => (
                        <View key={i} style={{ backgroundColor: C.primarySurface, borderRadius: cw(1.6), paddingHorizontal: cw(2), paddingVertical: cw(0.8) }}>
                          <Text style={{ color: C.primary, fontFamily: F.bodyMedium, fontSize: cw(2.7) }}>{t}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {(report.needs as string[])?.length ? (
                  <View style={{ marginBottom: cw(3) }}>
                    <Text style={{ color: colors.subtext, fontFamily: F.bodySemiBold, fontSize: cw(2.9), marginBottom: cw(1) }}>Catatan trainer</Text>
                    {(report.needs as string[]).map((n, i) => (
                      <Text key={i} style={{ color: colors.text, fontFamily: F.body, fontSize: cw(2.9), lineHeight: cw(4.6) }}>- {n}</Text>
                    ))}
                  </View>
                ) : null}

                {report.feedback ? (
                  <View style={{ borderLeftWidth: 3, borderLeftColor: C.primary, paddingLeft: cw(2.5), marginBottom: cw(3) }}>
                    <Text style={{ color: colors.subtext, fontFamily: F.bodySemiBold, fontSize: cw(2.9), marginBottom: cw(1) }}>Feedback trainer</Text>
                    <Text style={{ color: colors.text, fontFamily: F.body, fontSize: cw(2.9), lineHeight: cw(4.6) }}>{report.feedback}</Text>
                  </View>
                ) : null}

                {/* Bukti foto */}
                {photoUrls.length > 0 ? (
                  <View>
                    <Text style={{ color: colors.subtext, fontFamily: F.bodySemiBold, fontSize: cw(2.9), marginBottom: cw(2) }}>Bukti Pelatihan</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: cw(2) }}>
                      {photoUrls.map((url, i) => (
                        <TouchableOpacity key={i} activeOpacity={0.85} onPress={() => setLocalPhotoUrl(url)}>
                          <Image source={{ uri: url }} style={{ width: cw(28), height: cw(28), borderRadius: cw(2.4) }} resizeMode="cover" />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Tombol aksi */}
            <View style={{ gap: cw(2.5) }}>
              {isWaiting ? (
                <TouchableOpacity
                  onPress={() => onKonfirmasi(info)}
                  activeOpacity={0.9}
                  accessibilityRole="button"
                  style={{ backgroundColor: C.primary, borderRadius: cw(2.8), minHeight: 52, alignItems: "center", justifyContent: "center" }}
                >
                  <Text style={{ color: "#111", fontFamily: F.bodySemiBold, fontSize: cw(3.4) }}>Konfirmasi Selesai</Text>
                </TouchableOpacity>
              ) : null}
              {isWaiting ? (
                <TouchableOpacity
                  onPress={() => onAjukanKendala(info)}
                  activeOpacity={0.9}
                  accessibilityRole="button"
                  style={{ backgroundColor: ACCENT.redSurface, borderRadius: cw(2.8), minHeight: 52, alignItems: "center", justifyContent: "center" }}
                >
                  <Text style={{ color: ACCENT.red, fontFamily: F.bodySemiBold, fontSize: cw(3.4) }}>Ajukan Kendala</Text>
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
                activeOpacity={0.9}
                accessibilityRole="button"
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: cw(2.8), minHeight: 52, alignItems: "center", justifyContent: "center" }}
              >
                <Text numberOfLines={1} style={{ color: C.primary, fontFamily: F.bodySemiBold, fontSize: cw(3.4) }}>
                  Chat {booking.coach_name}
                </Text>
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
  const insets = useSafeAreaInsets();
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

      await sendNotification({
        userId: info.booking.coach_id,
        type: "booking_cancelled",
        title: "Ada Kendala dari Customer",
        message: `${customerName} mengajukan kendala pada sesi ${info.session.date}`,
        bookingId: info.booking.id,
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
    <Modal visible={!!info} transparent animationType="slide" onRequestClose={() => { reset(); onClose(); }} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.66)" }} onPress={() => { reset(); onClose(); }}>
        {info ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ position: "absolute", bottom: 0, left: 0, right: 0 }}
        >
        <Pressable
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: cw(6), borderTopRightRadius: cw(6),
            paddingHorizontal: cw(5), paddingTop: cw(5),
            paddingBottom: insets.bottom + cw(4),
            maxHeight: "100%",
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: cw(4), gap: cw(2) }}>
              <Text style={{ color: colors.text, fontFamily: F.bodySemiBold, fontSize: cw(4.2), flex: 1 }}>Ajukan Kendala</Text>
              <TouchableOpacity onPress={() => { reset(); onClose(); }} hitSlop={8} accessibilityRole="button" accessibilityLabel="Tutup">
                <CrossIcon color={colors.subtext} size={cw(5.5)} />
              </TouchableOpacity>
            </View>

            {[
              { label: "Nama Customer", value: customerName || "—" },
              { label: "Trainer", value: info.booking.coach_name },
              { label: "Sesi", value: `${formatDateID(info.session.date)} • ${normalizeHM(info.session.time)}` },
            ].map((row, i) => (
              <View key={i} style={{ marginBottom: cw(2.5) }}>
                <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.7), marginBottom: cw(1) }}>{row.label}</Text>
                <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: cw(2.4), padding: cw(2.5) }}>
                  <Text style={{ color: colors.text, fontFamily: F.bodyMedium, fontSize: cw(3.1) }}>{row.value}</Text>
                </View>
              </View>
            ))}

            <View style={{ marginBottom: cw(3.5) }}>
              <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.7), marginBottom: cw(1) }}>Kendala *</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={4}
                placeholder="Ceritakan kendala yang dialami..."
                placeholderTextColor={colors.placeholder}
                style={{
                  backgroundColor: colors.input, borderRadius: cw(2.4),
                  padding: cw(2.5), color: colors.text,
                  fontFamily: F.body, fontSize: cw(3.1),
                  textAlignVertical: "top", minHeight: hp("13%"),
                }}
              />
            </View>

            <View style={{ marginBottom: cw(4) }}>
              <Text style={{ color: colors.subtext, fontFamily: F.body, fontSize: cw(2.7), marginBottom: cw(2) }}>Bukti Foto (maks 3)</Text>
              <View style={{ flexDirection: "row", gap: cw(2), flexWrap: "wrap" }}>
                {photos.map((uri, i) => (
                  <View key={i} style={{ position: "relative" }}>
                    <Image source={{ uri }} style={{ width: cw(20), height: cw(20), borderRadius: cw(2) }} />
                    <TouchableOpacity
                      onPress={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Hapus foto"
                      style={{
                        position: "absolute", top: -cw(1.6), right: -cw(1.6),
                        backgroundColor: ACCENT.red, borderRadius: cw(2.6),
                        width: cw(5.2), height: cw(5.2), alignItems: "center", justifyContent: "center",
                      }}
                    >
                      <TrashIconFigma size={cw(2.8)} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
                {photos.length < 3 && (
                  <TouchableOpacity
                    onPress={pickPhoto}
                    accessibilityRole="button"
                    accessibilityLabel="Tambah foto"
                    style={{
                      width: cw(20), height: cw(20), borderRadius: cw(2),
                      alignItems: "center", justifyContent: "center", gap: cw(1),
                      backgroundColor: colors.surfaceMuted,
                    }}
                  >
                    <PhotoIcon size={cw(5.5)} color={colors.subtext} />
                    <AddIcon size={cw(3.2)} color={colors.subtext} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting || !description.trim()}
              activeOpacity={0.9}
              accessibilityRole="button"
              style={{
                backgroundColor: ACCENT.red, borderRadius: cw(2.8),
                minHeight: 52, alignItems: "center", justifyContent: "center",
                opacity: submitting || !description.trim() ? 0.4 : 1,
              }}
            >
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontFamily: F.bodySemiBold, fontSize: cw(3.4) }}>Kirim Kendala</Text>}
            </TouchableOpacity>
          </ScrollView>
        </Pressable>
        </KeyboardAvoidingView>
        ) : null}
      </Pressable>
    </Modal>
  );
}
