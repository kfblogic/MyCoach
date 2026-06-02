// app/customer/activity/index.tsx
import React, { useCallback, useMemo, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Modal,
  Pressable, Alert, ActivityIndicator, TextInput, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  ClockIcon, CheckCircleIcon, ExclamationCircleIcon,
  CalendarDaysIcon, PlayCircleIcon, XMarkIcon, PlusCircleIcon,
  ChevronRightIcon, ArrowPathIcon, UserCircleIcon,
  BellAlertIcon, StarIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useBookingsRealtime, EnrichedBooking } from "@hooks/useBookingsRealtime";
import HeaderActions from "@ui/BackChatHeader";
import { useNotifications } from "@hooks/useNotifications";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";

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

// ─── Booking Card ─────────────────────────────────────────────────────────────
function BookingCard({
  booking,
  onAction,
  onAddSession,
}: {
  booking: EnrichedBooking;
  onAction: (booking: EnrichedBooking, flow: FlowStatus) => void;
  onAddSession: (booking: EnrichedBooking) => void;
}) {
  const { colors } = useTheme();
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
  const { colors } = useTheme();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [loading, setLoading] = useState(false);

  const handleAdd = async () => {
    if (!booking) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      Alert.alert("Format Salah", "Gunakan format tanggal YYYY-MM-DD. Contoh: 2026-07-20");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(time.trim())) {
      Alert.alert("Format Salah", "Gunakan format waktu HH:MM. Contoh: 09:00");
      return;
    }

    const sessionDT = new Date(`${date.trim()}T${time.trim()}:00`);
    if (isNaN(sessionDT.getTime())) {
      Alert.alert("Tanggal Tidak Valid", "Periksa tanggal dan waktu yang dimasukkan.");
      return;
    }
    if (sessionDT < new Date()) {
      Alert.alert("Waktu Sudah Lewat", "Pilih tanggal dan waktu yang akan datang.");
      return;
    }

    setLoading(true);
    try {
      const { data: bk } = await supabase
        .from("bookings")
        .select("sessions, trainer_id")
        .eq("id", booking.id)
        .maybeSingle();

      if (!bk) throw new Error("Booking tidak ditemukan");

      const sessions = [...(bk.sessions || []), {
        date: date.trim(),
        time: time.trim(),
        status: "pending_confirmation",
      }];

      const { error } = await supabase
        .from("bookings")
        .update({ sessions, updated_at: new Date().toISOString() })
        .eq("id", booking.id);

      if (error) throw error;

      // Notify trainer
      if (bk.trainer_id) {
        supabase.from("notifications").insert({
          user_id: bk.trainer_id,
          role: "trainer",
          type: "upcoming",
          title: "Permintaan Sesi Tambahan",
          message: `Customer meminta tambahan sesi pada ${date} pukul ${time}.`,
          data: { booking_id: booking.id, session_date: date, session_time: time },
          is_read: false,
        }).then(undefined, () => {});
      }

      setDate(""); setTime("");
      onSuccess();
      onClose();
      Alert.alert("Berhasil", "Sesi tambahan dikirim. Trainer akan mengkonfirmasi.");
    } catch (e: any) {
      Alert.alert("Gagal", e.message || "Tidak bisa menambahkan sesi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#000000AA", justifyContent: "flex-end" }}>
        <View style={{
          backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28,
          padding: wp("6%"), paddingBottom: hp("4%"),
          borderTopWidth: 1, borderColor: "#E7CA6620",
        }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <View>
              <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: wp("4.5%") }}>Tambah Sesi</Text>
              <Text style={{ color: "#666", fontSize: 11, marginTop: 2 }}>
                {booking?.coach_name} • {booking?.category_names[0] || "Gym"}
              </Text>
            </View>
            <Pressable onPress={onClose} style={{
              width: 32, height: 32, borderRadius: 16,
              backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center",
            }}>
              <XMarkIcon size={16} color="#888" />
            </Pressable>
          </View>

          <View style={{
            backgroundColor: "#1A1000", borderRadius: 12, padding: 12,
            borderWidth: 1, borderColor: "#F59E0B20", marginBottom: 20,
            flexDirection: "row", gap: 8,
          }}>
            <ExclamationCircleIcon size={16} color="#F59E0B" style={{ marginTop: 1 }} />
            <Text style={{ color: "#FDE68A", fontSize: 11, flex: 1, lineHeight: 17 }}>
              Sesi tambahan akan menunggu konfirmasi trainer sebelum aktif.
            </Text>
          </View>

          <Text style={{ color: colors.text, fontWeight: "600", fontSize: wp("3.5%"), marginBottom: 8 }}>
            Tanggal
          </Text>
          <TextInput
            value={date} onChangeText={setDate}
            placeholder="YYYY-MM-DD  (contoh: 2026-07-20)"
            placeholderTextColor={colors.placeholder}
            style={{
              backgroundColor: colors.input, borderWidth: 1, borderColor: "#E7CA6620",
              borderRadius: 12, padding: 14, color: colors.text,
              fontSize: wp("3.5%"), marginBottom: 16,
            }}
          />

          <Text style={{ color: colors.text, fontWeight: "600", fontSize: wp("3.5%"), marginBottom: 8 }}>
            Waktu
          </Text>
          <TextInput
            value={time} onChangeText={setTime}
            placeholder="HH:MM  (contoh: 09:00)"
            placeholderTextColor={colors.placeholder}
            style={{
              backgroundColor: colors.input, borderWidth: 1, borderColor: "#E7CA6620",
              borderRadius: 12, padding: 14, color: colors.text,
              fontSize: wp("3.5%"), marginBottom: 24,
            }}
          />

          <TouchableOpacity
            onPress={handleAdd}
            disabled={loading}
            style={{ borderRadius: 14, overflow: "hidden" }}
          >
            <LinearGradient
              colors={loading ? ["#333", "#222"] : ["#E7CA66", "#C79B44"]}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={{ padding: 15, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
            >
              {loading ? <ActivityIndicator color="#888" size="small" /> : <PlusCircleIcon size={18} color="#000" />}
              <Text style={{ color: loading ? "#888" : "#000", fontWeight: "800", fontSize: wp("3.8%") }}>
                {loading ? "Mengirim..." : "Kirim Permintaan Sesi"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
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
  const { bookings, loading, reload } = useBookingsRealtime();
  const { unreadCount } = useNotifications();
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
      <HeaderActions
        backTo="back"
        showChatDot={unreadCount > 0}
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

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
          style={{ paddingHorizontal: wp("5%"), paddingTop: hp("3%"), paddingBottom: hp("3%") }}
        >
          <Text style={{ color: "#C79B44", fontWeight: "800", fontSize: wp("7%") }}>My Activity</Text>
          <Text style={{ color: colors.subtext, fontSize: wp("3%"), marginTop: 4 }}>
            Pantau semua sesi pelatihan Anda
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
    </SafeAreaView>
  );
}
