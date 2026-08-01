// app/customer/index.tsx — Figma_Customer/Home/Home.png
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronRightIcon, Squares2X2Icon } from "react-native-heroicons/outline";
import { svgIcon } from "@lib/icons";
import { CategoryLoader, CategoryLoaderScreen } from "@ui/CategoryLoader";
import BellSvg from "@icons/notification.svg";
import SearchSvg from "@icons/search.svg";
import StarSvg from "@icons/star.svg";

// Ikon Figma (assets/icons) menggantikan padanan heroicons di layar ini.
const BellIcon = svgIcon(BellSvg);
const MagnifyingGlassIcon = svgIcon(SearchSvg);
const StarIcon = svgIcon(StarSvg);
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { CategoryIcon } from "@lib/icons/categoryIcon";
import CategoriesSheet from "@components/customer/CategoriesSheet";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";
import { useProfile } from "@hooks/useProfile";
import { useCategoriesRealtime, type Category } from "@hooks/useCategoriesRealtime";
import { useTrainerRealtime, type Trainer } from "@hooks/trainer/useTrainerRealtime";
import { useCustomerPackageSessionsRealtime } from "@hooks/customer/useCustomerPackageSessionsRealtime";
import { useBookingsRealtime } from "@hooks/useBookingsRealtime";
import { useWorkoutLocation } from "@hooks/customer/useWorkoutLocation";
import { supabase } from "@lib/supabase";
import { formatSessionDate } from "@lib/formatSessionDate";
import { useTranslation } from "@lib/i18n/useTranslation";

const HOME_HERO = require("../../assets/customer/home-hero.jpg");
const PROMO_IMAGES = [
  require("../../assets/auth/onboarding-1.jpg"),
  require("../../assets/auth/onboarding-2.jpg"),
];

/**
 * Kategori yang tampil langsung di Home sebelum tombol "Others", urutannya
 * mengikuti Figma (bukan urutan DB). Nama yang tidak ada di DB dilewati, dan
 * kalau kurang dari 9 sisanya diisi kategori lain supaya baris tetap penuh.
 */
const HOME_CATEGORY_ORDER = [
  "Fitness",
  "Bodybuilding",
  "Yoga",
  "Athletics",
  "Combat",
  "Cycling",
  "Running",
  "Recovery Training",
  "Sports Psychology",
];
const HOME_CATEGORY_COUNT = 9;

function greetingKey() {
  const h = new Date().getHours();
  if (h < 12) return "greetMorning" as const;
  if (h < 18) return "greetAfternoon" as const;
  return "greetEvening" as const;
}

function rupiah(v: number | null | undefined): string {
  if (typeof v !== "number") return "-";
  return `Rp ${v.toLocaleString("id-ID")}`;
}

function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: hp("1.4%"),
      }}
    >
      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary }}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary }}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function StatCard({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        flex: 1,
        backgroundColor: C.surface,
        borderRadius: cw(3.5),
        paddingVertical: cw(3.2),
        paddingHorizontal: cw(3.5),
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, flex: 1 }}>
          {label}
        </Text>
        <ChevronRightIcon size={cw(4)} color={C.textSecondary} />
      </View>
      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(5), color: C.textPrimary, marginTop: cw(1) }}>
        {value}
      </Text>
    </TouchableOpacity>
  );
}

function CoachCard({ coach }: { coach: Trainer }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push({ pathname: "/customer/trainer/detail", params: { id: coach.id } })}
      style={{
        width: wp("44%"),
        marginRight: wp("3%"),
        borderRadius: cw(4),
        overflow: "hidden",
        backgroundColor: C.surface,
      }}
    >
      <ImageBackground
        source={{
          uri:
            coach.avatar_url ||
            `https://ui-avatars.com/api/?background=1C1C1C&color=EFD36A&name=${encodeURIComponent(coach.name)}`,
        }}
        style={{ width: "100%", height: hp("20%"), justifyContent: "flex-end" }}
      >
        <LinearGradient colors={["transparent", "rgba(10,10,10,0.9)"]} style={{ padding: cw(3) }}>
          <Text numberOfLines={1} style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: "#FFF" }}>
            {coach.name}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(1) }}>
            <StarIcon size={cw(3.2)} color={C.primary} />
            <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: "#FFF", marginLeft: cw(1) }}>
              {coach.rating.toFixed(0)}
            </Text>
            <Text
              numberOfLines={1}
              style={{ fontFamily: F.body, fontSize: cw(2.7), color: C.textSecondary, marginLeft: cw(2), flex: 1 }}
            >
              Start from {rupiah(coach.min_price)}
            </Text>
          </View>
        </LinearGradient>
      </ImageBackground>
    </TouchableOpacity>
  );
}

export default function CustomerHome() {
  const { t } = useTranslation();
  const { profile, refresh: refreshProfile } = useProfile();
  const { groups, loading: loadingCategories, reload: reloadCategories } = useCategoriesRealtime();
  const { location: workoutLoc } = useWorkoutLocation();
  const { coaches, loading: loadingCoaches, reload: reloadCoaches } = useTrainerRealtime(
    workoutLoc ? { centerLocation: { latitude: workoutLoc.latitude, longitude: workoutLoc.longitude } } : {}
  );
  const { packages, reload: reloadPackages } = useCustomerPackageSessionsRealtime();
  const { upcoming, reload: reloadBookings } = useBookingsRealtime();

  // Layar tunggu bermerek saat masuk Home — juga jadi layar pertama sesudah
  // login karena routeByRole mendarat di sini. Ditahan minimal sebentar supaya
  // tidak berkedip di koneksi cepat.
  const [booting, setBooting] = useState(true);
  React.useEffect(() => {
    const id = setTimeout(() => setBooting(false), 1500);
    return () => clearTimeout(id);
  }, []);

  const [points, setPoints] = useState<number>(0);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadPoints = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data } = await supabase.from("customer").select("points").eq("id", auth.user.id).maybeSingle();
    setPoints(Number(data?.points ?? 0));
  }, []);

  React.useEffect(() => {
    void loadPoints();
  }, [loadPoints]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refreshProfile(),
      reloadCategories(),
      reloadCoaches(),
      reloadPackages(),
      reloadBookings(),
      loadPoints(),
    ]);
    setRefreshing(false);
  }, [refreshProfile, reloadCategories, reloadCoaches, reloadPackages, reloadBookings, loadPoints]);

  const allCategories = useMemo(() => groups.flatMap((g) => g.categories), [groups]);
  const homeCategories = useMemo(() => {
    const byName = new Map(allCategories.map((c) => [c.name, c]));
    const picked = HOME_CATEGORY_ORDER.map((n) => byName.get(n)).filter(Boolean) as Category[];
    const pickedIds = new Set(picked.map((c) => c.id));
    const filler = allCategories.filter((c) => !pickedIds.has(c.id));
    return [...picked, ...filler].slice(0, HOME_CATEGORY_COUNT);
  }, [allCategories]);

  const remainingSessions = useMemo(
    () => packages.reduce((sum, p: any) => sum + Number(p.remaining_sessions ?? 0), 0),
    [packages]
  );

  const nextSession = useMemo(() => {
    const rows = upcoming ?? [];
    if (!rows.length) return null;
    const b: any = rows[0];
    const sessions: any[] = Array.isArray(b.sessions) ? b.sessions : [];
    const s = sessions.find((x) => x?.date && x?.time) ?? sessions[0];
    return s ? { booking: b, session: s } : null;
  }, [upcoming]);

  const openCategory = (category: Category) => {
    setCategoriesOpen(false);
    router.push({
      pathname: "/customer/trainer",
      params: { categoryId: category.id, categoryName: category.name },
    });
  };

  if (booting || (loadingCategories && homeCategories.length === 0)) {
    return (
      <CategoryLoaderScreen
        categories={homeCategories.length ? homeCategories.map((c) => c.name) : undefined}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACER_HEIGHT }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {/* HERO: foto + greeting + bell */}
        <ImageBackground source={HOME_HERO} style={{ width: "100%" }} resizeMode="cover">
          <LinearGradient colors={["rgba(10,10,10,0.45)", "rgba(10,10,10,0.92)", C.bg]} locations={[0, 0.6, 1]}>
            <SafeAreaView edges={["top"]}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  paddingHorizontal: wp("5%"),
                  paddingTop: hp("2%"),
                  paddingBottom: hp("3%"),
                }}
              >
                <View style={{ flex: 1, paddingRight: wp("3%") }}>
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary }}>{t("cHome", greetingKey())}</Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: F.heading,
                      fontSize: cw(7.5),
                      color: C.textPrimary,
                      letterSpacing: 0.5,
                      marginTop: cw(0.5),
                    }}
                  >
                    {(profile?.full_name ?? "Member").toUpperCase()}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push("/customer/notifications")}
                  style={{
                    width: cw(11),
                    height: cw(11),
                    borderRadius: cw(5.5),
                    backgroundColor: "rgba(28,28,28,0.85)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <BellIcon size={cw(5.2)} color={C.primary} />
                </TouchableOpacity>
              </View>

              {/* Points + Package Sessions */}
              <View style={{ flexDirection: "row", gap: wp("3%"), paddingHorizontal: wp("5%"), paddingBottom: hp("2%") }}>
                <StatCard label={t("cHome", "points")} value={String(points)} onPress={() => router.push("/customer/point")} />
                <StatCard
                  label={t("cHome", "packageSessions")}
                  value={String(remainingSessions)}
                  onPress={() => router.push("/customer/package-sessions")}
                />
              </View>
            </SafeAreaView>
          </LinearGradient>
        </ImageBackground>

        {/* SEARCH */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push("/customer/trainer")}
          style={{
            marginHorizontal: wp("5%"),
            marginTop: hp("1%"),
            backgroundColor: C.surface,
            borderRadius: cw(3),
            paddingHorizontal: cw(4),
            paddingVertical: cw(3.4),
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.placeholder }}>
            {t("cHome", "searchPlaceholder")}
          </Text>
          <MagnifyingGlassIcon size={cw(4.6)} color={C.primary} />
        </TouchableOpacity>

        {/* KATEGORI */}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            paddingHorizontal: wp("3%"),
            marginTop: hp("2.5%"),
          }}
        >
          {loadingCategories && homeCategories.length === 0 ? (
            <ActivityIndicator color={C.primary} style={{ marginLeft: wp("5%") }} />
          ) : (
            <>
              {homeCategories.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  activeOpacity={0.8}
                  onPress={() => openCategory(c)}
                  style={{ width: "20%", alignItems: "center", marginBottom: hp("2%") }}
                >
                  <CategoryIcon name={c.name} size={cw(12)} />
                  <Text
                    numberOfLines={2}
                    style={{
                      fontFamily: F.body,
                      fontSize: cw(2.7),
                      color: C.textPrimary,
                      textAlign: "center",
                      marginTop: cw(1.5),
                      lineHeight: cw(3.6),
                    }}
                  >
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setCategoriesOpen(true)}
                style={{ width: "20%", alignItems: "center", marginBottom: hp("2%") }}
              >
                <View
                  style={{
                    width: cw(12),
                    height: cw(12),
                    borderRadius: cw(6),
                    backgroundColor: "#262626",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Squares2X2Icon size={cw(5.5)} color="#9E9E9E" />
                </View>
                <Text
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(2.7),
                    color: C.textPrimary,
                    textAlign: "center",
                    marginTop: cw(1.5),
                  }}
                >
                  {t("cHome", "others")}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* UPCOMING SESSION */}
        {nextSession ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push("/customer/activity")}
            style={{
              marginHorizontal: wp("5%"),
              borderRadius: cw(4),
              borderWidth: 1,
              borderColor: "#2F5EA8",
              padding: cw(4),
              marginBottom: hp("2.5%"),
            }}
          >
            <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary, marginBottom: cw(2.5) }}>
              {t("cHome", "upcomingSessions")}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <CategoryIcon name={nextSession.booking.category_name} size={cw(8)} />
              <View style={{ flex: 1, marginLeft: wp("2.5%") }}>
                <Text numberOfLines={1} style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.6), color: C.primary }}>
                  {nextSession.booking.category_name ?? "Training"}
                </Text>
                <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary }}>
                  {nextSession.booking.trainer_name ?? ""}
                </Text>
              </View>
            </View>
            <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary, marginTop: cw(2) }}>
              {formatSessionDate(nextSession.session.date, nextSession.session.time)}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* PROMO */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: wp("5%") }}
          style={{ marginBottom: hp("2.5%") }}
        >
          {PROMO_IMAGES.map((img, i) => (
            <ImageBackground
              key={i}
              source={img}
              style={{ width: wp("78%"), height: hp("17%"), marginRight: wp("3%"), justifyContent: "flex-end" }}
              imageStyle={{ borderRadius: cw(4) }}
            >
              <LinearGradient
                colors={["transparent", "rgba(10,10,10,0.92)"]}
                style={{ padding: cw(4), borderBottomLeftRadius: cw(4), borderBottomRightRadius: cw(4) }}
              >
                <Text style={{ fontFamily: F.heading, fontSize: cw(5.5), color: "#FFF", letterSpacing: 0.5 }}>
                  {i === 0 ? "TRAIN SMART, ACHIEVE MORE" : "STRONGER EVERY DAY"}
                </Text>
                <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginTop: cw(1) }}>
                  Personalized coaching for real results.
                </Text>
              </LinearGradient>
            </ImageBackground>
          ))}
        </ScrollView>

        {/* BEST COACH */}
        <View style={{ paddingHorizontal: wp("5%") }}>
          <SectionHeader title={t("cHome", "bestCoach")} actionLabel={t("cHome", "seeNearby")} onAction={() => router.push("/customer/trainer")} />
        </View>
        {loadingCoaches && coaches.length === 0 ? (
          <View style={{ paddingVertical: hp("2%") }}>
            <CategoryLoader size={150} label={t("cHome", "loadingCoach")} />
          </View>
        ) : coaches.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.2),
              color: C.textSecondary,
              paddingHorizontal: wp("5%"),
              marginBottom: hp("3%"),
            }}
          >
            No coaches available near your location yet.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: wp("5%") }}
            style={{ marginBottom: hp("3%") }}
          >
            {coaches.slice(0, 8).map((coach) => (
              <CoachCard key={coach.id} coach={coach} />
            ))}
          </ScrollView>
        )}

        {/* POPULAR COACH VIDEOS — Coming Soon (lihat app/customer/videos) */}
        <View style={{ paddingHorizontal: wp("5%") }}>
          <SectionHeader
            title={t("cHome", "popularVideos")}
            actionLabel={t("cHome", "seeAll")}
            onAction={() => router.push("/customer/videos")}
          />
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push("/customer/videos")}
            style={{
              flexDirection: "row",
              gap: wp("3%"),
            }}
          >
            {[0, 1].map((i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: hp("14%"),
                  borderRadius: cw(3),
                  overflow: "hidden",
                  backgroundColor: C.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Image
                  source={PROMO_IMAGES[i]}
                  style={{ position: "absolute", width: "100%", height: "100%", opacity: 0.28 }}
                  resizeMode="cover"
                />
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.2), color: C.primary }}>Coming Soon</Text>
              </View>
            ))}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <CategoriesSheet
        visible={categoriesOpen}
        groups={groups}
        forYou={homeCategories}
        onClose={() => setCategoriesOpen(false)}
        onSelect={openCategory}
      />
    </View>
  );
}
