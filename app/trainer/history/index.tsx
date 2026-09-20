import { sendNotification } from "@lib/notifications/sendNotification";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  FlatList,
  Platform,
  KeyboardAvoidingView,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { C } from "@components/auth/AuthTokens";
import {
  SearchIcon as MagnifyingGlassIcon, CalendarIcon, CrossIcon as XMarkIcon,
  BackIconFigma as ArrowLeftIcon, ChatIcon as ChatBubbleOvalLeftEllipsisIcon, LockSquareIcon as LockClosedIcon,
  ChevronDownIcon, ChevronUpIcon,
} from "@lib/icons";
import { Calendar } from "react-native-calendars";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { useTrainerBookingsRealtime } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { useFocusEffect, useRouter, useLocalSearchParams } from "expo-router";
import { supabase } from "@lib/supabase";
import { PaymentWebviewModal } from "@components/modal/PaymentWebviewModal";

import { useLatestBookingPayments } from "@hooks/useLatestBookingPayments";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import { isPendingPaymentStatus } from "@lib/payment/paymentStatus";
import { HistoryCard } from "@components/customer/history/HistoryCard";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

// ✅ jangan hilangkan
import SessionDetailModal from "@components/customer/history/SessionDetailModal";
import SessionAttachmentsModal from "@components/trainer/SessionAttachmentsModal";
import { useTrainingSessionReportsRealtime, type TrainingSessionReport } from "@hooks/useTrainingSessionReportsRealtime";

type StatusGroup = "pending_payment" | "pending_confirmation" | "completed" | "ongoing" | "upcoming" | "cancelled";

const pad2 = (n: number) => String(n).padStart(2, "0");
const toDateTime = (date: string, time: string) => new Date(`${date}T${time.slice(0, 5)}:00`);

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const parseDate = (s: string) => {
  if (!s) return null;
  const [y, m, d] = s.split("-").map((n) => Number(n));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

const toISOLocal = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// base status dari sesi (tanpa payment)
function statusGroupFromSessions(
  sessions: { date: string; time: string; status?: string }[],
): Exclude<StatusGroup, "pending_payment"> {
  const today = todayStr();
  const hasCompleted = sessions.some((s) => s.status === "completed");
  const hasCancelled = sessions.some((s) => s.status === "cancelled" || s.status === "cancel_pending");
  const hasActiveToday = sessions.some(
    (s) => s.date === today && (!s.status || s.status === "upcoming" || s.status === "ongoing"),
  );

  const hasActiveNow = sessions.some(
    (s) => s.status === "in_progress" || s.status === "waiting_customer_confirm",
  );

  if (hasCancelled && !hasCompleted && !hasActiveToday && !hasActiveNow) return "cancelled";
  if (hasActiveNow) return "ongoing";
  if (hasActiveToday) return "ongoing";
  if (hasCompleted) return "completed";
  const allPending = sessions.length > 0 && sessions.every((s) => s.status === "pending_confirmation");
  if (allPending) return "pending_confirmation";
  return "upcoming";
}

export type SessionItem = {
  id: string;
  booking: any; // EnrichedBooking
  bookingId: string;
  coach_name: string;
  category_names: string[];
  date: string;
  times: string[];
  sessions: { date: string; time: string; status?: string }[];
  status_group: StatusGroup;
  status_raw: string;
  notes?: string | null;
  sessionLabel?: string;
};

type FnResult<T> = { data: T | null; error: any | null };

function withTimeout<T>(p: Promise<T>, ms: number, label = "timeout"): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    t = setTimeout(() => rej(new Error(label)), ms);
  });
  return Promise.race([p, timeout]).finally(() => {
    if (t) clearTimeout(t);
  }) as Promise<T>;
}


const TrainerHistory: React.FC = () => {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ openBookingId?: string }>();
  const { bookings, loading, reload } = useTrainerBookingsRealtime();
  const { unreadCount } = useNotifications();
  const { status: verifStatus, loading: verifLoading } = useVerificationStatus();

  const bookingIds = useMemo(() => (bookings || []).map((b: any) => String(b.id)), [bookings]);
  const { map: latestPaymentMap, reload: reloadPayments } = useLatestBookingPayments(bookingIds);

  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([reload(), reloadPayments?.()]);
    } finally {
      setRefreshing(false);
    }
  };

  // reschedule draft — shared hook (dipakai juga app/trainer/schedule/index.tsx)
  const {
    reschedDraft, confirming: confirmingReschedule, loadReschedDraft, clearDraft, confirmReschedule,
  } = useRescheduleDraft(() => { reload(); reloadPayments(); });
  const [cancellingSession, setCancellingSession] = useState(false);

  // Coach Notes (training_session_reports.feedback) per-sesi completed — Figma Completed Bookings/Session.png
  const [coachNotesMap, setCoachNotesMap] = useState<Record<string, string>>({});
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!bookingIds.length) { setCoachNotesMap({}); return; }
    (async () => {
      const { data } = await supabase
        .from("training_session_reports")
        .select("booking_id, session_date, session_time, feedback")
        .in("booking_id", bookingIds);
      const map: Record<string, string> = {};
      (data ?? []).forEach((r: any) => {
        if (!r.feedback) return;
        map[`${r.booking_id}|${r.session_date}|${String(r.session_time).slice(0, 5)}`] = r.feedback;
      });
      setCoachNotesMap(map);
    })();
  }, [bookingIds]);

  // filter UI
  const [showRangePicker, setShowRangePicker] = useState(false);
  const [rangeStart, setRangeStart] = useState<string>("");
  const [rangeEnd, setRangeEnd] = useState<string>("");

  const { groups } = useCategoriesRealtime();
  const categoriesForFilter = useMemo(() => {
    const names = groups.flatMap((g: any) => g.categories.map((c: any) => c.name));
    return ["All", ...Array.from(new Set(names)).sort((a, b) => a.localeCompare(b))];
  }, [groups]);

  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  // Payment webview
  const [paying, setPaying] = useState(false);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentBookingId, setPaymentBookingId] = useState<string | null>(null);

  useEffect(() => {
  console.log("PAYMENT_STATE", { paymentVisible, paymentUrl, paymentBookingId });
}, [paymentVisible, paymentUrl, paymentBookingId]);


  // ⬇️ Per-SESI: tiap sesi jadi 1 item agar sesi dengan status berbeda
  // tidak tergabung dalam satu kartu (lebih jelas & informatif).
  const sessionItems: SessionItem[] = useMemo(() => {
    const items: SessionItem[] = [];

    for (const b of bookings as any[]) {
      const sessions = (b.sessions ?? []) as { date: string; time: string; status?: string }[];
      if (!sessions.length) continue;

      const sortedAll = [...sessions]
        .filter((s) => s.date && s.time)
        .sort((a, bb) => toDateTime(a.date, a.time).getTime() - toDateTime(bb.date, bb.time).getTime());
      const total = sortedAll.length;

      const latest = latestPaymentMap[String(b.id)];
      const latestStatus = latest?.status ?? null;
      let isExpired = false;
      if (latest && isPendingPaymentStatus(latestStatus)) {
        const diffMs = new Date().getTime() - new Date(latest.created_at).getTime();
        if (diffMs >= 60 * 60 * 1000) isExpired = true;
      }

      sortedAll.forEach((s, idx) => {
        const time = s.time.slice(0, 5);
        // status grup per-sesi
        const baseGroup = statusGroupFromSessions([s]);
        const status_group: StatusGroup =
          baseGroup === "upcoming" && isPendingPaymentStatus(latestStatus)
            ? (isExpired ? "cancelled" : "pending_payment")
            : baseGroup;

        items.push({
          id: `${b.id}-${s.date}-${time}`,
          booking: b,
          bookingId: String(b.id),
          coach_name: b.customer_name || "Customer",
          category_names: b.category_name ? [b.category_name] : [],
          date: s.date,
          times: [time],
          sessions: [s],
          status_group,
          status_raw: s.status ?? "upcoming",
          notes: b.notes,
          sessionLabel: total > 1 ? `Sesi ${idx + 1}/${total}` : undefined,
        });
      });
    }

    return items.sort((a, b) => {
      const da = toDateTime(a.date, a.times[0] ?? "00:00").getTime();
      const db = toDateTime(b.date, b.times[0] ?? "00:00").getTime();
      return db - da;
    });
  }, [bookings, latestPaymentMap]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);

    return sessionItems.filter((row) => {
      if (categoryFilter !== "All") {
        const match = row.category_names.some((nm) => nm.toLowerCase() === categoryFilter.toLowerCase());
        if (!match) return false;
      }

      if (q) {
        const hay = `${row.coach_name} ${row.category_names.join(" ")} ${row.status_group}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (from || to) {
        const d = parseDate(row.date);
        if (!d) return false;
        if (from && d < from) return false;
        if (to && d > to) return false;
      }

      return true;
    });
  }, [sessionItems, search, categoryFilter, dateFrom, dateTo]);

  const byGroup = (g: StatusGroup) => filteredSessions.filter((row) => row.status_group === g);

  const [attachmentsBookingId, setAttachmentsBookingId] = useState<string | null>(null);
  const [attachmentsTrainerId, setAttachmentsTrainerId] = useState<string | null>(null);

  // Modal detail (jangan dihapus)
  const [sessionModalVisible, setSessionModalVisible] = useState(false);
  const [sessionModalItem, setSessionModalItem] = useState<SessionItem | null>(null);
  const [selectedSessionTime, setSelectedSessionTime] = useState<string | null>(null);

  const { reports, loading: reportsLoading } = useTrainingSessionReportsRealtime({
    bookingId: sessionModalItem?.bookingId ?? undefined,
  });

  const currentSessionStatus: string | null = useMemo(() => {
    if (!sessionModalItem || !selectedSessionTime) return null;
    const s = sessionModalItem.sessions.find((ss) => ss.time.slice(0, 5) === selectedSessionTime);
    return s?.status ?? null;
  }, [sessionModalItem, selectedSessionTime]);

  const currentSessionReport: TrainingSessionReport | null = useMemo(() => {
    if (!sessionModalItem || !selectedSessionTime) return null;
    const date = sessionModalItem.date;
    return (
      reports.find(
        (r: any) =>
          r.booking_id === sessionModalItem.bookingId &&
          r.session_date === date &&
          r.session_time.slice(0, 5) === selectedSessionTime,
      ) || null
    );
  }, [reports, sessionModalItem, selectedSessionTime]);

  const openBooking = (item: SessionItem) => {
    setSessionModalItem(item);
    setSelectedSessionTime(item.times[0] ?? null);
    setSessionModalVisible(true);
  };

  const closeSessionModal = () => {
    setSessionModalVisible(false);
    setSessionModalItem(null);
    setSelectedSessionTime(null);
  };

  // Handle buka booking dari notifikasi (openBookingId param)
  useEffect(() => {
    if (params.openBookingId && sessionItems.length > 0 && !sessionModalVisible) {
      const targetItem = sessionItems.find(item => item.bookingId === params.openBookingId);
      if (targetItem) {
        openBooking(targetItem);
        router.setParams({ openBookingId: "" });
      }
    }
  }, [params.openBookingId, sessionItems]);

  const buildRangeMarks = (start?: string, end?: string) => {
    const marks: Record<string, any> = {};
    if (!start && !end) return marks;

    const s = start ? parseDate(start) : null;
    const e = end ? parseDate(end) : null;

    if (s && !e) {
      const k = toISOLocal(s);
      marks[k] = { startingDay: true, endingDay: true, color: "#E7CA66", textColor: "#000" };
      return marks;
    }

    if (!s || !e) return marks;

    const startD = new Date(Math.min(s.getTime(), e.getTime()));
    const endD = new Date(Math.max(s.getTime(), e.getTime()));

    startD.setHours(12, 0, 0, 0);
    endD.setHours(12, 0, 0, 0);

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

      cur.setDate(cur.getDate() + 1);
      cur.setHours(12, 0, 0, 0);
    }
    return marks;
  };

  const onPickRangeDay = (day: { dateString: string }) => {
    const picked = day.dateString;
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(picked);
      setRangeEnd("");
      return;
    }
    if (rangeStart && !rangeEnd) {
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

  useFocusEffect(
    useCallback(() => {
      loadReschedDraft();
      reloadPayments();
    }, [loadReschedDraft, reloadPayments]),
  );

  const handleConfirmReschedule = useCallback(async () => {
    const target = sessionModalItem && reschedDraft?.bookingId === sessionModalItem.bookingId && selectedSessionTime
      ? { date: sessionModalItem.date, time: selectedSessionTime }
      : undefined;
    const res = await confirmReschedule(target);
    if (!res.ok) { showAppAlert({ type: "error", title: "Gagal", message: res.error || "Tidak bisa konfirmasi reschedule." }); return; }
    closeSessionModal();
    showAppAlert({ type: "success", title: "Berhasil", message: "Reschedule berhasil dikonfirmasi." });
  }, [confirmReschedule, sessionModalItem, reschedDraft, selectedSessionTime]);

  // ✅ FULL LOGIC: CANCEL CURRENT SESSION (dari versi lama)
  const handleCancelCurrentSession = useCallback(async () => {
    if (!sessionModalItem || !selectedSessionTime) return;
    setCancellingSession(true);

    try {
      const session = sessionModalItem.sessions.find((s) => s.time.slice(0, 5) === selectedSessionTime);
      if (!session) {
        showAppAlert({ type: "error", title: "Gagal", message: "Sesi tidak ditemukan." });
        return;
      }

      const bookingId = sessionModalItem.bookingId;

      const { data: b, error } = await supabase
        .from("bookings")
        .select("sessions, customer_id, trainer_id, service_category_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (error || !b) {
        showAppAlert({ type: "error", title: "Gagal", message: "Gagal memuat data booking." });
        return;
      }

      const oldSessions: { date: string; time: string; status?: string }[] = (b.sessions ?? []) as any[];
      const current = oldSessions.find(
        (s) => s.date === session.date && s.time.slice(0, 5) === session.time.slice(0, 5),
      );
      const currentStatus = current?.status ?? "upcoming";

      if (currentStatus === "pending_confirmation") {
        // Menolak pesanan yang belum dikonfirmasi: boleh langsung (tidak butuh persetujuan customer).
        const updatedSessions = oldSessions.map((s) =>
          s.date === session.date && s.time.slice(0, 5) === session.time.slice(0, 5)
            ? { ...s, status: "cancelled" as const }
            : s,
        );
        const { error: upErr } = await supabase.from("bookings").update({ sessions: updatedSessions }).eq("id", bookingId);
        if (upErr) {
          showAppAlert({ type: "error", title: "Gagal", message: "Tidak bisa menolak sesi." });
          return;
        }

        await sendNotification({
          userId: b.customer_id,
          type: "canceled",
          title: "Sesi Ditolak Coach",
          message: "Coach tidak dapat menerima salah satu sesi latihan.",
          bookingId: bookingId,
          data: {
            service_category_id: b.service_category_id,
            session_date: session.date,
            session_time: session.time.slice(0, 5),
          },
        });
      } else {
        // Sesi yang sudah dikonfirmasi: trainer TIDAK boleh membatalkan langsung. Ajukan pembatalan —
        // sesi masuk cancel_pending dan menunggu persetujuan customer (RPC juga menegakkan lead-time 1 jam,
        // mengirim notifikasi & push ke customer).
        const startsInMs = toDateTime(session.date, session.time).getTime() - Date.now();
        if (startsInMs <= 60 * 60 * 1000) {
          showAppAlert({
            type: "error",
            title: "Gagal",
            message: "Pembatalan hanya dapat diajukan lebih dari 1 jam sebelum pelatihan.",
          });
          return;
        }
        const { error: reqErr } = await supabase.rpc("request_cancel_booking_session", {
          p_booking_id: bookingId,
          p_date: session.date,
          p_time: session.time.slice(0, 5),
        });
        if (reqErr) {
          showAppAlert({ type: "error", title: "Gagal", message: reqErr.message || "Tidak bisa mengajukan pembatalan." });
          return;
        }
        showAppAlert({
          type: "success",
          title: "Permintaan terkirim",
          message: "Pembatalan menunggu persetujuan customer.",
        });
        closeSessionModal();
        reload();
        reloadPayments();
        return;
      }

      showAppAlert({ type: "success", title: "Berhasil", message: "Sesi berhasil dibatalkan." });
      closeSessionModal();

      reload();
      reloadPayments();
    } finally {
      setCancellingSession(false);
    }
  }, [sessionModalItem, selectedSessionTime, reload, reloadPayments]);

  type PakasirPaymentResponse = { redirect_url?: string; order_id?: string; payment_id?: string };
  const startPayAgain = useCallback(
    async (bookingId: string) => {
      if (paying) return;

      try {
        setPaying(true);

        const latest = latestPaymentMap[bookingId];
        if (!latest || !isPendingPaymentStatus(latest.status)) {
          showAppAlert({ type: "info", title: "Info", message: "Pembayaran tidak dalam status pending." });
          return;
        }

        const diffMs = new Date().getTime() - new Date(latest.created_at).getTime();
        if (diffMs >= 60 * 60 * 1000) {
          showAppAlert({ type: "info", title: "Info", message: "Waktu pembayaran telah habis (lebih dari 1 jam)." });
          return;
        }

        const total = Number(latest.total_amount ?? 0);
        if (!Number.isFinite(total) || total <= 0) {
          showAppAlert({ type: "error", title: "Error", message: "Total pembayaran tidak valid." });
          return;
        }

        const { data: auth } = await supabase.auth.getUser();
        const user = auth?.user;
        if (!user) {
          showAppAlert({ type: "error", title: "Error", message: "Silakan login ulang." });
          return;
        }

        const { data: b, error: bErr } = await supabase
          .from("bookings")
          .select("address")
          .eq("id", bookingId)
          .maybeSingle();

        if (bErr || !b) {
          showAppAlert({ type: "error", title: "Error", message: "Gagal memuat data booking." });
          return;
        }

        const addr = (b as any).address || {};
        const customerName = String(addr?.name ?? "Customer");
        const customerPhone = String(addr?.phone ?? "+62");

        // ✅ timeout supaya tidak stuck "Memprosess..."
        const fnCall = supabase.functions.invoke<PakasirPaymentResponse>("create-pakasir-payment", {
          body: {
            booking_id: bookingId,
            amount: total,
            subtotal: Number(latest.subtotal_amount ?? 0),
            tax: Number(latest.tax_amount ?? 0),
            service_fee: Number(latest.service_fee ?? 0),
            total: total,
            customer: {
              id: user.id,
              name: customerName,
              phone: customerPhone,
              email: user.email ?? undefined,
            },
          },
        });

        const { data: fnRes, error: fnErr } = await withTimeout<FnResult<PakasirPaymentResponse>>(
          fnCall as unknown as Promise<FnResult<PakasirPaymentResponse>>,
          20000,
          "Pembayaran timeout",
        );

        if (fnErr || !fnRes?.redirect_url) {
          console.log("pay_again_error", fnErr, fnRes);
          showAppAlert({ type: "error", title: "Error", message: "Gagal memulai pembayaran ulang. Silakan coba lagi." });
          return;
        }

        setPaymentBookingId(bookingId);
        setPaymentUrl(String(fnRes.redirect_url));
        requestAnimationFrame(() => {
          setPaymentVisible(true);
        });
      } catch (e: any) {
        showAppAlert({ type: "error", title: "Error", message: e?.message || "Terjadi kesalahan saat memulai pembayaran ulang." });
      } finally {
        setPaying(false);
      }
    },
    [latestPaymentMap, paying],
  );

  const showPayNow = sessionModalItem?.status_group === "pending_payment";
  const canManageUpcoming = !showPayNow;

  const onGoFeedback = () => {
    if (!sessionModalItem) return;
    const time = selectedSessionTime ?? sessionModalItem.times[0] ?? "";
    closeSessionModal();

    router.push({
      pathname: "/customer/feedback",
      params: {
        bookingId: sessionModalItem.bookingId,
        trainerId: (sessionModalItem.booking as any)?.coach_id,
        category: sessionModalItem.category_names?.length
          ? sessionModalItem.category_names.join(" • ")
          : "Personal Coaching",
        coachName: sessionModalItem.coach_name,
        date: sessionModalItem.date,
        time,
      },
    });
  };

  const onRescheduleOne = () => {
    if (!sessionModalItem) return;
    closeSessionModal();

    router.push({
      pathname: "/trainer/reschedule-calendar",
      params: {
        mode: "reschedule",
        bookingId: sessionModalItem.bookingId,
        trainerId: (sessionModalItem.booking as any)?.coach_id,
        serviceCategoryId: (sessionModalItem.booking as any)?.category_id,
        originalCount: "1",
        targetDate: sessionModalItem.date,
        targetTime: selectedSessionTime ?? sessionModalItem.times[0],
      },
    });
  };

  if (!verifLoading && verifStatus !== "approved") {
    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }}>
        <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, padding: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: 18 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/trainer")}
              style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
            >
              <ArrowLeftIcon size={wp("5.5%")} color="#D6B24E" />
            </TouchableOpacity>
            <Text className="text-[#E7CA66] font-extrabold text-xl ml-3">Training History</Text>
          </View>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: "#F59E0B18", borderWidth: 1, borderColor: "#F59E0B40", marginBottom: 16 }}>
              <LockClosedIcon size={32} color="#F59E0B" />
            </View>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, textAlign: "center" }}>Butuh Verifikasi</Text>
            <Text style={{ color: colors.subtext, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 19 }}>
              Selesaikan verifikasi akun trainer untuk mengakses riwayat latihan.
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/trainer/profile/verify")}
              style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 30, backgroundColor: "#E7CA66" }}
            >
              <Text style={{ color: "#111", fontWeight: "800", fontSize: 13 }}>Verifikasi Sekarang</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }}>
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, padding: 16 }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
          {/* Inline header (back + title + chat) */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4, marginBottom: 18 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/trainer")}
              style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
            >
              <ArrowLeftIcon size={wp("5.5%")} color="#D6B24E" />
            </TouchableOpacity>
            <Text className="text-[#E7CA66] font-extrabold text-xl">Training History</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/trainer/message/TrainerChatList")}
              style={{ width: wp("11%"), height: wp("11%"), borderRadius: wp("5.5%"), alignItems: "center", justifyContent: "center", backgroundColor: colors.iconSurface, borderWidth: 1, borderColor: colors.border }}
            >
              <ChatBubbleOvalLeftEllipsisIcon size={wp("5.5%")} color="#D6B24E" />
              {unreadCount > 0 && (
                <View style={{ position: "absolute", top: wp("2.5%"), right: wp("2.5%"), width: wp("2.5%"), height: wp("2.5%"), borderRadius: wp("1.25%"), backgroundColor: "#EF4444" }} />
              )}
            </TouchableOpacity>
          </View>

          {/* Filters */}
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

            <View className="mt-3">
              <TouchableOpacity
                onPress={() => {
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
                    {dateFrom && dateTo ? `${dateFrom}  →  ${dateTo}` : dateFrom ? `${dateFrom}  →  …` : "Filter by date range"}
                  </Text>
                </View>
                <Text className="text-[#E7CA66] text-xs">Tap to pick</Text>
              </TouchableOpacity>

              {(dateFrom || dateTo) && (
                <TouchableOpacity
                  onPress={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  className="self-start mt-2 px-3 py-1 rounded-full border border-[#E7CA66]/20 bg-[#141414]"
                >
                  <Text className="text-[#E7CA66] text-xs">Clear date filter</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 100 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
          >
            <Text className="text-[#FBBF24] text-lg font-semibold mb-2">Pending Payment</Text>
            <FlatList
              data={byGroup("pending_payment")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => (
                <HistoryCard
                  title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                  subtitle={item.coach_name}
                  dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                  statusGroup={item.status_group}
                  onPress={() => openBooking(item)}
                // ✅ tombol bayar ulang tidak ada di card
                />
              )}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#E7CA66] text-lg font-semibold mb-2 mt-4">Completed</Text>
            <FlatList
              data={byGroup("completed")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => {
                // CTA "Isi Evaluasi Akhir" cuma di sesi terakhir booking (Sesi M/M
                // atau booking sesi tunggal) & belum pernah submit evaluasi.
                const sessionMatch = item.sessionLabel?.match(/Sesi (\d+)\/(\d+)/);
                const isLastSession = !sessionMatch || sessionMatch[1] === sessionMatch[2];
                const needsEvaluation = isLastSession && !item.booking?.final_evaluation_submitted_at;
                const noteKey = `${item.bookingId}|${item.date}|${(item.times[0] || "").slice(0, 5)}`;
                const noteText = coachNotesMap[noteKey];
                const noteExpanded = !!expandedNotes[item.id];
                return (
                  <View>
                    <HistoryCard
                      title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                      subtitle={item.coach_name}
                      dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                      statusGroup={item.status_group}
                      onPress={() => openBooking(item)}
                    />
                    {!!noteText && (
                      <TouchableOpacity
                        onPress={() => setExpandedNotes((p) => ({ ...p, [item.id]: !p[item.id] }))}
                        className="mx-1 -mt-1 mb-3 bg-[#141210] border border-[#2E2A1E] rounded-xl px-3 py-2"
                      >
                        <View className="flex-row items-center justify-between">
                          <Text className="text-[#A89060] text-[11px]">Coach Notes</Text>
                          {noteExpanded ? <ChevronUpIcon size={13} color="#A89060" /> : <ChevronDownIcon size={13} color="#A89060" />}
                        </View>
                        <Text className="text-[#F3E8C9] text-xs mt-1" numberOfLines={noteExpanded ? undefined : 1}>
                          {noteText}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <View className="flex-row gap-2 ml-1 -mt-2 mb-3 flex-wrap">
                      {isLastSession && (
                        <TouchableOpacity
                          onPress={() => router.push(`/trainer/booking-evaluation/${item.bookingId}`)}
                          className="self-start px-3 py-1.5 rounded-full border border-[#E7CA66]/40 bg-[#1A1500]"
                        >
                          <Text className="text-[#E7CA66] text-xs font-semibold">
                            {needsEvaluation ? "Isi Evaluasi Akhir" : "Lihat Evaluasi Akhir"}
                          </Text>
                        </TouchableOpacity>
                      )}
                      {isLastSession && item.booking?.customer_id && (
                        <TouchableOpacity
                          onPress={() => router.push(`/trainer/customer-health/${item.booking.customer_id}`)}
                          className="self-start px-3 py-1.5 rounded-full border border-white/15 bg-white/5"
                        >
                          <Text className="text-gray-300 text-xs font-semibold">Health Assessment</Text>
                        </TouchableOpacity>
                      )}
                      {isLastSession && (
                        <TouchableOpacity
                          onPress={() => {
                            setAttachmentsBookingId(item.bookingId);
                            setAttachmentsTrainerId(item.booking?.trainer_id ?? null);
                          }}
                          className="self-start px-3 py-1.5 rounded-full border border-white/15 bg-white/5"
                        >
                          <Text className="text-gray-300 text-xs font-semibold">Lihat Foto Sesi</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              }}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            {/* Ongoing split: Sedang Berlangsung (in_progress) */}
            {byGroup("ongoing").filter((r) => r.status_raw === "in_progress").length > 0 && (
              <>
                <Text className="text-[#C79B44] text-lg font-semibold mb-2 mt-4">Sedang Berlangsung</Text>
                <FlatList
                  data={byGroup("ongoing").filter((r) => r.status_raw === "in_progress")}
                  keyExtractor={(it) => it.id}
                  renderItem={({ item }) => (
                    <HistoryCard
                      title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                      subtitle={item.coach_name}
                      dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                      statusGroup={item.status_group}
                      onPress={() => openBooking(item)}
                    />
                  )}
                  scrollEnabled={false}
                  nestedScrollEnabled
                />
              </>
            )}
            {/* Ongoing split: Menunggu Konfirmasi Customer (waiting_customer_confirm) */}
            {byGroup("ongoing").filter((r) => r.status_raw === "waiting_customer_confirm").length > 0 && (
              <>
                <Text className="text-[#C79B44] text-lg font-semibold mb-2 mt-4">Menunggu Konfirmasi Customer</Text>
                <FlatList
                  data={byGroup("ongoing").filter((r) => r.status_raw === "waiting_customer_confirm")}
                  keyExtractor={(it) => it.id}
                  renderItem={({ item }) => (
                    <HistoryCard
                      title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                      subtitle={item.coach_name}
                      dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                      statusGroup={item.status_group}
                      onPress={() => openBooking(item)}
                    />
                  )}
                  scrollEnabled={false}
                  nestedScrollEnabled
                />
              </>
            )}
            {/* Ongoing split: Berlangsung Hari Ini (ongoing = today's confirmed session) */}
            {byGroup("ongoing").filter((r) => r.status_raw === "ongoing").length > 0 && (
              <>
                <Text className="text-[#C79B44] text-lg font-semibold mb-2 mt-4">Berlangsung Hari Ini</Text>
                <FlatList
                  data={byGroup("ongoing").filter((r) => r.status_raw === "ongoing")}
                  keyExtractor={(it) => it.id}
                  renderItem={({ item }) => (
                    <HistoryCard
                      title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                      subtitle={item.coach_name}
                      dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                      statusGroup={item.status_group}
                      onPress={() => openBooking(item)}
                    />
                  )}
                  scrollEnabled={false}
                  nestedScrollEnabled
                />
              </>
            )}

            {byGroup("pending_confirmation").length > 0 && (
              <>
                <Text className="text-[#F59E0B] text-lg font-semibold mb-2 mt-4">Perlu Konfirmasi</Text>
                <FlatList
                  data={byGroup("pending_confirmation")}
                  keyExtractor={(it) => it.id}
                  renderItem={({ item }) => (
                    <HistoryCard
                      title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                      subtitle={item.coach_name}
                      dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                      statusGroup={item.status_group}
                      onPress={() => openBooking(item)}
                    />
                  )}
                  scrollEnabled={false}
                  nestedScrollEnabled
                />
              </>
            )}

            <Text className="text-[#B8860B] text-lg font-semibold mb-2 mt-4">Upcoming</Text>
            <FlatList
              data={byGroup("upcoming")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => (
                <HistoryCard
                  title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                  subtitle={item.coach_name}
                  dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                  statusGroup={item.status_group}
                  onPress={() => openBooking(item)}
                />
              )}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            <Text className="text-[#f87171] text-lg font-semibold mb-2 mt-4">Cancelled</Text>
            <FlatList
              data={byGroup("cancelled")}
              keyExtractor={(it) => it.id}
              renderItem={({ item }) => (
                <HistoryCard
                  title={item.category_names?.length ? item.category_names.join(" • ") : "Personal Coaching"}
                  subtitle={item.coach_name}
                  dateLabel={`${item.date} • ${item.times[0]}${item.sessionLabel ? ` • ${item.sessionLabel}` : ""}`}
                  statusGroup={item.status_group}
                  onPress={() => router.push(`/trainer/booking-cancelled/${item.bookingId}`)}
                />
              )}
              scrollEnabled={false}
              nestedScrollEnabled
            />

            {loading && <Text className="text-center text-neutral-400 mt-2 text-xs">Loading bookings…</Text>}
            {!loading && (bookings?.length ?? 0) === 0 && (
              <Text className="text-center text-neutral-500 mt-2 text-xs">Belum ada riwayat booking.</Text>
            )}
          </ScrollView>

          {/* Date range picker */}
          <Modal visible={showRangePicker} transparent animationType="slide" onRequestClose={() => setShowRangePicker(false)}>
            <View className="flex-1 bg-black/70 justify-center items-center px-4">
              <View className="bg-[#111111] rounded-2xl w-full max-w-md p-4 border border-[#E7CA66]/30">
                <View className="flex-row justify-between items-center mb-3">
                  <Text className="text-[#E7CA66] font-semibold">Pilih Rentang Tanggal</Text>
                  <TouchableOpacity onPress={() => setShowRangePicker(false)}>
                    <XMarkIcon color="#E7CA66" size={22} />
                  </TouchableOpacity>
                </View>

                <Calendar
                  markingType="period"
                  markedDates={buildRangeMarks(rangeStart, rangeEnd)}
                  onDayPress={onPickRangeDay}
                  theme={{
                    backgroundColor: "#111111",
                    calendarBackground: "#111111",
                    dayTextColor: "#E7CA66",
                    monthTextColor: "#E7CA66",
                    arrowColor: "#E7CA66",
                    textDisabledColor: "#555555",
                    todayTextColor: "#facc15",
                  }}
                />

                <View className="flex-row mt-3 space-x-2">
                  <TouchableOpacity
                    onPress={() => {
                      setRangeStart("");
                      setRangeEnd("");
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#181818] border border-[#E7CA66]/30"
                  >
                    <Text className="text-center text-[#E7CA66] text-sm">Reset</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      if (!rangeStart) {
                        setShowRangePicker(false);
                        return;
                      }
                      const finalFrom = rangeStart;
                      const finalTo = rangeEnd || rangeStart;
                      setDateFrom(finalFrom);
                      setDateTo(finalTo);
                      setShowRangePicker(false);
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#E7CA66]"
                  >
                    <Text className="text-center text-black text-sm font-semibold">Terapkan</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          {attachmentsBookingId && attachmentsTrainerId && (
            <SessionAttachmentsModal
              visible={!!attachmentsBookingId}
              bookingId={attachmentsBookingId}
              trainerId={attachmentsTrainerId}
              mode="completed"
              onClose={() => { setAttachmentsBookingId(null); setAttachmentsTrainerId(null); }}
            />
          )}

          {/* ✅ SessionDetailModal tetap ada */}
          <SessionDetailModal
            visible={sessionModalVisible}
            item={sessionModalItem}
            selectedTime={selectedSessionTime}
            onSelectTime={setSelectedSessionTime}
            onClose={closeSessionModal}
            currentSessionStatus={currentSessionStatus}
            reportsLoading={reportsLoading}
            currentSessionReport={currentSessionReport}
            notes={sessionModalItem?.notes ?? null}
            onGoFeedback={onGoFeedback}
            reschedDraft={reschedDraft}
            confirmingReschedule={confirmingReschedule}
            onCancelDraft={clearDraft}
            onConfirmReschedule={handleConfirmReschedule}
            cancellingSession={cancellingSession}
            onCancelSession={handleCancelCurrentSession}
            onRescheduleOne={onRescheduleOne}
            canManageUpcoming={canManageUpcoming}
            showPayNow={!!showPayNow}
            paying={paying}
            onPayNow={() => {
              if (!sessionModalItem) return;
              startPayAgain(sessionModalItem.bookingId);
            }}
          />

          {/* Payment Webview */}
          {paymentBookingId && (
            <PaymentWebviewModal
              visible={paymentVisible}
              redirectUrl={paymentUrl}
              bookingId={paymentBookingId}
              title="Pembayaran Online"
              onFinish={(bookingId) => {
                setPaymentVisible(false);
                setPaymentUrl(null);
                setPaymentBookingId(null);
                closeSessionModal();
                reload();
                reloadPayments();
                router.push({ pathname: "/customer/booking/result", params: { bookingId } });
              }}
              onClose={() => {
                setPaymentVisible(false);
                setPaymentUrl(null);
                setPaymentBookingId(null);
                reloadPayments();
              }}
            />
          )}
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default TrainerHistory;
