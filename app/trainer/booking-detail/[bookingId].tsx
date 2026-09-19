// app/trainer/booking-detail/[bookingId].tsx
// Booking detail — shell tabbed Detail/Session/Attachments sesuai Figma
// Figma_Trainer/Bookings/Active Bookings/*.png & Completed Bookings/*.png.
// Menggantikan target lama `/trainer/schedule?openBookingId=` (lihat lib/trainer/bookingNavigation.ts).
// Cancelled booking TIDAK masuk sini — tetap ke app/trainer/booking-cancelled/[bookingId].tsx.

import { resolveCustomerCode } from "@lib/customer/resolveCustomerCode";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Image,
  RefreshControl,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import {
  BackIconFigma as ArrowLeftIcon, LocationIcon as MapPinIcon, AttachmentIcon as PaperClipIcon, ChevronDownIcon, ChevronUpIcon,
  ChevronRightIcon, CheckCircleIcon, CrossIcon as XMarkIcon, PlayIconFigma as PlayIcon, FlagIcon,
  EditIcon as PencilSquareIcon, NotesIcon as BookOpenIcon, ChatIcon as ChatBubbleOvalLeftIcon, BookingsCompleteIcon as ClipboardDocumentCheckIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";
import { useTranslation } from "@lib/i18n/useTranslation";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";
import { getGroupStyleByHash } from "@components/auth/categoryGroupStyle";
import { sessionProgress, ProgressBar } from "@components/trainer/BookingProgressCard";
import { useTrainerCalendar, firstActionableSession } from "@hooks/trainer/useTrainerCalendarRealtime";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import { loadSessionPlans } from "@lib/trainer/sessionPlanActions";
import AddSessionPlanModal from "@components/trainer/session/AddSessionPlanModal";
import StartChoiceModal from "@components/trainer/session/StartChoiceModal";
import CustomerHealthModal from "@components/trainer/session/CustomerHealthModal";
import SessionAttachmentsModal from "@components/trainer/SessionAttachmentsModal";
import { C } from "@components/auth/AuthTokens";
import { openMapsNavigation } from "@lib/openMapsNavigation";
import LocationCorrectionModal from "@components/trainer/LocationCorrectionModal";

// ─── Helpers (port dari app/trainer/schedule/index.tsx) ───────────────────────
const pad2 = (n: number) => String(n).padStart(2, "0");
const normalizeHM = (s: string) => {
  if (!s) return "00:00";
  const up = s.trim().toUpperCase();
  if (up.endsWith("AM") || up.endsWith("PM")) {
    const [hm, ap] = up.split(" ");
    let [h, m] = hm.split(":").map((n) => parseInt(n || "0", 10));
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return `${pad2(h)}:${pad2(m)}`;
  }
  const [h, m] = s.split(":");
  return `${pad2(parseInt(h || "0", 10))}:${pad2(parseInt((m || "0").slice(0, 2), 10))}`;
};
const toDateTime = (date: string, time: string) => new Date(`${date}T${normalizeHM(time)}:00`);
const timeText = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const INDO_DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const dayName = (ymd: string) => INDO_DAYS[new Date(`${ymd}T12:00:00`).getDay()];
const canCancel = (date: string, time: string) => toDateTime(date, time).getTime() - Date.now() > 60 * 60 * 1000;
const planKey = (date: string, time: string) => `${date}|${normalizeHM(time)}`;

// bookingType datang mentah dari kolom DB (mis. "Single"/"couple") — map ke kamus
// common.single/couple/group supaya ikut berganti bahasa, bukan textTransform saja.
const bookingTypeLabel = (t: ReturnType<typeof useTranslation>["t"], bookingType: string) => {
  const norm = (bookingType || "").toLowerCase();
  if (norm === "couple") return t("common", "couple");
  if (norm === "group") return t("common", "group");
  return t("common", "single");
};

// ─── Types ─────────────────────────────────────────────────────────────────────
type SessionRow = { date: string; time: string; status?: string };
type Participant = { id: string; name: string; avatar: string };

type BookingDetail = {
  trainerId: string;
  customerId: string;
  customerName: string;
  categoryId: string | null;
  categoryName: string;
  durationMinutes: number;
  bookingType: string;
  address: { name?: string; address?: string; latitude?: number; longitude?: number } | null;
  sessions: SessionRow[];
  totalAmount: number;
  participants: Participant[];
  finalEvaluationSubmittedAt: string | null;
  trainingRecommendation: string | null;
  nutritionRecommendation: string | null;
};

const getInitials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

export default function BookingDetailScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  // Bar CTA di bawah absolute-positioned; tanpa inset ini tombolnya tertimpa
  // navigation bar sistem (terbukti di device uji).
  const insets = useSafeAreaInsets();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { confirmSession, rejectSession, startSession, cancelWithin1Hour } = useTrainerCalendar();
  const { reschedDraft, confirming: confirmingReschedule, confirmReschedule } = useRescheduleDraft(() => loadAll());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<BookingDetail | null>(null);
  const [correctingLocation, setCorrectingLocation] = useState(false);
  const [tab, setTab] = useState<"detail" | "session" | "attachments">("detail");
  const [actionLoading, setActionLoading] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [sessionPlansMap, setSessionPlansMap] = useState<Record<string, string>>({});
  const [coachNotesMap, setCoachNotesMap] = useState<Record<string, string>>({});

  const [sessionPlanVisible, setSessionPlanVisible] = useState(false);
  const [attachmentsVisible, setAttachmentsVisible] = useState(false);
  const [startChoiceVisible, setStartChoiceVisible] = useState(false);
  const [healthVisible, setHealthVisible] = useState(false);
  const [pendingStart, setPendingStart] = useState<{ date: string; time: string } | null>(null);
  const [trainerName, setTrainerName] = useState("");

  const loadAll = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      const { data: booking } = await supabase
        .from("bookings")
        .select("id, trainer_id, customer_id, service_category_id, sessions, address, booking_type, members, final_evaluation_submitted_at, training_recommendation, nutrition_recommendation")
        .eq("id", bookingId)
        .maybeSingle();

      if (!booking) { setData(null); return; }

      const [{ data: category }, { data: avail }, { data: payment }, { data: primaryProfile }] = await Promise.all([
        booking.service_category_id
          ? supabase.from("service_categories").select("name").eq("id", booking.service_category_id).maybeSingle()
          : Promise.resolve({ data: null }),
        booking.service_category_id
          ? supabase.from("trainer_availability").select("session_duration_minutes")
              .eq("trainer_id", booking.trainer_id).eq("service_category_id", booking.service_category_id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from("payments").select("total_amount").eq("booking_id", bookingId)
          .order("created_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("profiles_public").select("full_name, avatar_url").eq("id", booking.customer_id).maybeSingle(),
      ]);

      const primaryName = primaryProfile?.full_name || "Customer";
      let participants: Participant[] = [{
        id: booking.customer_id,
        name: primaryName,
        avatar: primaryProfile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(getInitials(primaryName))}`,
      }];

      const memberIds: string[] = booking.members?.member_ids ?? [];
      if (booking.booking_type && booking.booking_type !== "single" && memberIds.length) {
        participants = [];
        for (const code of memberIds) {
          const { data: customerRow } = await resolveCustomerCode(code);
          if (!customerRow) continue;
          const { data: profile } = await supabase.from("profiles_public").select("full_name, avatar_url").eq("id", String(customerRow.id)).maybeSingle();
          const name = profile?.full_name || "Customer";
          participants.push({
            id: String(customerRow.id),
            name,
            avatar: profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(getInitials(name))}`,
          });
        }
      }

      setData({
        trainerId: booking.trainer_id,
        customerId: booking.customer_id,
        customerName: primaryName,
        categoryId: booking.service_category_id ?? null,
        categoryName: category?.name || "Training",
        durationMinutes: avail?.session_duration_minutes ?? 60, // ponytail: fallback 60m kalau trainer_availability belum ada row
        bookingType: booking.booking_type || "single",
        address: booking.address || null,
        sessions: (booking.sessions ?? []) as SessionRow[],
        totalAmount: Number(payment?.total_amount ?? 0),
        participants,
        finalEvaluationSubmittedAt: booking.final_evaluation_submitted_at ?? null,
        trainingRecommendation: booking.training_recommendation ?? null,
        nutritionRecommendation: booking.nutrition_recommendation ?? null,
      });

      const plans = await loadSessionPlans(bookingId);
      const planMap: Record<string, string> = {};
      plans.forEach((r) => { planMap[planKey(r.session_date, r.session_time)] = r.plan_text; });
      setSessionPlansMap(planMap);

      const { data: reports } = await supabase
        .from("training_session_reports")
        .select("session_date, session_time, feedback")
        .eq("booking_id", bookingId);
      const notesMap: Record<string, string> = {};
      (reports ?? []).forEach((r: any) => { if (r.feedback) notesMap[planKey(r.session_date, r.session_time)] = r.feedback; });
      setCoachNotesMap(notesMap);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useFocusEffect(useCallback(() => { loadAll(); }, [loadAll]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }, [loadAll]);

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user?.id) return;
      const { data: p } = await supabase.from("profiles_public").select("full_name").eq("id", auth.user.id).maybeSingle();
      if (p?.full_name) setTrainerName(p.full_name);
    })();
  }, []);

  const sortedSessions = useMemo(
    () => data ? [...data.sessions].sort((a, b) => toDateTime(a.date, a.time).getTime() - toDateTime(b.date, b.time).getTime()) : [],
    [data]
  );
  const firstActive = useMemo(() => data ? firstActionableSession(data.sessions as any) : null, [data]);
  const bookingHasInProgress = useMemo(() => data ? data.sessions.some((s) => s.status === "in_progress") : false, [data]);
  const isReschedulePending = !!(reschedDraft && data && reschedDraft.bookingId === bookingId);
  const liveSessions = data ? data.sessions.filter((s) => (s.status ?? "").toLowerCase() !== "cancelled") : [];
  const pendingCount = liveSessions.filter((s) => (s.status ?? "").toLowerCase() === "pending_confirmation").length;
  const hasPendingConfirmation = pendingCount > 0;
  // Semua sesi masih pending = "Booking Confirmation"; sebagian sudah dikonfirmasi = "Pending Confirmation"
  const isAllPending = pendingCount > 0 && pendingCount === liveSessions.length;
  const { done, total } = data ? sessionProgress({ sessions: data.sessions, status_group: data.finalEvaluationSubmittedAt ? "completed" : "" }) : { done: 0, total: 0 };
  const isFullyCompleted = data ? data.sessions.every((s) => (s.status ?? "").toLowerCase() === "completed") : false;
  // Rollup Coach Notes = feedback SEMUA sesi, urut sesuai urutan sesi (bukan hanya sesi pertama).
  const allCoachNotes = data
    ? data.sessions
        .map((s) => coachNotesMap[planKey(s.date, s.time)])
        .filter((n): n is string => !!n && !!n.trim())
    : [];
  const hasAnyPlan = Object.keys(sessionPlansMap).length > 0;

  const catStyle = data ? getGroupStyleByHash(data.categoryId || data.categoryName) : null;

  // ─── Actions (port 1:1 dari schedule/index.tsx) ─────────────────────────────
  const doConfirmSession = async (s: SessionRow) => {
    setActionLoading(true);
    const res = await confirmSession(bookingId, s.date, s.time);
    setActionLoading(false);
    if (!res.ok) { showAppAlert({ type: "error", title: "Gagal", message: res.error || "Tidak bisa konfirmasi sesi." }); return; }
    showAppAlert({ type: "success", title: "Sesi Dikonfirmasi", message: `Sesi ${s.date} ${normalizeHM(s.time)} dikonfirmasi. Customer diberitahu.` });
    loadAll();
  };

  const doRejectSession = async (s: SessionRow) => {
    const ok = await new Promise<boolean>((res) =>
      showAppAlert({
        type: "warning",
        title: "Tolak Sesi",
        message: `Tolak sesi ${s.date} ${normalizeHM(s.time)}? Customer akan diberitahu.`,
        actions: [
          { label: "Batal", style: "cancel", onPress: () => res(false) },
          { label: "Tolak", style: "destructive", onPress: () => res(true) },
        ],
      })
    );
    if (!ok) return;
    setActionLoading(true);
    const res = await rejectSession(bookingId, s.date, s.time);
    setActionLoading(false);
    if (!res.ok) { showAppAlert({ type: "error", title: "Gagal", message: res.error || "Tidak bisa menolak sesi." }); return; }
    showAppAlert({ type: "success", title: "Sesi Ditolak", message: "Customer sudah diberitahu." });
    loadAll();
  };

  const doHealthChecked = useCallback(async () => {
    if (!pendingStart) return;
    const res = await startSession(bookingId, pendingStart.date, pendingStart.time);
    if (!res.ok) showAppAlert({ type: "error", title: "Gagal", message: res.error || "Tidak bisa memulai sesi." });
    else showAppAlert({ type: "success", title: "Pelatihan Dimulai! 💪", message: `Sesi ${pendingStart.date} pukul ${normalizeHM(pendingStart.time)} sudah dimulai.` });
    setPendingStart(null);
    loadAll();
  }, [pendingStart, bookingId, startSession]);

  const doStartSession = (s: SessionRow) => {
    setPendingStart({ date: s.date, time: s.time });
    setStartChoiceVisible(true);
  };

  const doStartNow = () => { setStartChoiceVisible(false); doHealthChecked(); };
  const doOpenAssessment = () => { setStartChoiceVisible(false); setTimeout(() => setHealthVisible(true), 200); };

  const doDoneSession = (s: SessionRow) => {
    if (!data) return;
    const startHM = normalizeHM(s.time);
    const dt = toDateTime(s.date, s.time);
    dt.setMinutes(dt.getMinutes() + data.durationMinutes);
    const endHM = timeText(dt);
    const idx = sortedSessions.findIndex((x) => x.date === s.date && normalizeHM(x.time) === startHM);
    router.push({
      pathname: "/trainer/training-finish",
      params: {
        bookingId, customerName: data.customerName, category: data.categoryName,
        date: s.date, startHour: startHM, endHour: endHM, day: dayName(s.date),
        session: idx >= 0 ? `Sesi ${idx + 1}` : undefined, customerId: data.customerId,
      },
    });
  };

  const doRescheduleSession = (s: SessionRow) => {
    if (!data) return;
    router.push({
      pathname: "/trainer/reschedule-calendar",
      params: {
        mode: "reschedule",
        bookingId,
        trainerId: data.trainerId,
        serviceCategoryId: data.categoryId ?? undefined,
        originalCount: "1",
        targetDate: s.date,
        targetTime: s.time,
      },
    });
  };

  const doConfirmReschedule = async (s: SessionRow) => {
    const res = await confirmReschedule({ date: s.date, time: s.time });
    if (!res.ok) { showAppAlert({ type: "error", title: "Gagal", message: res.error || "Tidak bisa konfirmasi reschedule." }); return; }
    showAppAlert({ type: "success", title: "Berhasil", message: "Reschedule berhasil dikonfirmasi." });
  };

  const doCancelSession = async (s: SessionRow) => {
    if (!canCancel(s.date, s.time)) {
      showAppAlert({ type: "warning", title: "Tidak Dapat Dibatalkan", message: "Pembatalan hanya bisa dilakukan lebih dari 1 jam sebelum jadwal pelatihan." });
      return;
    }
    const ok = await new Promise<boolean>((res) =>
      showAppAlert({
        type: "warning",
        title: "Batalkan Sesi",
        message: `Ajukan pembatalan sesi ${s.date} pukul ${normalizeHM(s.time)}? Customer perlu menyetujui dulu sebelum sesi ini benar-benar batal.`,
        actions: [
          { label: "Tidak", style: "cancel", onPress: () => res(false) },
          { label: "Ajukan Pembatalan", style: "destructive", onPress: () => res(true) },
        ],
      })
    );
    if (!ok) return;
    setActionLoading(true);
    const res = await cancelWithin1Hour(bookingId, s.date, s.time);
    setActionLoading(false);
    if (!res.ok) { showAppAlert({ type: "error", title: "Gagal", message: res.error || "Tidak bisa mengajukan pembatalan." }); return; }
    showAppAlert({ type: "success", title: "Menunggu Persetujuan", message: "Customer sudah diberitahu dan perlu menyetujui pembatalan ini." });
    loadAll();
  };

  const openChat = () => {
    if (!data) return;
    router.push({ pathname: "/trainer/message", params: { otherName: data.customerName, meRole: "trainer", customerId: data.customerId, conversationId: "" } });
  };

  // ─── Bottom bar CTA ──────────────────────────────────────────────────────────
  const inProgressSession = data?.sessions.find((s) => (s.status ?? "").toLowerCase() === "in_progress") ?? null;

  let primaryCta: { label: string; icon: React.ReactNode; bg: string; textColor: string; disabled?: boolean; onPress?: () => void } | null = null;
  if (isReschedulePending) {
    primaryCta = { label: t("bookingDetail", "startSession"), icon: <PlayIcon size={16} color="#888" />, bg: colors.surfaceMuted, textColor: "#888", disabled: true };
  } else if (inProgressSession) {
    primaryCta = { label: t("bookingDetail", "finishSession"), icon: <FlagIcon size={16} color="#0A0A0A" />, bg: "#2AC659", textColor: "#0A0A0A", onPress: () => doDoneSession(inProgressSession) };
  } else if (!hasPendingConfirmation && !isFullyCompleted && firstActive) {
    primaryCta = hasAnyPlan
      ? { label: t("bookingDetail", "startSession"), icon: <PlayIcon size={16} color="#1C1C1C" />, bg: "#E7CA66", textColor: "#1C1C1C", onPress: () => doStartSession(firstActive as SessionRow) }
      : { label: t("bookingDetail", "addSessionPlan"), icon: <BookOpenIcon size={16} color="#1C1C1C" />, bg: "#E7CA66", textColor: "#1C1C1C", onPress: () => setSessionPlanVisible(true) };
  }

  if (loading && !data) {
    return (
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#E7CA66" />
      </LinearGradient>
    );
  }

  if (!data) {
    return (
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: colors.subtext }}>Booking tidak ditemukan.</Text>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: wp("5%"), paddingTop: hp("1%") }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ width: wp("11%"), height: wp("11%"), borderRadius: 999, backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}
          >
            <ArrowLeftIcon size={wp("5.5%")} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: wp("5%"), paddingTop: hp("1.5%"), paddingBottom: hp("12%") }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {(hasPendingConfirmation || isReschedulePending) && (
            <View style={{ alignSelf: "flex-start", backgroundColor: isReschedulePending || isAllPending ? "#E5675722" : "#E0974D22", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7, marginBottom: hp("1.5%") }}>
              <Text style={{ color: isReschedulePending || isAllPending ? "#EF4444" : "#E0974D", fontWeight: "700", fontSize: 13 }}>
                {isReschedulePending
                  ? t("common", "reschedulingConfirmation")
                  : t("common", isAllPending ? "bookingConfirmation" : "pendingConfirmation")}
              </Text>
            </View>
          )}

          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
            <Text style={{ color: colors.subtext, fontSize: 12 }}>{t("common", "session")}</Text>
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{done} / {total}</Text>
          </View>
          <ProgressBar done={done} total={total} color={inProgressSession ? "#E7CA66" : (catStyle?.fg ?? "#E7CA66")} />

          {!!data.address?.latitude && !!data.address?.longitude && (
            <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, marginTop: hp("2%") }}>
              <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 4 }}>{t("bookingDetail", "address")}</Text>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600", lineHeight: 20 }}>{data.address.address || "-"}</Text>
              {!!data.address.name && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
                  <MapPinIcon size={13} color={colors.subtext} />
                  <Text style={{ color: colors.subtext, fontSize: 12 }}>{data.address.name}</Text>
                </View>
              )}
              <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 10 }}>
                <TouchableOpacity
                  onPress={() => setCorrectingLocation(true)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.subtext, fontWeight: "600", fontSize: 12 }}>Koreksi Titik</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => openMapsNavigation(data.address!.latitude!, data.address!.longitude!, data.address!.name)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, backgroundColor: "#E7CA6620" }}
                >
                  <MapPinIcon size={13} color="#E7CA66" />
                  <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 12 }}>{t("bookingDetail", "getDirection")}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {data.address?.latitude != null && data.address?.longitude != null && (
            <LocationCorrectionModal
              visible={correctingLocation}
              onClose={() => setCorrectingLocation(false)}
              customerId={data.customerId}
              initialLat={data.address.latitude}
              initialLng={data.address.longitude}
              locationName={data.address.name}
              onSaved={async (lat, lng) => {
                const nextAddress = { ...data.address, latitude: lat, longitude: lng };
                setData({ ...data, address: nextAddress });
                await supabase.from("bookings").update({ address: nextAddress }).eq("id", String(bookingId));
              }}
            />
          )}

          <View style={{ flexDirection: "row", gap: 8, marginTop: hp("2%"), marginBottom: hp("2%") }}>
            {([
              { key: "detail", labelKey: "tabDetail" },
              { key: "session", labelKey: "tabSession" },
              { key: "attachments", labelKey: "tabAttachments" },
            ] as const).map((tabItem) => {
              const active = tab === tabItem.key;
              return (
                <TouchableOpacity
                  key={tabItem.key}
                  onPress={() => setTab(tabItem.key)}
                  style={{ flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: "center", backgroundColor: active ? "#E7CA66" : colors.surface, borderWidth: 1, borderColor: active ? "#E7CA66" : colors.border }}
                >
                  <Text style={{ color: active ? "#1C1C1C" : colors.subtext, fontWeight: "700", fontSize: 12.5 }}>{t("bookingDetail", tabItem.labelKey)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {tab === "detail" && (
            <View>
              <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: hp("1.5%") }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    {catStyle && <catStyle.Icon size={16} color={catStyle.fg} />}
                    <Text style={{ color: catStyle?.fg ?? "#E7CA66", fontWeight: "700", fontSize: 15 }}>{data.categoryName}</Text>
                  </View>
                  <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Text style={{ color: colors.subtext, fontSize: 12 }}>⏱ {data.durationMinutes} m</Text>
                  </View>
                </View>
                <Text style={{ color: colors.subtext, fontSize: 13, marginTop: 10, textTransform: "capitalize" }}>
                  {bookingTypeLabel(t, data.bookingType)} ·{" "}
                  {data.participants.length === 1
                    ? t("common", "forPersonSingular")
                    : t("common", "forPeoplePlural").replace("{n}", String(data.participants.length))}
                </Text>
                <View style={{ flexDirection: "row", gap: 16, marginTop: 10, flexWrap: "wrap" }}>
                  {data.participants.map((p) => (
                    <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Image source={{ uri: p.avatar }} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceMuted }} />
                      <Text style={{ color: colors.text, fontSize: 12 }}>{p.name}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ color: colors.subtext, fontSize: 14 }}>Total</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Rp {data.totalAmount.toLocaleString("id-ID")}</Text>
                  <ChevronRightIcon size={14} color={colors.subtext} />
                </View>
              </View>
            </View>
          )}

          {tab === "session" && (
            <View style={{ gap: 10 }}>
              {sortedSessions.map((s, i) => {
                const st = (s.status ?? "upcoming").toLowerCase();
                const key = planKey(s.date, s.time);
                const isFirstActive = !!firstActive && firstActive.date === s.date && normalizeHM(firstActive.time) === normalizeHM(s.time);
                const canStart = st === "ongoing" && isFirstActive && !bookingHasInProgress;
                // Kalau draft menyimpan sesi asal, cocokkan persis — tanpa itu booking
                // dengan beberapa sesi `upcoming` akan menampilkan kartu konfirmasi
                // di baris yang salah.
                const isTargetOfReschedule =
                  !!reschedDraft &&
                  reschedDraft.bookingId === bookingId &&
                  st === "upcoming" &&
                  (reschedDraft.targetDate
                    ? reschedDraft.targetDate === s.date &&
                      normalizeHM(reschedDraft.targetTime ?? "") === normalizeHM(s.time)
                    : true);

                let borderColor = colors.border;
                if (st === "completed") borderColor = "#2AC659";
                if (isTargetOfReschedule) borderColor = "#E56D61";

                return (
                  <View key={i} style={{ backgroundColor: colors.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor }}>
                    {isTargetOfReschedule ? (
                      <>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                          <View>
                            <Text style={{ color: colors.subtext, fontSize: 12, textDecorationLine: "line-through" }}>
                              {s.date} {normalizeHM(s.time)}
                            </Text>
                            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700", marginTop: 2 }}>
                              {reschedDraft!.sessions[0].date} {normalizeHM(reschedDraft!.sessions[0].time)}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => doConfirmReschedule(s)}
                            disabled={confirmingReschedule}
                            style={{ backgroundColor: "#E7CA66", borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 }}
                          >
                            <Text style={{ color: "#1C1C1C", fontWeight: "800", fontSize: 12 }}>
                              {confirmingReschedule ? "..." : t("bookingDetail", "confirm")}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    ) : (
                      <>
                        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.subtext, fontSize: 11 }}>{s.date} {normalizeHM(s.time)}</Text>
                            {st === "cancel_pending" ? (
                              <Text style={{ color: "#E56D61", fontSize: 11.5, fontWeight: "700", marginTop: 2 }}>
                                Menunggu persetujuan pembatalan dari customer
                              </Text>
                            ) : null}
                            {!!sessionPlansMap[key] ? (
                              <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600", marginTop: 2 }}>{sessionPlansMap[key]}</Text>
                            ) : st === "pending_confirmation" ? null : (
                              <Text style={{ color: colors.subtext, fontSize: 12.5, fontStyle: "italic", marginTop: 2 }}>Belum ada rencana sesi.</Text>
                            )}
                          </View>
                          {st === "completed" ? (
                            <CheckCircleIcon size={20} color="#2AC659" />
                          ) : (
                            <TouchableOpacity onPress={() => setSessionPlanVisible(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                              <PencilSquareIcon size={16} color="#E7CA66" />
                            </TouchableOpacity>
                          )}
                        </View>

                        {!!coachNotesMap[key] && (
                          <TouchableOpacity
                            onPress={() => setExpandedNotes((p) => ({ ...p, [key]: !p[key] }))}
                            style={{ backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 9, marginTop: 8 }}
                          >
                            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                              <Text style={{ color: colors.subtext, fontSize: 10.5 }}>{t("bookingDetail", "coachNotes")}</Text>
                              {expandedNotes[key] ? <ChevronUpIcon size={13} color={colors.subtext} /> : <ChevronDownIcon size={13} color={colors.subtext} />}
                            </View>
                            <Text style={{ color: colors.text, fontSize: 11.5, marginTop: 4 }} numberOfLines={expandedNotes[key] ? undefined : 1}>
                              {coachNotesMap[key]}
                            </Text>
                          </TouchableOpacity>
                        )}

                        {st === "pending_confirmation" && (
                          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                            <TouchableOpacity
                              onPress={() => doRejectSession(s)} disabled={actionLoading}
                              style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 10, backgroundColor: "transparent", borderWidth: 1, borderColor: "#EF4444" }}
                            >
                              <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 12 }}>{t("bookingDetail", "reject")}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => doConfirmSession(s)} disabled={actionLoading}
                              style={{ flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: "#E7CA66", alignItems: "center" }}
                            >
                              <Text style={{ color: "#1C1C1C", fontWeight: "800", fontSize: 12 }}>✓ {t("bookingDetail", "confirm")}</Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        {canStart && (
                          <TouchableOpacity onPress={() => doStartSession(s)} disabled={actionLoading} style={{ marginTop: 10, borderRadius: 10, paddingVertical: 10, backgroundColor: "#E7CA66", alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 6 }}>
                            <PlayIcon size={15} color="#1C1C1C" />
                            <Text style={{ color: "#1C1C1C", fontWeight: "800", fontSize: 12.5 }}>Mulai Pelatihan</Text>
                          </TouchableOpacity>
                        )}

                        {st === "in_progress" && (
                          <TouchableOpacity onPress={() => doDoneSession(s)} disabled={actionLoading} style={{ marginTop: 10, borderRadius: 10, paddingVertical: 10, backgroundColor: "#2AC659", alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 6 }}>
                            <FlagIcon size={15} color="#0A0A0A" />
                            <Text style={{ color: "#0A0A0A", fontWeight: "800", fontSize: 12.5 }}>Selesaikan Pelatihan</Text>
                          </TouchableOpacity>
                        )}

                        {/* Sesi `upcoming` belum bisa dimulai (Start baru muncul saat `ongoing`),
                            jadi Batalkan/Reschedule tidak boleh ikut disembunyikan untuk sesi
                            paling awal — kalau tidak, booking 1 sesi tidak punya aksi apa pun. */}
                        {st === "upcoming" && canCancel(s.date, s.time) && (
                          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                            <TouchableOpacity onPress={() => doCancelSession(s)} disabled={actionLoading} style={{ flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: "#EF444412", borderWidth: 1, borderColor: "#EF444433", alignItems: "center" }}>
                              <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 12 }}>Batalkan</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => doRescheduleSession(s)} style={{ flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: "#E7CA6615", borderWidth: 1, borderColor: "#E7CA6640", alignItems: "center" }}>
                              <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 12 }}>Reschedule</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {tab === "attachments" && (
            isFullyCompleted ? (
              <View style={{ gap: 10 }}>
                <TouchableOpacity
                  onPress={() => setHealthVisible(true)}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <ClipboardDocumentCheckIcon size={18} color={colors.subtext} />
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{t("bookingDetail", "healthAssessment")}</Text>
                  </View>
                  <ChevronRightIcon size={16} color={colors.subtext} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setAttachmentsVisible(true)}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <PaperClipIcon size={18} color={colors.subtext} />
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{t("bookingDetail", "sessionPhotos")}</Text>
                  </View>
                  <ChevronRightIcon size={16} color={colors.subtext} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => router.push(`/trainer/booking-evaluation/${bookingId}`)}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <ClipboardDocumentCheckIcon size={18} color="#E7CA66" />
                    <Text style={{ color: "#E7CA66", fontSize: 13, fontWeight: "700" }}>
                      {t("bookingDetail", data.finalEvaluationSubmittedAt ? "viewFinalEvaluation" : "fillFinalEvaluation")}
                    </Text>
                  </View>
                  <ChevronRightIcon size={16} color="#E7CA66" />
                </TouchableOpacity>

                {allCoachNotes.length > 0 && (
                  <View style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}>
                    <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13, marginBottom: 6 }}>{t("bookingDetail", "coachNotes")}</Text>
                    {allCoachNotes.map((note, i) => (
                      <Text key={i} style={{ color: colors.subtext, fontSize: 12.5, lineHeight: 18, marginTop: i === 0 ? 0 : 8 }}>
                        {note}
                      </Text>
                    ))}
                  </View>
                )}

                <View style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13, marginBottom: 6 }}>{t("bookingDetail", "trainingRecommendation")}</Text>
                  <Text style={{ color: colors.subtext, fontSize: 12.5, lineHeight: 18 }}>
                    {data.trainingRecommendation || "Belum diisi."}
                  </Text>
                </View>

                <View style={{ backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14 }}>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13, marginBottom: 6 }}>{t("bookingDetail", "nutritionRecommendation")}</Text>
                  <Text style={{ color: colors.subtext, fontSize: 12.5, lineHeight: 18 }}>
                    {data.nutritionRecommendation || "Belum diisi."}
                  </Text>
                </View>
              </View>
            ) : (
              <TouchableOpacity onPress={() => setAttachmentsVisible(true)} style={{ alignItems: "center", paddingVertical: 60 }}>
                <PaperClipIcon size={28} color={colors.subtext} />
                <Text style={{ color: colors.subtext, fontSize: 13, marginTop: 10 }}>{t("bookingDetail", "noAttachments")}</Text>
              </TouchableOpacity>
            )
          )}
        </ScrollView>

        {/* Bottom bar */}
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 10, padding: wp("5%"), paddingBottom: hp("2.5%") + insets.bottom, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border }}>
          <TouchableOpacity
            onPress={openChat}
            style={{ flex: primaryCta ? 1 : 1, borderRadius: 12, borderWidth: 1, borderColor: "#E7CA66", paddingVertical: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
          >
            <ChatBubbleOvalLeftIcon size={16} color="#E7CA66" />
            <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13 }}>{t("tabBar", "chat")}</Text>
          </TouchableOpacity>
          {primaryCta && (
            <TouchableOpacity
              onPress={primaryCta.onPress}
              disabled={primaryCta.disabled || actionLoading}
              style={{ flex: 1, borderRadius: 12, paddingVertical: 13, backgroundColor: primaryCta.bg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              {primaryCta.icon}
              <Text style={{ color: primaryCta.textColor, fontWeight: "800", fontSize: 13 }}>{primaryCta.label}</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      <AddSessionPlanModal
        visible={sessionPlanVisible}
        bookingId={bookingId}
        trainerId={data.trainerId}
        sessions={data.sessions.map((s) => ({ date: s.date, time: s.time }))}
        onClose={() => setSessionPlanVisible(false)}
        onSaved={() => loadAll()}
      />

      <SessionAttachmentsModal
        visible={attachmentsVisible}
        bookingId={bookingId}
        trainerId={data.trainerId}
        mode={isFullyCompleted ? "completed" : "active"}
        onClose={() => setAttachmentsVisible(false)}
      />

      <StartChoiceModal
        visible={startChoiceVisible}
        onClose={() => { setStartChoiceVisible(false); setPendingStart(null); }}
        onStartNow={doStartNow}
        onCompleteAssessment={doOpenAssessment}
      />

      <CustomerHealthModal
        visible={healthVisible}
        customerId={data.customerId}
        customerName={data.customerName}
        trainerId={data.trainerId}
        trainerName={trainerName}
        onClose={() => { setHealthVisible(false); if (pendingStart) setPendingStart(null); }}
        onHealthChecked={() => doHealthChecked()}
      />
    </LinearGradient>
  );
}
