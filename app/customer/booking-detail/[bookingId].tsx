// app/customer/booking-detail/[bookingId].tsx
// Figma_Customer/Bookings/Active Bookings*.png + Completed Bookings*.png
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  BookmarkIcon, ChatIcon as ChatBubbleOvalLeftIcon, ChevronDownIcon,
  AttachmentIcon as PaperClipIcon, EditIcon as PencilIcon,
  CheckIcon as CheckCircleIcon, StarIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { showAppAlert } from "@ui/AppAlert";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { useTranslation } from "@lib/i18n/useTranslation";
import { CategoryIcon } from "@lib/icons/categoryIcon";
import { ProgressBar, sessionProgress } from "@ui/BookingProgress";
import { CategoryLoader } from "@ui/CategoryLoader";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { formatSessionDate } from "@lib/formatSessionDate";
import { useRescheduleDraft } from "@hooks/trainer/useRescheduleDraft";
import { MIN_RESCHEDULE_LEAD_HOURS, canRescheduleSession } from "@lib/customer/rescheduleRules";

type SessionRow = { date: string; time: string; status?: string; cancel_requested_by?: string };

type Detail = {
  id: string;
  trainer_id: string;
  coach_name: string;
  category_name: string;
  sessions: SessionRow[];
  address: { name?: string; address?: string; notes?: string } | null;
  booking_type: string | null;
  total_participants: number;
  total_amount: number | null;
  training_recommendation: string | null;
  nutrition_recommendation: string | null;
};

const TABS = ["Detail", "Session", "Attachments"] as const;
type TabKey = (typeof TABS)[number];

export default function CustomerBookingDetail() {
  const { t } = useTranslation();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const insets = useSafeAreaInsets();
  const headerTop = useHeaderContentTop();

  const [detail, setDetail] = useState<Detail | null>(null);
  const [plans, setPlans] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [openNote, setOpenNote] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("Detail");
  const [reschedTarget, setReschedTarget] = useState<{ date: string; time: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  /** Batalkan sesi. Aturannya ditegakkan server (RPC), bukan hanya di UI. */
  const cancelSession = useCallback(
    async (sess: { date: string; time: string }) => {
      const ok = await new Promise<boolean>((res) =>
        showAppAlert({
          type: "warning",
          title: t("cBookingDetail", "cancelTitle"),
          message: t("cBookingDetail", "cancelConfirm"),
          actions: [
            { label: t("common", "cancel"), style: "cancel", onPress: () => res(false) },
            { label: t("cBookingDetail", "cancelSession"), style: "destructive", onPress: () => res(true) },
          ],
        })
      );
      if (!ok) return;

      const { error } = await supabase.rpc("cancel_booking_session", {
        p_booking_id: detail?.id,
        p_date: sess.date,
        p_time: sess.time.slice(0, 5),
      });
      if (error) {
        showAppAlert({ type: "error", title: t("cBookingDetail", "cancelFailed"), message: error.message });
        return;
      }
      // Booking yang dibayar poin: poin sesi ini dikembalikan (RPC diam bila dibayar online/paket).
      await supabase.rpc("customer_refund_for_booking", { p_booking_id: detail?.id }).then(() => {}, () => {});
      showAppAlert({ type: "success", title: t("cBookingDetail", "cancelled"), message: t("cBookingDetail", "cancelDone") });
      load(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [detail?.id, t]
  );

  /** Merespons permintaan pembatalan sesi yang diajukan trainer. */
  const respondCancelRequest = useCallback(
    async (sess: { date: string; time: string }, approve: boolean) => {
      const ok = await new Promise<boolean>((res) =>
        showAppAlert({
          type: "warning",
          title: approve ? "Setujui Pembatalan" : "Tolak Pembatalan",
          message: approve
            ? "Sesi ini akan dibatalkan. Lanjutkan?"
            : "Sesi akan tetap berjalan seperti semula. Lanjutkan?",
          actions: [
            { label: "Batal", style: "cancel", onPress: () => res(false) },
            { label: "Ya", style: approve ? "destructive" : "default", onPress: () => res(true) },
          ],
        })
      );
      if (!ok) return;

      const { error } = await supabase.rpc("respond_cancel_request", {
        p_booking_id: detail?.id,
        p_date: sess.date,
        p_time: sess.time.slice(0, 5),
        p_approve: approve,
      });
      if (error) {
        showAppAlert({ type: "error", title: "Gagal", message: error.message });
        return;
      }
      if (approve) {
        await supabase.rpc("customer_refund_for_booking", { p_booking_id: detail?.id }).then(() => {}, () => {});
      }
      showAppAlert({
        type: "success",
        title: approve ? "Sesi Dibatalkan" : "Pembatalan Ditolak",
        message: approve ? "Trainer sudah diberitahu." : "Sesi tetap berjalan, trainer sudah diberitahu.",
      });
      load(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [detail?.id]
  );

  const load = useCallback(
    async (silent = false) => {
      if (!bookingId) return;
      if (!silent) setLoading(true);
      try {
        const { data: b } = await supabase
          .from("bookings")
          .select(
            "id, trainer_id, service_category_id, sessions, address, booking_type, members, training_recommendation, nutrition_recommendation"
          )
          .eq("id", bookingId)
          .maybeSingle();
        if (!b) return;

        const [{ data: prof }, { data: cat }, { data: pay }] = await Promise.all([
          supabase.from("profiles_public").select("full_name").eq("id", b.trainer_id).maybeSingle(),
          b.service_category_id
            ? supabase.from("service_categories").select("name").eq("id", b.service_category_id).maybeSingle()
            : Promise.resolve({ data: null as any }),
          supabase.from("payments").select("total_amount").eq("booking_id", bookingId).maybeSingle(),
        ]);

        setDetail({
          id: b.id,
          trainer_id: b.trainer_id,
          coach_name: prof?.full_name ?? "Coach",
          category_name: cat?.name ?? "Training",
          sessions: Array.isArray(b.sessions) ? b.sessions : [],
          address: (b.address as any) ?? null,
          booking_type: (b as any).booking_type ?? null,
          total_participants:
            1 + (Array.isArray((b as any).members?.member_ids) ? (b as any).members.member_ids.length : 0),
          total_amount: pay ? Number(pay.total_amount) : null,
          training_recommendation: (b as any).training_recommendation ?? null,
          nutrition_recommendation: (b as any).nutrition_recommendation ?? null,
        });

        const [{ data: planRows }, { data: reportRows }] = await Promise.all([
          supabase.from("session_plans").select("session_date, session_time, plan_text").eq("booking_id", bookingId),
          supabase
            .from("training_session_reports")
            .select("session_date, session_time, feedback")
            .eq("booking_id", bookingId),
        ]);

        const pMap: Record<string, string> = {};
        (planRows ?? []).forEach((r: any) => {
          if (r.plan_text) pMap[`${r.session_date}|${r.session_time}`] = r.plan_text;
        });
        setPlans(pMap);

        const nMap: Record<string, string> = {};
        (reportRows ?? []).forEach((r: any) => {
          if (r.feedback) nMap[`${r.session_date}|${r.session_time}`] = r.feedback;
        });
        setNotes(nMap);
      } catch (e) {
        logErrorToServer({ error: e, tag: "CustomerBookingDetail:load" });
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [bookingId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Reuse mesin slot/availability yang sudah ada lewat layar Set Schedule
  // (mode=reschedule) daripada menduplikasi ~700 baris logikanya ke modal.
  const { reschedDraft, confirming, loadReschedDraft, clearDraft, confirmReschedule } =
    useRescheduleDraft(() => load(true), "customer");

  useFocusEffect(useCallback(() => { void loadReschedDraft(); }, [loadReschedDraft]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  }, [load]);

  const statusGroup = useMemo(() => {
    if (!detail) return "upcoming";
    const all = detail.sessions;
    if (all.length && all.every((s) => (s.status ?? "").toLowerCase() === "completed")) return "completed";
    if (all.length && all.every((s) => (s.status ?? "").toLowerCase() === "cancelled")) return "cancelled";
    return "upcoming";
  }, [detail]);

  const progress = useMemo(
    () => (detail ? sessionProgress({ sessions: detail.sessions, status_group: statusGroup }) : { done: 0, total: 1 }),
    [detail, statusGroup]
  );

  if (loading && !detail) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <CategoryLoader />
      </View>
    );
  }
  if (!detail) {
    return (
      <View style={{ flex: 1 }}>
        <HeaderActions backTo="back" hideChat />
        <Text style={{ fontFamily: F.body, color: C.textSecondary, textAlign: "center", marginTop: hp("20%") }}>
          Booking not found.
        </Text>
      </View>
    );
  }

  const typeLabel =
    (detail.booking_type ?? "single").toLowerCase() === "couple"
      ? "Couple"
      : (detail.booking_type ?? "single").toLowerCase() === "group"
      ? "Group"
      : (detail.booking_type ?? "single").toLowerCase() === "corporate"
      ? "Corporate"
      : "Single";

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" hideChat />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp("5%"),
          paddingTop: headerTop,
          paddingBottom: hp("16%"),
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {/* Progress sesi */}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>Session</Text>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary }}>
            {progress.done} / {progress.total}
          </Text>
        </View>
        <ProgressBar done={progress.done} total={progress.total} color={C.primary} />

        {/* Address */}
        {detail.address ? (
          <View style={{ backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.8), marginTop: hp("2%") }}>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary }}>Address</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginTop: cw(1.5) }}>
              <BookmarkIcon size={cw(4.2)} color={C.primary} />
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.textPrimary }}>
                {detail.address.name || "Location"}
              </Text>
            </View>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(1.2), lineHeight: cw(4.6) }}>
              {detail.address.address ?? "-"}
            </Text>
          </View>
        ) : null}

        {/* Pill tabs */}
        <View style={{ flexDirection: "row", gap: cw(2.5), marginTop: hp("2%") }}>
          {TABS.map((t) => {
            const active = tab === t;
            return (
              <TouchableOpacity
                key={t}
                activeOpacity={0.85}
                onPress={() => setTab(t)}
                style={{
                  backgroundColor: active ? C.primarySurface : C.surface,
                  borderRadius: cw(2.4),
                  paddingHorizontal: cw(4.2),
                  paddingVertical: cw(2.2),
                }}
              >
                <Text
                  style={{
                    fontFamily: F.bodySemiBold,
                    fontSize: cw(3.2),
                    color: active ? C.primary : C.textSecondary,
                  }}
                >
                  {t}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {tab === "Detail" ? (
          <View style={{ marginTop: hp("2%") }}>
            <View style={{ backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.8) }}>
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.textPrimary }}>
                {detail.coach_name}
              </Text>
            </View>

            <View style={{ backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.8), marginTop: hp("1.4%") }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2.5) }}>
                <CategoryIcon name={detail.category_name} size={cw(8)} />
                <Text style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.textPrimary }}>
                  {detail.category_name}
                </Text>
              </View>
              <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(2.5) }}>
                {typeLabel} · {detail.total_participants === 1 ? "For 1 person" : `For ${detail.total_participants} people`}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: C.surface,
                borderRadius: cw(3),
                padding: cw(3.8),
                marginTop: hp("1.4%"),
              }}
            >
              <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary }}>Total</Text>
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.textPrimary }}>
                {detail.total_amount === null ? "-" : `Rp ${detail.total_amount.toLocaleString("id-ID")}`}
              </Text>
            </View>
          </View>
        ) : tab === "Session" ? (
          <View style={{ marginTop: hp("2%") }}>
            {/* Figma "Completed Bookings-2.png": prompt bintang di atas daftar sesi.
                Tap mengarah ke layar feedback yang sudah ada — layar itulah satu-
                satunya penulis training_feedbacks (unique per sesi) sekaligus yang
                menandai sesi selesai, jadi jangan dibuat penulis kedua di sini. */}
            {statusGroup === "completed" ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  const last = detail.sessions[detail.sessions.length - 1];
                  router.push({
                    pathname: "/customer/feedback",
                    params: {
                      bookingId: detail.id,
                      trainerId: detail.trainer_id,
                      coachName: detail.coach_name,
                      category: detail.category_name,
                      date: last?.date ?? "",
                      sessionTime: last?.time ?? "",
                    },
                  });
                }}
                style={{
                  backgroundColor: C.surface,
                  borderRadius: cw(3),
                  padding: cw(3.8),
                  marginBottom: hp("1.6%"),
                  alignItems: "center",
                }}
              >
                <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
                  Tell us about your experience
                </Text>
                <View style={{ flexDirection: "row", gap: cw(2), marginTop: cw(2.5) }}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <StarIcon key={i} size={cw(7)} color={C.textMuted} />
                  ))}
                </View>
              </TouchableOpacity>
            ) : null}
            {detail.sessions.map((s, i) => {
              const key = `${s.date}|${s.time}`;
              const done = (s.status ?? "").toLowerCase() === "completed";
              const note = notes[key];
              const plan = plans[key];
              return (
                <View
                  key={`${key}-${i}`}
                  style={{
                    backgroundColor: C.surface,
                    borderRadius: cw(2.8),
                    borderWidth: done ? 1 : 0,
                    borderColor: done ? C.success : "transparent",
                    padding: cw(3.5),
                    marginBottom: cw(2.5),
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary }}>
                        {formatSessionDate(s.date, s.time)}
                      </Text>
                      {plan ? (
                        <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary, marginTop: cw(0.8) }}>
                          {plan}
                        </Text>
                      ) : null}
                    </View>
                    {done ? (
                      <CheckCircleIcon size={cw(4.6)} color={C.success} />
                    ) : canRescheduleSession(s) ? (
                      <TouchableOpacity
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => {
                          setReschedTarget({ date: s.date, time: s.time.slice(0, 5) });
                          router.push({
                            pathname: "/customer/booking/calendarsessions",
                            params: {
                              mode: "reschedule",
                              bookingId: detail.id,
                              trainerId: detail.trainer_id,
                              maxSessions: "1",
                              targetDate: s.date,
                              targetTime: s.time.slice(0, 5),
                            },
                          });
                        }}
                      >
                        <PencilIcon size={cw(4.4)} color={C.primary} />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {/* Status per sesi + aksi konfirmasi. Sebelumnya baris sesi
                      hanya menampilkan tanggal, jadi saat coach sudah menutup
                      sesi (`waiting_customer_confirm`) customer tidak melihat
                      apa pun dan tidak bisa menyelesaikan booking dari sini —
                      informasinya berbeda dengan yang dilihat coach. */}
                  {(() => {
                    const st = (s.status ?? "").toLowerCase();
                    const badge =
                      st === "cancel_pending"
                        ? { label: "Trainer meminta pembatalan sesi ini", color: C.error }
                        : st === "waiting_customer_confirm"
                        ? { label: t("cBookingDetail", "waitingYourConfirm"), color: C.primary }
                        : st === "in_progress"
                          ? { label: t("cBookingDetail", "inProgress"), color: C.success }
                          : st === "pending_confirmation"
                            ? { label: t("cBookingDetail", "waitingCoach"), color: C.error }
                            : st === "cancelled"
                              ? { label: t("cBookingDetail", "cancelled"), color: C.error }
                              : null;
                    if (!badge) return null;
                    return (
                      <Text
                        style={{
                          fontFamily: F.bodySemiBold,
                          fontSize: cw(2.9),
                          color: badge.color,
                          marginTop: cw(1.5),
                        }}
                      >
                        {badge.label}
                      </Text>
                    );
                  })()}

                  {(s.status ?? "").toLowerCase() === "cancel_pending" && s.cancel_requested_by === "trainer" ? (
                    <View style={{ flexDirection: "row", gap: cw(2.5), marginTop: cw(3) }}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => respondCancelRequest(s, false)}
                        style={{
                          flex: 1,
                          borderRadius: cw(2.4),
                          paddingVertical: cw(3),
                          alignItems: "center",
                          borderWidth: 1,
                          borderColor: C.border,
                        }}
                      >
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.textPrimary }}>Tolak</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => respondCancelRequest(s, true)}
                        style={{
                          flex: 1,
                          borderRadius: cw(2.4),
                          paddingVertical: cw(3),
                          alignItems: "center",
                          backgroundColor: C.error,
                        }}
                      >
                        <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: "#fff" }}>Setujui Pembatalan</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {canRescheduleSession(s) ? (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => cancelSession(s)}
                      style={{
                        marginTop: cw(3),
                        borderRadius: cw(2.4),
                        paddingVertical: cw(3),
                        alignItems: "center",
                        borderWidth: 1,
                        borderColor: C.error,
                      }}
                    >
                      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.error }}>
                        {t("cBookingDetail", "cancelSession")}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  {(s.status ?? "").toLowerCase() === "waiting_customer_confirm" ? (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() =>
                        router.push({
                          pathname: "/customer/feedback",
                          params: {
                            bookingId: detail.id,
                            trainerId: detail.trainer_id,
                            coachName: detail.coach_name ?? "",
                            category: detail.category_name ?? "",
                            date: s.date,
                            time: s.time,
                          },
                        })
                      }
                      style={{
                        marginTop: cw(3),
                        borderRadius: cw(2.4),
                        paddingVertical: cw(3),
                        alignItems: "center",
                        backgroundColor: C.primary,
                      }}
                    >
                      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: "#111" }}>
                        {t("cBookingDetail", "confirmDone")}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  {reschedDraft?.bookingId === detail.id &&
                  (reschedDraft.targetDate ?? reschedTarget?.date) === s.date &&
                  (reschedDraft.targetTime ?? reschedTarget?.time) === s.time.slice(0, 5) ? (
                    <View
                      style={{
                        borderWidth: 1,
                        borderColor: C.error,
                        borderRadius: cw(2.2),
                        padding: cw(3),
                        marginTop: cw(2.5),
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: F.body,
                          fontSize: cw(2.9),
                          color: C.textMuted,
                          textDecorationLine: "line-through",
                        }}
                      >
                        {formatSessionDate(s.date, s.time)}
                      </Text>
                      <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary, marginTop: cw(0.8) }}>
                        {formatSessionDate(reschedDraft.sessions[0].date, reschedDraft.sessions[0].time)}
                      </Text>

                      <View style={{ flexDirection: "row", gap: cw(2.5), marginTop: cw(2.5) }}>
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={async () => {
                            await clearDraft();
                            setReschedTarget(null);
                          }}
                          style={{
                            flex: 1,
                            borderWidth: 1,
                            borderColor: C.border,
                            borderRadius: cw(2),
                            paddingVertical: cw(2.6),
                            alignItems: "center",
                          }}
                        >
                          <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary }}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          activeOpacity={0.85}
                          disabled={confirming}
                          onPress={async () => {
                            const res = await confirmReschedule(
                              reschedTarget ?? {
                                date: reschedDraft.targetDate!,
                                time: reschedDraft.targetTime!,
                              }
                            );
                            setReschedTarget(null);
                            if (!res.ok) {
                              showAppAlert({ type: "error", title: "Gagal", message: res.error ?? "Coba lagi." });
                            } else {
                              showAppAlert({
                                type: "success",
                                title: "Jadwal diajukan",
                                message: "Menunggu konfirmasi coach untuk jadwal barunya.",
                              });
                            }
                          }}
                          style={{
                            flex: 1,
                            backgroundColor: C.primary,
                            borderRadius: cw(2),
                            paddingVertical: cw(2.6),
                            alignItems: "center",
                            opacity: confirming ? 0.6 : 1,
                          }}
                        >
                          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.1), color: C.bg }}>Confirm</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  {note ? (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => setOpenNote(openNote === key ? null : key)}
                      style={{
                        backgroundColor: C.surfaceAlt,
                        borderRadius: cw(2.2),
                        padding: cw(3),
                        marginTop: cw(2.5),
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(2.8), color: C.textSecondary }}>
                          Coach Notes
                        </Text>
                        <ChevronDownIcon size={cw(3.6)} color={C.textSecondary} />
                      </View>
                      <Text
                        numberOfLines={openNote === key ? undefined : 1}
                        style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textPrimary, marginTop: cw(1) }}
                      >
                        {note}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={{ marginTop: hp("2%") }}>
            {statusGroup === "completed" ? (
              <>
                {detail.training_recommendation ? (
                  <View style={{ backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.8), marginBottom: hp("1.4%") }}>
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.textPrimary }}>
                      Training Recommendation
                    </Text>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(1.5), lineHeight: cw(4.8) }}>
                      {detail.training_recommendation}
                    </Text>
                  </View>
                ) : null}
                {detail.nutrition_recommendation ? (
                  <View style={{ backgroundColor: C.surface, borderRadius: cw(3), padding: cw(3.8) }}>
                    <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.textPrimary }}>
                      Nutrition Recommendation
                    </Text>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginTop: cw(1.5), lineHeight: cw(4.8) }}>
                      {detail.nutrition_recommendation}
                    </Text>
                  </View>
                ) : null}
                {!detail.training_recommendation && !detail.nutrition_recommendation ? (
                  <View style={{ alignItems: "center", marginTop: hp("6%") }}>
                    <PaperClipIcon size={cw(8)} color={C.textMuted} />
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary, marginTop: cw(2) }}>
                      No Attachments
                    </Text>
                  </View>
                ) : null}
              </>
            ) : (
              <View style={{ alignItems: "center", marginTop: hp("6%") }}>
                <PaperClipIcon size={cw(8)} color={C.textMuted} />
                <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary, marginTop: cw(2) }}>
                  No Attachments
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* CTA sticky: Chat (Figma) */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: C.bg,
          borderTopWidth: 1,
          borderTopColor: C.divider,
          paddingHorizontal: wp("5%"),
          paddingTop: hp("1.5%"),
          paddingBottom: hp("1.5%") + insets.bottom,
        }}
      >
        <View style={{ flexDirection: "row", gap: wp("3%") }}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() =>
            router.push({
              pathname: "/customer/message",
              params: { trainerId: detail.trainer_id, otherName: detail.coach_name, meRole: "customer" },
            })
          }
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: cw(2),
            flex: 1,
            borderWidth: 1,
            borderColor: C.primary,
            borderRadius: cw(3),
            paddingVertical: cw(3.6),
          }}
        >
          <ChatBubbleOvalLeftIcon size={cw(4.6)} color={C.primary} />
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.primary }}>Chat</Text>
        </TouchableOpacity>

        {/* Figma "Active Bookings-2.png": CTA isi assessment saat booking belum selesai */}
        {statusGroup !== "completed" ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push("/customer/health-document")}
            style={{
              flex: 1,
              backgroundColor: C.primary,
              borderRadius: cw(3),
              paddingVertical: cw(3.6),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text numberOfLines={1} style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.4), color: C.bg }}>
              View Health Assessment
            </Text>
          </TouchableOpacity>
        ) : null}
        </View>
      </View>
    </View>
  );
}
