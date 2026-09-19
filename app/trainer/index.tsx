//app/trainer/index.tsx
import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  Image,
  ImageBackground,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useRouter } from "expo-router";
import { useProfile } from "@hooks/useProfile";
import StatusTag from "@components/trainer/StatusTag";
import { supabase } from "@lib/supabase";
import { useTrainerBookingsRealtime, type TrainerHistoryBooking } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { showAppAlert } from "@components/ui/AppAlert";
import ScheduleBlockModal from "@components/trainer/ScheduleBlockModal";
import { TAB_BAR_SPACER_HEIGHT } from "@components/trainer/TrainerTabBar";
import type { ScheduleBlockKind } from "@lib/trainer/scheduleBlockActions";
import { useTranslation } from "@lib/i18n/useTranslation";
import { CategoryLoaderScreen } from "@ui/CategoryLoader";
import { C, F } from "@components/auth/AuthTokens";
import { PointsIcon, MembersIcon, BlockTimeIcon, PauseBookIcon, VacationIcon, TrainingIcon, NotificationIcon as BellIcon, ChevronRightIcon, VerifiedIcon as CheckBadgeIcon } from "@lib/icons";
import { getGroupStyleByHash } from "@components/auth/categoryGroupStyle";

function isSessionActive(s: any) {
  const st = (s?.status ?? "upcoming").toString();
  return st !== "completed" && st !== "cancelled" && st !== "cancel_pending";
}

function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = (h * 60 + (m || 0) + minutes + 1440) % 1440;
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}.${String(mm).padStart(2, "0")}`;
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function greetingKey(): "goodMorning" | "goodAfternoon" | "goodEvening" {
  const h = new Date().getHours();
  if (h < 12) return "goodMorning";
  if (h < 18) return "goodAfternoon";
  return "goodEvening";
}

// ponytail: cap font/lebar kartu di lebar referensi HP (480dp) biar tidak membesar tak terkendali di tablet
const { width: SCREEN_W } = Dimensions.get("window");
const CAP_W = Math.min(SCREEN_W, 480);
const cw = (percent: number) => (percent / 100) * CAP_W;

const QUICK_ACTIONS: { kind: ScheduleBlockKind | "exercise_library"; labelKey: "blockTime" | "pauseBookings" | "vacationMode" | "exerciseLibrary"; subKey: "blockTimeSub" | "pauseBookingsSub" | "vacationModeSub" | "exerciseLibrarySub"; Icon: typeof BlockTimeIcon }[] = [
  { kind: "block_time", labelKey: "blockTime", subKey: "blockTimeSub", Icon: BlockTimeIcon },
  { kind: "pause_bookings", labelKey: "pauseBookings", subKey: "pauseBookingsSub", Icon: PauseBookIcon },
  { kind: "vacation", labelKey: "vacationMode", subKey: "vacationModeSub", Icon: VacationIcon },
  { kind: "exercise_library", labelKey: "exerciseLibrary", subKey: "exerciseLibrarySub", Icon: TrainingIcon },
];

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { user, profile, loading } = useProfile();
  const { unreadCount } = useNotifications({ role: "trainer" });
  const { bookings, loading: bookingsLoading, reload: reloadBookings } = useTrainerBookingsRealtime();

  const [trainerPoints, setTrainerPoints] = useState<number | null>(null);
  const [pointsLoading, setPointsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeModal, setActiveModal] = useState<ScheduleBlockKind | null>(null);
  const [upcomingDurationMin, setUpcomingDurationMin] = useState(60);

  const loadTrainerPoints = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase.from("trainer").select("total_points").eq("id", user.id).maybeSingle();
      if (error) { logErrorToServer({ error, tag: "TrainerHome:loadTrainerPoints" }); return; }
      setTrainerPoints(data?.total_points ?? 0);
    } finally {
      setPointsLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => { loadTrainerPoints(); }, [loadTrainerPoints]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadTrainerPoints(), reloadBookings()]);
    setRefreshing(false);
  }, [loadTrainerPoints, reloadBookings]);

  const totalMembers = useMemo(() => {
    const set = new Set<string>();
    bookings
      .filter((b) => ["completed", "ongoing", "upcoming"].includes(b.status_group))
      .forEach((b) => set.add(b.customer_id));
    return set.size;
  }, [bookings]);

  const upcomingSession = useMemo(() => {
    const today = todayStr();
    const now = new Date();
    type Entry = { booking: TrainerHistoryBooking; date: string; time: string };
    const entries: Entry[] = [];
    // Hanya booking batal yang disembunyikan. `pending_payment` dulu ikut
    // dibuang, padahal booking yang sama tetap muncul di tab Bookings dan
    // Calendar — jadi sesi yang sudah trainer konfirmasi hilang dari Home saja.
    bookings
      .filter((b) => b.status_group !== "cancelled")
      .forEach((b) => {
        b.sessions.filter((s) => isSessionActive(s) && s.date >= today).forEach((s) => {
          entries.push({ booking: b, date: s.date, time: s.time });
        });
      });
    if (!entries.length) return null;
    entries.sort((a, b) => new Date(`${a.date}T${a.time}`).getTime() - new Date(`${b.date}T${b.time}`).getTime());
    return entries.find((e) => new Date(`${e.date}T${e.time}`) >= now) || entries[0];
  }, [bookings]);

  const upcomingCategoryId = upcomingSession?.booking.category_id ?? null;
  React.useEffect(() => {
    if (!upcomingCategoryId || !user?.id) return;
    supabase
      .from("trainer_availability")
      .select("session_duration_minutes")
      .eq("trainer_id", user.id)
      .eq("service_category_id", upcomingCategoryId)
      .maybeSingle()
      .then(({ data }) => setUpcomingDurationMin(data?.session_duration_minutes ?? 60));
  }, [upcomingCategoryId, user?.id]);

  const firstName = (profile?.full_name || user?.user_metadata?.full_name || "Coach").trim().split(" ")[0];

  if (loading) {
    return <CategoryLoaderScreen />;
  }

  const memberCountLabel = (b: TrainerHistoryBooking) => {
    const ids = b.members?.member_ids ?? [];
    if (ids.length > 2) return t("common", "group");
    if (ids.length === 2) return t("common", "couple");
    return t("common", "single");
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACER_HEIGHT }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
      >
        {/* HEADER (hero photo band, sesuai Figma) */}
        <ImageBackground
          source={require("../../assets/auth/Home.png")}
          style={{ paddingTop: hp(6), paddingBottom: hp(3), marginBottom: hp(3), overflow: "hidden" }}
        >
          <LinearGradient
            colors={["rgba(10,10,10,0.25)", "rgba(10,10,10,0.85)"]}
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: wp(6) }}>
            <View>
              <Text style={{ color: C.textSecondary, fontSize: cw(3.3), fontFamily: F.body }}>{t("home", greetingKey())}</Text>
              <Text style={{ color: C.textPrimary, fontSize: cw(6.5), fontFamily: F.heading }} numberOfLines={1}>{firstName.toUpperCase()}</Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push("/trainer/notification")}
              style={{ width: wp(11), height: wp(11), borderRadius: wp(5.5), alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.4)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }}
            >
              <BellIcon color={C.primary} size={wp(5.5)} />
              {unreadCount > 0 && (
                <View style={{ position: "absolute", top: wp(2), right: wp(2), width: wp(2.2), height: wp(2.2), borderRadius: wp(1.1), backgroundColor: "red" }} />
              )}
            </TouchableOpacity>
          </View>
          {/* Tag status: Sedang Izin (block/pause/vacation aktif) + Libur (hari ini tak ada jadwal) */}
          <View style={{ paddingHorizontal: wp(6), marginTop: hp(1.2) }}>
            <StatusTag trainerId={user?.id} />
          </View>
        </ImageBackground>

        {/* STATS: Balance + Total Members */}
        <View style={{ flexDirection: "row", gap: wp(3), paddingHorizontal: wp(6), marginBottom: hp(2.5) }}>
          <TouchableOpacity onPress={() => router.push("/trainer/withdraw")} style={{ flex: 1, backgroundColor: C.surface, borderRadius: wp(4), padding: wp(3.5) }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <PointsIcon size={wp(3.6)} color={C.primary} />
              <Text style={{ color: C.textSecondary, fontSize: cw(2.8), fontFamily: F.body }}>{t("home", "balance")}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
              <Text style={{ color: C.textPrimary, fontSize: cw(3.8), fontWeight: "700" }} numberOfLines={1}>
                {pointsLoading ? "..." : `Rp ${(trainerPoints ?? 0).toLocaleString("id-ID")}`}
              </Text>
              <ChevronRightIcon size={wp(4)} color={C.textSecondary} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push("/trainer/members")} style={{ flex: 1, backgroundColor: C.surface, borderRadius: wp(4), padding: wp(3.5) }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <MembersIcon size={wp(3.6)} color={C.primary} />
              <Text style={{ color: C.textSecondary, fontSize: cw(2.8), fontFamily: F.body }}>{t("home", "totalMembers")}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
              <Text style={{ color: C.textPrimary, fontSize: cw(3.8), fontWeight: "700" }} numberOfLines={1}>
                {bookingsLoading ? "..." : totalMembers}
              </Text>
              <ChevronRightIcon size={wp(4)} color={C.textSecondary} />
            </View>
          </TouchableOpacity>
        </View>

        {/* QUICK ACTIONS */}
        <View style={{ paddingHorizontal: wp(6), gap: wp(3), marginBottom: hp(2.5) }}>
          {QUICK_ACTIONS.map((a) => (
            <TouchableOpacity
              key={a.kind}
              onPress={() => (a.kind === "exercise_library" ? router.push("/trainer/exercise-library") : setActiveModal(a.kind))}
              style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: wp(4), padding: wp(4), gap: wp(3) }}
            >
              <a.Icon size={wp(5.5)} color={C.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: cw(3.6) }} numberOfLines={1}>{t("home", a.labelKey)}</Text>
                <Text style={{ color: C.textSecondary, fontSize: cw(3), marginTop: 2, fontFamily: F.body }} numberOfLines={2}>{t("home", a.subKey)}</Text>
              </View>
              <ChevronRightIcon size={wp(4)} color={C.textSecondary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* UPCOMING SESSIONS */}
        {/* Dulu berbingkai "#8D6AFF". Ungu itu token Accent untuk kategori
            Rehab & Corrective Training — dipakai di sini ia tidak menandakan
            apa pun, dan jadi satu-satunya elemen ungu di layar yang seluruhnya
            emas. Kartu Home lain memakai C.border; ikut mereka. */}
        <View style={{ marginHorizontal: wp(6), marginBottom: hp(2.5), borderRadius: wp(4), borderWidth: 1, borderColor: C.border, padding: wp(4) }}>
          <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: cw(3.6), marginBottom: hp(1.2) }}>{t("home", "upcomingSessions")}</Text>
          {upcomingSession ? (() => {
            const catStyle = getGroupStyleByHash(upcomingSession.booking.category_id || upcomingSession.booking.category_name || upcomingSession.booking.id);
            const startLabel = upcomingSession.time.slice(0, 5).replace(":", ".");
            const endLabel = addMinutesToTime(upcomingSession.time, upcomingDurationMin);
            const d = new Date(upcomingSession.date);
            const dateLabel = `${d.getDate()} ${d.toLocaleDateString("en-US", { month: "short" })} ${d.getFullYear()}`;
            return (
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flexDirection: "row", gap: wp(2.5), flex: 1, paddingRight: wp(2) }}>
                  <View style={{ width: wp(10), height: wp(10), borderRadius: wp(5), backgroundColor: catStyle.bg, alignItems: "center", justifyContent: "center" }}>
                    <catStyle.Icon size={wp(5)} color={catStyle.fg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: catStyle.fg, fontWeight: "700", fontSize: cw(3.4) }} numberOfLines={1}>{upcomingSession.booking.category_name ?? "Training"}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                      <Image
                        source={{ uri: upcomingSession.booking.customer_avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(upcomingSession.booking.customer_name)}&background=2b2b2b&color=facc15` }}
                        style={{ width: wp(4), height: wp(4), borderRadius: wp(2) }}
                      />
                      <Text style={{ color: C.textSecondary, fontSize: cw(3), fontFamily: F.body }} numberOfLines={1}>{upcomingSession.booking.customer_name}</Text>
                    </View>
                    <Text style={{ color: C.textPrimary, fontSize: cw(3.3), fontWeight: "600", marginTop: 4 }} numberOfLines={1}>
                      {dateLabel} {startLabel} - {endLabel}
                    </Text>
                  </View>
                </View>
                <Text style={{ color: C.textSecondary, fontSize: cw(3), fontFamily: F.body }}>{memberCountLabel(upcomingSession.booking)}</Text>
              </View>
            );
          })() : (
            <Text style={{ color: C.textSecondary, fontSize: cw(3.3), fontStyle: "italic", fontFamily: F.body }}>{t("home", "noUpcomingSessions")}</Text>
          )}
        </View>

        {/* PROMO BANNER */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: wp(6), gap: wp(3) }}>
          {[
            { eyebrow: "FIND YOUR BEST COACH", title: "TRAIN SMART,\nACHIEVE MORE", photo: require("../../assets/auth/onboarding-2.jpg") },
            { eyebrow: "YOUR JOURNEY, OUR COMMITMENT", title: "STRONGER\nEVERY DAY", photo: require("../../assets/auth/onboarding-1.jpg") },
          ].map((banner, idx) => (
            <ImageBackground
              key={idx}
              source={banner.photo}
              imageStyle={{ borderRadius: wp(4) }}
              style={{ width: cw(72), borderRadius: wp(4), overflow: "hidden", padding: wp(4) }}
            >
              <LinearGradient
                colors={["rgba(10,10,10,0.35)", "rgba(10,10,10,0.9)"]}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: wp(4) }}
              />
              <Text style={{ color: C.primary, fontSize: cw(2.6), fontWeight: "700" }}>{banner.eyebrow}</Text>
              <Text style={{ color: C.textPrimary, fontSize: cw(4.3), fontFamily: F.heading, marginTop: 4 }}>{banner.title}</Text>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: wp(2), marginTop: hp(1.2) }}>
                {["Certified Coaches", "Personalized Programs", "Track Your Progress"].map((f) => (
                  <View key={f} style={{ flexDirection: "row", alignItems: "center", gap: 4, width: "47%" }}>
                    <CheckBadgeIcon size={wp(3)} color={C.primary} />
                    <Text style={{ color: "#E5E5E5", fontSize: cw(2.3), fontFamily: F.body }} numberOfLines={1}>{f}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => router.push("/trainer/specializations")}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: C.primary, borderRadius: 999, paddingVertical: hp(1), marginTop: hp(1.5) }}
              >
                <Text style={{ color: "#1C1C1C", fontSize: cw(2.6), fontWeight: "800" }}>BOOK YOUR COACH TODAY</Text>
                <ChevronRightIcon size={wp(3)} color="#1C1C1C" />
              </TouchableOpacity>
            </ImageBackground>
          ))}
        </ScrollView>
      </ScrollView>

      {activeModal && (
        <ScheduleBlockModal
          visible={!!activeModal}
          kind={activeModal}
          trainerId={user?.id ?? ""}
          onClose={() => setActiveModal(null)}
          onSaved={() => showAppAlert({ type: "success", title: "Berhasil", message: "Pengaturan jadwal disimpan." })}
        />
      )}
    </View>
  );
}
