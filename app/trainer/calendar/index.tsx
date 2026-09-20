// app/trainer/calendar/index.tsx
import React, { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Image, Modal, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Calendar } from "react-native-calendars";
import { router } from "expo-router";
import {
  CalendarIcon as CalendarDaysIcon,
  BookingsCompleteIcon as ClipboardDocumentCheckIcon,
  MoreIcon as EllipsisVerticalIcon,
  ClockIcon,
  PauseIconFigma as PauseCircleIcon,
  SunIcon,
  SettingsIcon as AdjustmentsHorizontalIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@lib/icons";
import { useTheme } from "@hooks/useTheme";
import { useTrainerBookingsRealtime, type TrainerHistoryBooking } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import { useAuthUserId } from "@hooks/useAuthUserId";
import ScheduleBlockModal from "@components/trainer/ScheduleBlockModal";
import { TAB_BAR_SPACER_HEIGHT } from "@components/trainer/TrainerTabBar";
import type { ScheduleBlockKind } from "@lib/trainer/scheduleBlockActions";
import { goToBookingDetail } from "@lib/trainer/bookingNavigation";
import { useTranslation } from "@lib/i18n/useTranslation";
import { C } from "@components/auth/AuthTokens";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function memberLabelKey(b: TrainerHistoryBooking): "group" | "couple" | "single" {
  const ids = b.members?.member_ids ?? [];
  if (ids.length > 2) return "group";
  if (ids.length === 2) return "couple";
  return "single";
}

const MORE_ITEMS: { key: ScheduleBlockKind | "availability"; labelKey: "setAvailability" | "blockTime" | "pauseBookings" | "vacationMode"; Icon: typeof ClockIcon }[] = [
  { key: "availability", labelKey: "setAvailability", Icon: AdjustmentsHorizontalIcon },
  { key: "block_time", labelKey: "blockTime", Icon: ClockIcon },
  { key: "pause_bookings", labelKey: "pauseBookings", Icon: PauseCircleIcon },
  { key: "vacation", labelKey: "vacationMode", Icon: SunIcon },
];

export default function TrainerCalendarScreen() {
  const { colors } = useTheme();
  const { userId } = useAuthUserId();
  const { bookings, loading, reload } = useTrainerBookingsRealtime();
  const { reschedDraft } = useRescheduleDraft();
  const { t } = useTranslation();

  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ScheduleBlockKind | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const [year, month] = selectedDate.split("-").map(Number);

  const sessionsInMonth = useMemo(() => {
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    let count = 0;
    let pending = 0;
    const byDate: Record<string, { booking: TrainerHistoryBooking; date: string; time: string; status?: string }[]> = {};
    bookings.forEach((b) => {
      b.sessions.forEach((s) => {
        if (!s.date.startsWith(prefix)) return;
        if ((s.status ?? "").toLowerCase() === "cancelled") return;
        count += 1;
        if ((s.status ?? "").toLowerCase() === "pending_confirmation") pending += 1;
        if (!byDate[s.date]) byDate[s.date] = [];
        byDate[s.date].push({ booking: b, date: s.date, time: s.time, status: s.status });
      });
    });
    return { count, pending, byDate };
  }, [bookings, year, month]);

  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};
    Object.entries(sessionsInMonth.byDate).forEach(([d, list]) => {
      const pending = list.filter((x) => (x.status ?? "").toLowerCase() === "pending_confirmation").length;
      marks[d] = { marked: true, count: list.length, pending };
    });
    marks[selectedDate] = {
      ...(marks[selectedDate] || {}),
      selected: true,
      customStyles: { container: { backgroundColor: "#E7CA66", borderRadius: 16 }, text: { color: "#1C1C1C", fontWeight: "700" } },
    };
    return marks;
  }, [sessionsInMonth, selectedDate]);

  const sessionsForSelectedDay = sessionsInMonth.byDate[selectedDate] ?? [];

  const dayLabel = new Date(selectedDate).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
  // Format bulan yang sama dengan dayLabel di bawahnya, bukan angka mentah.
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  const weekDates = useMemo(() => {
    const base = new Date(year, month - 1, Number(selectedDate.split("-")[2]));
    const sunday = new Date(base);
    sunday.setDate(base.getDate() - base.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const dateString = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return { dateString, day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear(), timestamp: d.getTime() };
    });
  }, [selectedDate, year, month]);

  const changeMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    setSelectedDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`);
  };

  const DayCell = ({ date, state, marking, onPress }: any) => {
    const isSelected = !!marking?.selected;
    const hasSession = !!marking?.marked;
    const count: number = marking?.count ?? 0;
    const pending: number = marking?.pending ?? 0;
    const isToday = state === "today";
    const isDisabled = state === "disabled";
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onPress(date)}
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: isSelected ? "#E7CA66" : "transparent",
          borderWidth: 1,
          borderColor: isSelected ? "#E7CA66" : isToday ? "#E7CA66" : "rgba(150,150,150,0.3)",
        }}
      >
        <Text style={{ color: isSelected ? "#1C1C1C" : isDisabled ? "#444" : colors.text, fontWeight: isSelected ? "700" : "400", fontSize: 13 }}>
          {date.day}
        </Text>
        {/* Badge jumlah sesi di tanggal itu: oranye bila ada yang menunggu konfirmasi, hijau bila semua sudah
            dikonfirmasi. Tetap tampil saat tanggal dipilih (kontras dijaga lewat border gelap). */}
        {hasSession && count > 0 && (
          <View
            accessibilityLabel={`${count} sesi${pending ? `, ${pending} menunggu konfirmasi` : ""}`}
            style={{
              position: "absolute",
              top: -6,
              right: -6,
              minWidth: 16,
              height: 16,
              paddingHorizontal: 3,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: pending > 0 ? "#E0974D" : "#2AC659",
              borderWidth: 1.5,
              borderColor: C.bg,
            }}
          >
            <Text style={{ color: "#0A0A0A", fontSize: 9, fontWeight: "800", lineHeight: 12 }}>{count > 9 ? "9+" : count}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const openMoreItem = (key: (typeof MORE_ITEMS)[number]["key"]) => {
    setMoreOpen(false);
    if (key === "availability") {
      router.push("/trainer/specializations");
      return;
    }
    setActiveModal(key);
  };

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, paddingTop: 50 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 12 }}>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: "800" }}>CALENDAR</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <TouchableOpacity onPress={() => setExpanded((e) => !e)}>
            {expanded ? (
              <CalendarDaysIcon size={22} color={colors.text} />
            ) : (
              <ClipboardDocumentCheckIcon size={22} color={colors.text} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMoreOpen(true)}>
            <EllipsisVerticalIcon size={22} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          {/* Dulu "8/2026", padahal baris tepat di bawahnya menulis
              "14 August 2026". Dua format bulan di satu layar, dan yang
              numerik itu satu-satunya di seluruh aplikasi. */}
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>{monthLabel}</Text>
          <Text style={{ color: "#E7CA66", fontSize: 13 }}>{sessionsInMonth.count} {t("calendar", "sessions")}</Text>
          {sessionsInMonth.pending > 0 && (
            <View style={{ backgroundColor: "#2F2821", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ color: "#E0974D", fontSize: 11, fontWeight: "700" }}>{sessionsInMonth.pending} perlu konfirmasi</Text>
            </View>
          )}
        </View>
        <View style={{ flexDirection: "row", gap: 16 }}>
          <TouchableOpacity onPress={() => changeMonth(-1)}>
            <ChevronLeftIcon size={18} color={colors.subtext} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => changeMonth(1)}>
            <ChevronRightIcon size={18} color={colors.subtext} />
          </TouchableOpacity>
        </View>
      </View>

      {expanded ? (
        <View style={{ marginHorizontal: 16, borderRadius: 16, overflow: "hidden" }}>
          <Calendar
            current={selectedDate}
            onDayPress={(d) => setSelectedDate(d.dateString)}
            onMonthChange={(m) => setSelectedDate(m.dateString)}
            markingType="custom"
            markedDates={markedDates}
            dayComponent={DayCell}
            hideArrows
            renderHeader={() => null}
            hideDayNames={false}
            theme={{
              calendarBackground: "transparent",
              monthTextColor: colors.text,
              dayTextColor: colors.text,
              arrowColor: "#E7CA66",
              textDisabledColor: "#444",
              textSectionTitleColor: colors.subtext,
              todayTextColor: "#E7CA66",
            }}
          />
        </View>
      ) : (
        <View style={{ marginHorizontal: 16 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4, marginBottom: 4 }}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <Text key={d} style={{ color: colors.subtext, fontSize: 12, width: 34, textAlign: "center" }}>{d}</Text>
            ))}
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 }}>
            {weekDates.map((d) => (
              <DayCell
                key={d.dateString}
                date={d}
                state={d.dateString === todayStr() ? "today" : ""}
                marking={markedDates[d.dateString]}
                onPress={(date: any) => setSelectedDate(date.dateString)}
              />
            ))}
          </View>
          <TouchableOpacity onPress={() => setExpanded(true)} style={{ alignItems: "center", paddingVertical: 12 }}>
            <View style={{ width: 60, height: 4, borderRadius: 2, backgroundColor: "rgba(150,150,150,0.4)" }} />
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACER_HEIGHT, paddingTop: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 12 }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>{t("calendar", "sessions")}</Text>
          <Text style={{ color: colors.subtext, fontSize: 13 }}>{dayLabel}</Text>
        </View>
        {sessionsForSelectedDay.length > 0 && (
          <Text style={{ color: colors.subtext, fontSize: 12, marginTop: -6, marginBottom: 10 }}>
            {sessionsForSelectedDay.length} sesi
            {(() => {
              const p = sessionsForSelectedDay.filter((x) => (x.status ?? "").toLowerCase() === "pending_confirmation").length;
              return p > 0 ? ` · ${p} menunggu konfirmasi · ${sessionsForSelectedDay.length - p} terkonfirmasi` : " · semua terkonfirmasi";
            })()}
          </Text>
        )}

        {sessionsForSelectedDay.length === 0 ? (
          <Text style={{ color: colors.subtext, fontStyle: "italic", fontSize: 13 }}>Tidak ada sesi di tanggal ini.</Text>
        ) : (
          sessionsForSelectedDay
            .sort((a, b) => a.time.localeCompare(b.time))
            .map((s, i) => {
              const isPendingConfirm = (s.status ?? "").toLowerCase() === "pending_confirmation";
              const isReschedulePending = reschedDraft?.bookingId === s.booking.id;
              return (
                <TouchableOpacity
                  key={`${s.booking.id}-${i}`}
                  onPress={() => goToBookingDetail(s.booking.id, s.booking.status_group)}
                  style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
                    <Image
                      source={{ uri: s.booking.customer_avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.booking.customer_name)}&background=2b2b2b&color=facc15` }}
                      style={{ width: 28, height: 28, borderRadius: 14 }}
                    />
                    <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>{s.booking.customer_name}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <View>
                      <Text style={{ color: "#E7CA66", fontWeight: "700" }}>{s.booking.category_name ?? "Training"}</Text>
                      <Text style={{ color: colors.subtext, fontSize: 12, marginTop: 2 }}>{s.time}</Text>
                    </View>
                    <Text style={{ color: colors.subtext, fontSize: 12 }}>{t("calendar", memberLabelKey(s.booking))}</Text>
                  </View>
                  {isPendingConfirm && (
                    <View style={{ alignSelf: "flex-start", marginTop: 8, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: "#302423" }}>
                      <Text style={{ color: "#E56D61", fontSize: 11, fontWeight: "600" }}>{t("calendar", "bookingConfirmation")}</Text>
                    </View>
                  )}
                  {isReschedulePending && (
                    <View style={{ alignSelf: "flex-start", marginTop: 8, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: "#302423" }}>
                      <Text style={{ color: "#E56D61", fontSize: 11, fontWeight: "600" }}>{t("calendar", "reschedulingConfirmation")}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
        )}
      </ScrollView>

      <Modal visible={moreOpen} transparent animationType="fade" onRequestClose={() => setMoreOpen(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} activeOpacity={1} onPress={() => setMoreOpen(false)}>
          <View style={{ position: "absolute", top: 90, right: 20, backgroundColor: "#141414", borderRadius: 16, paddingVertical: 8, minWidth: 200 }}>
            {MORE_ITEMS.map((item) => (
              <TouchableOpacity
                key={item.key}
                onPress={() => openMoreItem(item.key)}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 16 }}
              >
                <item.Icon size={18} color="#E7CA66" />
                <Text style={{ color: "#fff", fontSize: 13 }}>{t("calendar", item.labelKey)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {activeModal && (
        <ScheduleBlockModal
          visible={!!activeModal}
          kind={activeModal}
          trainerId={userId ?? ""}
          onClose={() => setActiveModal(null)}
          onSaved={() => {}}
        />
      )}
    </LinearGradient>
  );
}
