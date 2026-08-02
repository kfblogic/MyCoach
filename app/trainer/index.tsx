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
import {
  BellIcon,
  ClockIcon,
  ShieldExclamationIcon,
  ShieldCheckIcon,
  PauseCircleIcon,
  SunIcon,
  ChevronRightIcon,
  BanknotesIcon,
  UsersIcon,
  CheckBadgeIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useRouter } from "expo-router";
import { useProfile } from "@hooks/useProfile";
import { supabase } from "@lib/supabase";
import { useTrainerBookingsRealtime, type TrainerHistoryBooking } from "@hooks/trainer/useTrainerBookingsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";
import ScheduleBlockModal from "@components/trainer/ScheduleBlockModal";
import { TAB_BAR_SPACER_HEIGHT } from "@components/trainer/TrainerTabBar";
import type { ScheduleBlockKind } from "@lib/trainer/scheduleBlockActions";
import { useTranslation } from "@lib/i18n/useTranslation";
import { CategoryLoaderScreen } from "@ui/CategoryLoader";

function isSessionActive(s: any) {
  const st = (s?.status ?? "upcoming").toString();
  return st !== "completed" && st !== "cancelled" && st !== "cancel_pending";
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

const QUICK_ACTIONS: { kind: ScheduleBlockKind; labelKey: "blockTime" | "pauseBookings" | "vacationMode"; subKey: "blockTimeSub" | "pauseBookingsSub" | "vacationModeSub"; Icon: typeof ClockIcon }[] = [
  { kind: "block_time", labelKey: "blockTime", subKey: "blockTimeSub", Icon: ClockIcon },
  { kind: "pause_bookings", labelKey: "pauseBookings", subKey: "pauseBookingsSub", Icon: PauseCircleIcon },
  { kind: "vacation", labelKey: "vacationMode", subKey: "vacationModeSub", Icon: SunIcon },
];

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { user, profile, loading } = useProfile();
  const { unreadCount } = useNotifications({ role: "trainer" });
  const { status: verifStatus } = useVerificationStatus({ withCertificate: true });
  const { bookings, loading: bookingsLoading, reload: reloadBookings } = useTrainerBookingsRealtime();

  const [trainerPoints, setTrainerPoints] = useState<number | null>(null);
  const [pointsLoading, setPointsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeModal, setActiveModal] = useState<ScheduleBlockKind | null>(null);

  const [activeBlocks, setActiveBlocks] = useState<
    { id: string; kind: ScheduleBlockKind; end_at: string }[]
  >([]);

  // Block/pause/vacation yang sedang berjalan — tanpa ini trainer tidak punya cara
  // melihat maupun membatalkan pengaturan yang sudah disimpan.
  const loadActiveBlocks = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from("trainer_schedule_blocks")
      .select("id, kind, end_at")
      .eq("trainer_id", user.id)
      .gt("end_at", new Date().toISOString())
      .order("end_at", { ascending: true });
    if (error) { logErrorToServer({ error, tag: "TrainerHome:loadActiveBlocks" }); return; }
    setActiveBlocks((data ?? []) as { id: string; kind: ScheduleBlockKind; end_at: string }[]);
  }, [user?.id]);

  const endBlock = useCallback(async (id: string) => {
    const { error } = await supabase.from("trainer_schedule_blocks").delete().eq("id", id);
    if (error) {
      logErrorToServer({ error, tag: "TrainerHome:endBlock" });
      showAppAlert({ type: "error", title: "Error", message: "Gagal mengakhiri pengaturan jadwal." });
      return;
    }
    setActiveBlocks((prev) => prev.filter((b) => b.id !== id));
  }, []);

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
  React.useEffect(() => { loadActiveBlocks(); }, [loadActiveBlocks]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadTrainerPoints(), reloadBookings(), loadActiveBlocks()]);
    setRefreshing(false);
  }, [loadTrainerPoints, reloadBookings, loadActiveBlocks]);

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
    bookings
      .filter((b) => b.status_group !== "cancelled" && b.status_group !== "pending_payment")
      .forEach((b) => {
        b.sessions.filter((s) => isSessionActive(s) && s.date >= today).forEach((s) => {
          entries.push({ booking: b, date: s.date, time: s.time });
        });
      });
    if (!entries.length) return null;
    entries.sort((a, b) => new Date(`${a.date}T${a.time}`).getTime() - new Date(`${b.date}T${b.time}`).getTime());
    return entries.find((e) => new Date(`${e.date}T${e.time}`) >= now) || entries[0];
  }, [bookings]);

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
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: hp(6) }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACER_HEIGHT }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        {/* HEADER (hero photo band): contain di atas bg gelap = foto utuh, tak terpotong.
            Width/height di-set eksplisit (bukan inset top/left/right/bottom:0) karena di RN
            Fabric, Image absolute pakai inset tidak terikat ke kotak parent - resizeMode jadi
            salah, foto ter-render kebesaran & kepotong persis kayak `cover` (lihat catatan sama
            di AutoRotatingBackground.tsx). */}
        <View style={{ height: hp(20), marginBottom: hp(3), paddingRight:hp(0), overflow: "hidden", backgroundColor: "#0A0A0A" }}>
          <Image
            source={require("../../assets/auth/hero-sign-in2.jpg")}
            style={{ position: "absolute",bottom:10, top: 0, left: 0, width: SCREEN_W, height: 350 }}
            resizeMode="contain"
          />
          <LinearGradient
            colors={["rgba(10,10,10,0.25)", "rgba(10,10,10,0.85)"]}
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          />
          <View style={{ flex: 1, justifyContent: "flex-end", paddingTop: hp(6), paddingBottom: hp(3), paddingHorizontal: wp(6) }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View>
                <Text style={{ color: "#E5E5E5", fontSize: cw(3.3) }}>{t("home", greetingKey())}</Text>
                <Text style={{ color: "#fff", fontSize: cw(5.5), fontWeight: "800" }} numberOfLines={1}>{firstName.toUpperCase()}</Text>
              </View>
              <TouchableOpacity
                onPress={() => router.push("/trainer/notification")}
                style={{ width: wp(11), height: wp(11), borderRadius: wp(5.5), alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.4)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }}
              >
                <BellIcon color="#E7CA66" size={wp(5.5)} />
                {unreadCount > 0 && (
                  <View style={{ position: "absolute", top: wp(2), right: wp(2), width: wp(2.2), height: wp(2.2), borderRadius: wp(1.1), backgroundColor: "red" }} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* VERIFICATION STATUS — selalu tampil, isi & warna beda tergantung status */}
        {/* {verifStatus === "approved" ? (
          <TouchableOpacity
            onPress={() => router.push("/trainer/profile/verify")}
            style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1D2D22", borderWidth: 1, borderColor: "#2AC65950", borderRadius: wp(4), padding: wp(4), marginHorizontal: wp(6), marginBottom: hp(2.5), gap: wp(2.5) }}
          >
            <ShieldCheckIcon size={wp(5.5)} color="#2AC659" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#2AC659", fontWeight: "700", fontSize: cw(3.6) }}>{t("home", "verifiedTitle")}</Text>
              <Text style={{ color: colors.subtext, fontSize: cw(3), marginTop: 2 }}>{t("home", "verifiedDesc")}</Text>
            </View>
            <ChevronRightIcon size={wp(4)} color="#2AC659" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => router.push("/trainer/profile/verify")}
            style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#EFD36A", borderRadius: wp(4), padding: wp(4), marginHorizontal: wp(6), marginBottom: hp(2.5), gap: wp(2.5) }}
          >
            <ShieldExclamationIcon size={wp(5.5)} color="#1C1C1C" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#1C1C1C", fontWeight: "700", fontSize: cw(3.6) }}>{t("home", "verifyTitle")}</Text>
              <Text style={{ color: "#1C1C1C", fontSize: cw(3), marginTop: 2 }}>
                {verifStatus === "pending"
                  ? t("home", "verifyPending")
                  : verifStatus === "rejected"
                  ? t("home", "verifyRejected")
                  : t("home", "verifyDefault")}
              </Text>
            </View>
            <ChevronRightIcon size={wp(4)} color="#1C1C1C" />
          </TouchableOpacity>
        )} */}

        {/* STATS: Balance + Total Members */}
        <View style={{ flexDirection: "row", gap: wp(3), paddingHorizontal: wp(6), marginBottom: hp(2.5) }}>
          <TouchableOpacity onPress={() => router.push("/trainer/withdraw")} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: wp(4), padding: wp(3.5), borderWidth: 1, borderColor: colors.border }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <BanknotesIcon size={wp(3.6)} color="#E7CA66" />
              <Text style={{ color: colors.subtext, fontSize: cw(2.8) }}>{t("home", "balance")}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
              <Text style={{ color: colors.text, fontSize: cw(3.8), fontWeight: "700" }} numberOfLines={1}>
                {pointsLoading ? "..." : `Rp ${(trainerPoints ?? 0).toLocaleString("id-ID")}`}
              </Text>
              <ChevronRightIcon size={wp(4)} color={colors.subtext} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push("/trainer/members")} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: wp(4), padding: wp(3.5), borderWidth: 1, borderColor: colors.border }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <UsersIcon size={wp(3.6)} color="#E7CA66" />
              <Text style={{ color: colors.subtext, fontSize: cw(2.8) }}>{t("home", "totalMembers")}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
              <Text style={{ color: colors.text, fontSize: cw(3.8), fontWeight: "700" }} numberOfLines={1}>
                {bookingsLoading ? "..." : totalMembers}
              </Text>
              <ChevronRightIcon size={wp(4)} color={colors.subtext} />
            </View>
          </TouchableOpacity>
        </View>

        {/* QUICK ACTIONS */}
        <View style={{ paddingHorizontal: wp(6), gap: wp(3), marginBottom: hp(2.5) }}>
          {QUICK_ACTIONS.map((a) => (
            <TouchableOpacity
              key={a.kind}
              onPress={() => setActiveModal(a.kind)}
              style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: wp(4), padding: wp(4), borderWidth: 1, borderColor: colors.border, gap: wp(3) }}
            >
              <a.Icon size={wp(5.5)} color="#E7CA66" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: cw(3.6) }} numberOfLines={1}>{t("home", a.labelKey)}</Text>
                <Text style={{ color: colors.subtext, fontSize: cw(3), marginTop: 2 }} numberOfLines={2}>{t("home", a.subKey)}</Text>
              </View>
              <ChevronRightIcon size={wp(4)} color={colors.subtext} />
            </TouchableOpacity>
          ))}
        </View>

        {/* BLOKIR JADWAL AKTIF (block time / pause / vacation yang sedang berjalan) */}
        {activeBlocks.length > 0 && (
          <View style={{ marginHorizontal: wp(6), marginBottom: hp(2.5), borderRadius: wp(4), borderWidth: 1, borderColor: "#E7CA6650", backgroundColor: "#312E24", padding: wp(4), gap: hp(1) }}>
            <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: cw(3.4) }}>{t("home", "activeBlocks")}</Text>
            {activeBlocks.map((b) => {
              const meta = QUICK_ACTIONS.find((a) => a.kind === b.kind);
              const until = new Date(b.end_at);
              return (
                <View key={b.id} style={{ flexDirection: "row", alignItems: "center", gap: wp(2.5) }}>
                  {meta && <meta.Icon size={wp(4.5)} color="#E7CA66" />}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: cw(3.3), fontWeight: "600" }} numberOfLines={1}>
                      {meta ? t("home", meta.labelKey) : b.kind}
                    </Text>
                    <Text style={{ color: colors.subtext, fontSize: cw(2.9) }} numberOfLines={1}>
                      {t("home", "activeUntil")} {until.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} {until.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => endBlock(b.id)}
                    style={{ paddingHorizontal: wp(3), paddingVertical: hp(0.6), borderRadius: wp(5), borderWidth: 1, borderColor: "#E56D61" }}
                  >
                    <Text style={{ color: "#E56D61", fontSize: cw(2.9), fontWeight: "700" }}>{t("home", "endBlock")}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* UPCOMING SESSIONS */}
        <View style={{ marginHorizontal: wp(6), marginBottom: hp(2.5), borderRadius: wp(4), borderWidth: 1, borderColor: "#8D6AFF", padding: wp(4) }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: cw(3.6), marginBottom: hp(1.2) }}>{t("home", "upcomingSessions")}</Text>
          {upcomingSession ? (
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flexDirection: "row", gap: wp(2.5), flex: 1, paddingRight: wp(2) }}>
                <Image
                  source={{ uri: upcomingSession.booking.customer_avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(upcomingSession.booking.customer_name)}&background=2b2b2b&color=facc15` }}
                  style={{ width: wp(10), height: wp(10), borderRadius: wp(5) }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: "#8D6AFF", fontWeight: "700", fontSize: cw(3.4) }} numberOfLines={1}>{upcomingSession.booking.category_name ?? "Training"}</Text>
                  <Text style={{ color: colors.subtext, fontSize: cw(3), marginTop: 2 }} numberOfLines={1}>{upcomingSession.booking.customer_name}</Text>
                  <Text style={{ color: colors.text, fontSize: cw(3.3), fontWeight: "600", marginTop: 4 }} numberOfLines={1}>
                    {new Date(upcomingSession.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} {upcomingSession.time}
                  </Text>
                </View>
              </View>
              <Text style={{ color: colors.subtext, fontSize: cw(3) }}>{memberCountLabel(upcomingSession.booking)}</Text>
            </View>
          ) : (
            <Text style={{ color: colors.subtext, fontSize: cw(3.3), fontStyle: "italic" }}>{t("home", "noUpcomingSessions")}</Text>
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
              <Text style={{ color: "#E7CA66", fontSize: cw(2.6), fontWeight: "700" }}>{banner.eyebrow}</Text>
              <Text style={{ color: "#fff", fontSize: cw(4.3), fontWeight: "800", marginTop: 4 }}>{banner.title}</Text>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: wp(2), marginTop: hp(1.2) }}>
                {["Certified Coaches", "Personalized Programs", "Track Your Progress"].map((f) => (
                  <View key={f} style={{ flexDirection: "row", alignItems: "center", gap: 4, width: "47%" }}>
                    <CheckBadgeIcon size={wp(3)} color="#E7CA66" />
                    <Text style={{ color: "#E5E5E5", fontSize: cw(2.3) }} numberOfLines={1}>{f}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => router.push("/trainer/specializations")}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "#E7CA66", borderRadius: 999, paddingVertical: hp(1), marginTop: hp(1.5) }}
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
          onSaved={() => { loadActiveBlocks(); showAppAlert({ type: "success", title: "Berhasil", message: "Pengaturan jadwal disimpan." }); }}
        />
      )}
    </LinearGradient>
  );
}
