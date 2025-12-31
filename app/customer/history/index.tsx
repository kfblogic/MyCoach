import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, Platform, KeyboardAvoidingView, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import HeaderActions from "@ui/BackChatHeader";
import { SafeAreaView } from "react-native-safe-area-context";
import { RESCHEDULE_SESSIONS_KEY } from "@lib/bookingStorageKeys";
import { useBookingsRealtime } from "@hooks/useBookingsRealtime";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";

import { useTrainingSessionReportsRealtime, type TrainingSessionReport } from "@hooks/useTrainingSessionReportsRealtime";
import { PaymentWebviewModal } from "@components/modal/PaymentWebviewModal";
import { createOnlinePayment } from "@lib/payment/createOnlinePayment";
import { usePaymentSettings, computeTax } from "@hooks/usePaymentSettings";

import HistoryFilters from "@components/customer/history/HistoryFilters";
import DateRangePickerModal from "@components/customer/history/DateRangePickerModal";
import SessionCard, { type SessionItem } from "@components/customer/history/SessionCard";
import SessionDetailModal from "@components/customer/history/SessionDetailModal";
import { type StatusGroup, parseDate, toDateTime, statusGroupFromBookingSessions, toISOLocal } from "@components/customer/history/historyTypes";

type RescheduleDraft = {
  bookingId: string;
  trainerId: string | null;
  serviceCategoryId: string | null;
  sessions: { date: string; time: string }[];
};

const pricePerSessionFallback = 175000;

const CustomerHistory: React.FC = () => {
  const router = useRouter();
  const { bookings, loading, reload } = useBookingsRealtime();
  const { unreadCount } = useNotifications();
  const { taxRate, serviceFee } = usePaymentSettings();

  const [reschedDraft, setReschedDraft] = useState<RescheduleDraft | null>(null);
  const [confirmingReschedule, setConfirmingReschedule] = useState(false);
  const [cancellingSession, setCancellingSession] = useState(false);

  const [showRangePicker, setShowRangePicker] = useState(false);
  const [rangeStart, setRangeStart] = useState<string>("");
  const [rangeEnd, setRangeEnd] = useState<string>("");

  const { groups } = useCategoriesRealtime();
  const categoriesForFilter = useMemo(() => {
    const names = groups.flatMap((g) => g.categories.map((c) => c.name));
    return ["All", ...Array.from(new Set(names)).sort((a, b) => a.localeCompare(b))];
  }, [groups]);

  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  const sessionItems: SessionItem[] = useMemo(() => {
    const items: SessionItem[] = [];

    for (const b of bookings as any[]) {
      const sessions = (b.sessions ?? []) as { date: string; time: string; status?: string }[];
      if (!sessions.length) continue;

      const byDate: Record<string, typeof sessions> = {};
      for (const s of sessions) {
        if (!s.date) continue;
        if (!byDate[s.date]) byDate[s.date] = [];
        byDate[s.date].push(s);
      }

      Object.entries(byDate).forEach(([date, list]) => {
        const sorted = [...list].sort(
          (a, c) => toDateTime(a.date, a.time).getTime() - toDateTime(c.date, c.time).getTime()
        );
        const times = sorted.map((s) => s.time.slice(0, 5));
        const status_group = statusGroupFromBookingSessions(b.status, list);
        const status_raw = status_group;

        items.push({
          id: `${b.id}-${date}`,
          booking: b,
          bookingId: b.id,
          coach_name: b.coach_name,
          category_names: b.category_names,
          date,
          times,
          sessions: sorted,
          status_group,
          status_raw,
          notes: b.notes,
          booking_status: b.status ?? null,
        });
      });
    }

    return items.sort((a, b) => {
      const da = toDateTime(a.date, a.times[0] ?? "00:00").getTime();
      const db = toDateTime(b.date, b.times[0] ?? "00:00").getTime();
      return db - da;
    });
  }, [bookings]);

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
        (r) =>
          r.booking_id === sessionModalItem.bookingId &&
          r.session_date === date &&
          r.session_time.slice(0, 5) === selectedSessionTime
      ) || null
    );
  }, [reports, sessionModalItem, selectedSessionTime]);

  const openBooking = (item: SessionItem) => {
    setSessionModalItem(item);
    const firstTime = item.times[0] ?? null;
    setSelectedSessionTime(firstTime);
    setSessionModalVisible(true);
  };

  const closeSessionModal = () => {
    setSessionModalVisible(false);
    setSessionModalItem(null);
    setSelectedSessionTime(null);
  };

  const loadReschedDraft = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(RESCHEDULE_SESSIONS_KEY);
      if (!raw) {
        setReschedDraft(null);
        return;
      }

      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.bookingId && Array.isArray(parsed.sessions)) {
        setReschedDraft({
          bookingId: String(parsed.bookingId),
          trainerId: parsed.trainerId ?? null,
          serviceCategoryId: parsed.serviceCategoryId ?? null,
          sessions: parsed.sessions,
        });
      } else {
        setReschedDraft(null);
      }
    } catch {
      setReschedDraft(null);
    }
  }, []);

  useEffect(() => {
    loadReschedDraft();
  }, [loadReschedDraft]);

  useFocusEffect(
    useCallback(() => {
      loadReschedDraft();
    }, [loadReschedDraft])
  );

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

  const handleConfirmReschedule = async () => {
    if (!reschedDraft) return;
    setConfirmingReschedule(true);

    try {
      const { bookingId, sessions: newSessions } = reschedDraft;

      const { data: b, error } = await supabase
        .from("bookings")
        .select("sessions, customer_id, trainer_id, service_category_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (error || !b) {
        Alert.alert("Gagal", "Tidak bisa memuat data booking.");
        return;
      }

      const oldSessions: { date: string; time: string; status?: string }[] = (b.sessions ?? []) as any[];

      if (!oldSessions.length) {
        Alert.alert("Gagal", "Booking ini belum memiliki sesi.");
        return;
      }

      let merged: { date: string; time: string; status?: string }[] = [];

      if (newSessions.length === 1 && sessionModalItem && sessionModalItem.bookingId === bookingId && selectedSessionTime) {
        const targetDate = sessionModalItem.date;
        const targetTime = selectedSessionTime;
        const replacement = newSessions[0];

        merged = oldSessions.map((s) => {
          const sTime = s.time.slice(0, 5);
          if (s.date === targetDate && sTime === targetTime) {
            return { ...s, date: replacement.date, time: replacement.time, status: "upcoming" as const };
          }
          return s;
        });
      } else {
        const preserved = oldSessions.filter((s) => {
          const st = s.status ?? "";
          return st === "completed" || st === "cancelled" || st === "ongoing";
        });

        const upcomingNew = newSessions.map((s) => ({ date: s.date, time: s.time, status: "upcoming" as const }));
        merged = [...preserved, ...upcomingNew];
      }

      const { error: upErr } = await supabase.from("bookings").update({ sessions: merged }).eq("id", bookingId);

      if (upErr) {
        Alert.alert("Gagal", "Tidak bisa menyimpan perubahan jadwal.");
        return;
      }

      await supabase.from("notifications").insert({
        user_id: b.trainer_id,
        role: "trainer",
        type: "rescheduled",
        title: "Jadwal Diubah Customer",
        message: "Customer mengubah jadwal sesi latihan.",
        booking_id: bookingId,
        data: { customer_id: b.customer_id, service_category_id: b.service_category_id, sessions: newSessions },
      });

      await AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY);
      setReschedDraft(null);
      closeSessionModal();
      Alert.alert("Berhasil", "Reschedule berhasil dikonfirmasi.");
      reload();
    } finally {
      setConfirmingReschedule(false);
    }
  };

  const handleCancelCurrentSession = async () => {
    if (!sessionModalItem || !selectedSessionTime) return;
    setCancellingSession(true);

    try {
      const session = sessionModalItem.sessions.find((s) => s.time.slice(0, 5) === selectedSessionTime);
      if (!session) {
        Alert.alert("Gagal", "Sesi tidak ditemukan.");
        return;
      }

      const bookingId = sessionModalItem.bookingId;

      const { data: b, error } = await supabase
        .from("bookings")
        .select("sessions, customer_id, trainer_id, service_category_id")
        .eq("id", bookingId)
        .maybeSingle();

      if (error || !b) {
        Alert.alert("Gagal", "Gagal memuat data booking.");
        return;
      }

      const oldSessions: { date: string; time: string; status?: string }[] = (b.sessions ?? []) as any[];

      const updatedSessions = oldSessions.map((s) => {
        if (s.date === session.date && s.time.slice(0, 5) === session.time.slice(0, 5)) {
          return { ...s, status: "cancelled" as const };
        }
        return s;
      });

      const { error: upErr } = await supabase.from("bookings").update({ sessions: updatedSessions }).eq("id", bookingId);

      if (upErr) {
        Alert.alert("Gagal", "Tidak bisa membatalkan sesi.");
        return;
      }

      try {
        const note = `Refund 1 sesi booking ${bookingId} (tanggal ${session.date} jam ${session.time.slice(0, 5)})`;
        await supabase.rpc("customer_refund_for_booking", { p_booking_id: bookingId, p_note: note });
      } catch {}

      await supabase.from("notifications").insert({
        user_id: b.trainer_id,
        role: "trainer",
        type: "canceled",
        title: "Booking Dibatalkan",
        message: "Customer membatalkan salah satu sesi latihan.",
        booking_id: bookingId,
        data: {
          customer_id: b.customer_id,
          service_category_id: b.service_category_id,
          session_date: session.date,
          session_time: session.time.slice(0, 5),
        },
      });

      Alert.alert("Berhasil", "Sesi berhasil dibatalkan.");
      setSessionModalVisible(false);
      reload();
    } finally {
      setCancellingSession(false);
    }
  };

  const [paying, setPaying] = useState(false);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [paymentBookingId, setPaymentBookingId] = useState<string | null>(null);

  const computeParticipants = (b: any) => {
    const members = b.members;
    if (members && typeof members.total_participants === "number") return members.total_participants;
    if (members && Array.isArray(members.member_ids)) return 1 + members.member_ids.length;
    return 1;
  };

  const getPricePerSessionForBooking = async (trainerId: string, serviceCategoryId?: string | null) => {
    try {
      const { data: specs } = await supabase
        .from("trainer_specializations")
        .select(
          `
            id,
            status,
            price,
            service_categories (
              id,
              name
            )
          `
        )
        .eq("trainer_id", trainerId);

      const approved =
        (specs || []).filter((s: any) => s.status === "approved" && s.service_categories) ?? [];

      const prices = approved
        .map((s: any) => s.price)
        .filter((p: any) => typeof p === "number");

      let base = prices.length ? Math.min(...prices) : pricePerSessionFallback;

      if (serviceCategoryId) {
        const match = approved.find((s: any) => s.service_categories?.id === serviceCategoryId);
        if (match?.price && typeof match.price === "number") base = match.price;
      }

      return base;
    } catch {
      return pricePerSessionFallback;
    }
  };

  const startPayAgain = async (bookingId: string) => {
    try {
      setPaying(true);

      try {
        const { redirectUrl } = await createOnlinePayment({ bookingId });
        setPaymentBookingId(bookingId);
        setPaymentUrl(redirectUrl);
        setPaymentVisible(true);
        return;
      } catch {}

      const { data: b, error } = await supabase
        .from("bookings")
        .select("id, trainer_id, customer_id, service_category_id, sessions, address, members")
        .eq("id", bookingId)
        .maybeSingle();

      if (error || !b) {
        Alert.alert("Gagal", "Tidak bisa memuat data booking untuk pembayaran ulang.");
        return;
      }

      const { data: auth } = await supabase.auth.getUser();
      const user = auth?.user;

      const participants = computeParticipants(b);
      const sessionsCount = Array.isArray(b.sessions) ? b.sessions.length : 0;

      const pricePerSession = await getPricePerSessionForBooking(b.trainer_id, b.service_category_id);

      const subtotal = sessionsCount * pricePerSession * participants;
      const tax = computeTax(subtotal, taxRate);
      const total = subtotal + tax + serviceFee;

      const addr = b.address || {};
      const customerName = String(addr.name || "Customer");
      const customerPhone = String(addr.phone || "-");

      const { redirectUrl } = await createOnlinePayment({
        bookingId,
        amount: total,
        subtotal,
        tax,
        serviceFee,
        total,
        customer: {
          id: b.customer_id,
          name: customerName,
          phone: customerPhone,
          email: user?.email ?? undefined,
        },
      });

      setPaymentBookingId(bookingId);
      setPaymentUrl(redirectUrl);
      setPaymentVisible(true);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Gagal memulai pembayaran ulang.");
    } finally {
      setPaying(false);
    }
  };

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
        trainerId: sessionModalItem.booking.coach_id,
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
      pathname: "/customer/booking/calendarsessions",
      params: {
        mode: "reschedule",
        bookingId: sessionModalItem.bookingId,
        trainerId: sessionModalItem.booking.coach_id,
        serviceCategoryId: sessionModalItem.booking.category_id,
        originalCount: "1",
      },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <HeaderActions
        backTo="/customer"
        showChatDot={unreadCount > 0}
        onPressChat={() => router.push("/customer/message/CustomerChatList")}
      />

      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1, padding: 16 }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
          <Text className="text-[#E7CA66] font-extrabold text-2xl mt-2 mb-8 text-center">Training History</Text>

          <HistoryFilters
            search={search}
            onSearchChange={setSearch}
            categories={categoriesForFilter}
            categoryFilter={categoryFilter}
            onCategoryChange={setCategoryFilter}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onOpenRangePicker={() => {
              setRangeStart(dateFrom || "");
              setRangeEnd(dateTo || "");
              setShowRangePicker(true);
            }}
            onClearDate={() => {
              setDateFrom("");
              setDateTo("");
            }}
          />

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
            <Text className="text-[#E7CA66] text-lg font-semibold mb-2">Pending Payment</Text>
            {byGroup("pending_payment").map((it) => (
              <SessionCard key={it.id} item={it} onPress={openBooking} />
            ))}

            <Text className="text-[#E7CA66] text-lg font-semibold mb-2 mt-4">Completed</Text>
            {byGroup("completed").map((it) => (
              <SessionCard key={it.id} item={it} onPress={openBooking} />
            ))}

            <Text className="text-[#C79B44] text-lg font-semibold mb-2 mt-4">Ongoing</Text>
            {byGroup("ongoing").map((it) => (
              <SessionCard key={it.id} item={it} onPress={openBooking} />
            ))}

            <Text className="text-[#B8860B] text-lg font-semibold mb-2 mt-4">Upcoming</Text>
            {byGroup("upcoming").map((it) => (
              <SessionCard key={it.id} item={it} onPress={openBooking} />
            ))}

            <Text className="text-[#f87171] text-lg font-semibold mb-2 mt-4">Cancelled</Text>
            {byGroup("cancelled").map((it) => (
              <SessionCard key={it.id} item={it} onPress={openBooking} />
            ))}

            {loading && <Text className="text-center text-neutral-400 mt-2 text-xs">Loading bookings…</Text>}
            {!loading && bookings.length === 0 && (
              <Text className="text-center text-neutral-500 mt-2 text-xs">Belum ada riwayat booking.</Text>
            )}
          </ScrollView>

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
            onCancelDraft={async () => {
              await AsyncStorage.removeItem(RESCHEDULE_SESSIONS_KEY);
              setReschedDraft(null);
            }}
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

          <DateRangePickerModal
            visible={showRangePicker}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            onClose={() => setShowRangePicker(false)}
            onReset={() => {
              setRangeStart("");
              setRangeEnd("");
            }}
            onApply={() => {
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
            onPickDay={onPickRangeDay}
          />

          {paymentBookingId && (
            <PaymentWebviewModal
              visible={paymentVisible}
              redirectUrl={paymentUrl}
              bookingId={paymentBookingId}
              title="Pembayaran Online"
              onFinish={async () => {
                setPaymentVisible(false);
                setPaymentUrl(null);
                setPaymentBookingId(null);
                closeSessionModal();
                reload();
              }}
              onClose={() => {
                setPaymentVisible(false);
                setPaymentUrl(null);
                setPaymentBookingId(null);
                reload();
              }}
            />
          )}
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default CustomerHistory;
