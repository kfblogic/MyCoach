// app/customer/index.tsx — Figma_Customer/Home/Home.png
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  ImageBackground,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
// Kategori "Others" memakai glyph olahraga-lainnya dari paket Figma; `more.svg`
// (tiga titik) terbaca sebagai menu overflow, bukan kategori.
import { MoreSportsIcon as Squares2X2Icon } from "@lib/icons";
import { svgIcon } from "@lib/icons";
import { CategoryLoader, CategoryLoaderScreen } from "@ui/CategoryLoader";
import BellSvg from "@icons/notification.svg";
import SearchSvg from "@icons/search.svg";
import StarSvg from "@icons/star.svg";
import CoinsSvg from "@icons/coins.svg";
import PackageSessionSvg from "@icons/package-session.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";
import UserSvg from "@icons/user.svg";
import AddSvg from "@icons/add.svg";

// Ikon Figma (assets/icons) menggantikan padanan heroicons di layar ini.
const BellIcon = svgIcon(BellSvg);
const MagnifyingGlassIcon = svgIcon(SearchSvg);
const StarIcon = svgIcon(StarSvg);
const CoinsIcon = svgIcon(CoinsSvg);
const PackageSessionIcon = svgIcon(PackageSessionSvg);
const ChevronRightIcon = svgIcon(ChevronRightSvg);
const UserIcon = svgIcon(UserSvg);
const PlusIcon = svgIcon(AddSvg);
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { CategoryIcon, getCategoryAccent } from "@lib/icons/categoryIcon";
import CategoriesSheet from "@components/customer/CategoriesSheet";
import VideoCard from "@components/customer/VideoCard";
import { useCoachVideoFeed } from "@hooks/customer/useCoachVideos";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";
import { useProfile } from "@hooks/useProfile";
import { useCategoriesRealtime, type Category } from "@hooks/useCategoriesRealtime";
import { useTrainerRealtime, type Trainer } from "@hooks/trainer/useTrainerRealtime";
import { useMaxTrainerDistance } from "@hooks/customer/useMaxTrainerDistance";
import { useCustomerPackageSessionsRealtime } from "@hooks/customer/useCustomerPackageSessionsRealtime";
import { useBookingsRealtime } from "@hooks/useBookingsRealtime";
import { useWorkoutLocation } from "@hooks/customer/useWorkoutLocation";
import { supabase } from "@lib/supabase";
import { formatSessionRange } from "@lib/formatSessionDate";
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

/** Padding horizontal layar (Figma: 16 dari lebar 375). */
const H_PAD = cw(4.3);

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
      <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.3), color: C.textPrimary }}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textSecondary }}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/**
 * Kartu statistik hero (Points / Package Sessions) — Figma Home.png:
 * baris label (ikon + teks) di atas, nilai besar di bawah, chevron di kanan
 * yang rata tengah terhadap seluruh kartu (bukan sebaris dengan label).
 */
function StatCard({
  label,
  value,
  Icon,
  onPress,
  onPressBadge,
}: {
  label: string;
  value: string;
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  onPress: () => void;
  /** Badge "+" gold di samping nilai (khusus Points → Top Up). */
  onPressBadge?: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: C.surface,
        borderWidth: 1,
        borderColor: "#2B2B2B",
        borderRadius: cw(3.2),
        paddingVertical: cw(2.4),
        paddingLeft: cw(3),
        paddingRight: cw(1.4),
      }}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.3) }}>
          <Icon size={cw(3.7)} color={C.primary} />
          <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary, flex: 1 }}>
            {label}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.8), marginTop: cw(0.6) }}>
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.8), color: C.textPrimary }}>{value}</Text>
          {onPressBadge ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onPressBadge}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={{
                width: cw(4),
                height: cw(4),
                borderRadius: cw(2),
                backgroundColor: C.primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <PlusIcon size={cw(2.6)} color={C.bg} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <ChevronRightIcon size={cw(3.8)} color={C.textMuted} />
    </TouchableOpacity>
  );
}

/** Kartu Best Coach — Figma: foto ~165×160, radius 12, teks di atas gradient bawah. */
function CoachCard({ coach }: { coach: Trainer }) {
  const width = wp("44%");
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push({ pathname: "/customer/trainer/detail", params: { id: coach.id } })}
      style={{
        width,
        marginRight: wp("3.2%"),
        borderRadius: cw(3.2),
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
        style={{ width: "100%", height: width * 0.97, justifyContent: "flex-end" }}
      >
        <LinearGradient
          colors={["transparent", "rgba(10,10,10,0.55)", "rgba(10,10,10,0.95)"]}
          locations={[0, 0.45, 1]}
          style={{ paddingHorizontal: cw(2.6), paddingTop: cw(6), paddingBottom: cw(2.4) }}
        >
          <Text numberOfLines={1} style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: "#FFF" }}>
            {coach.name}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(1.2) }}>
            <StarIcon size={cw(3.2)} color={C.primary} />
            <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: "#FFF", marginLeft: cw(0.8) }}>
              {coach.rating ? coach.rating.toFixed(0) : "-"}
              <Text style={{ color: C.textSecondary }}> ({coach.review_count})</Text>
            </Text>
            <Text
              numberOfLines={1}
              style={{ fontFamily: F.body, fontSize: cw(2.5), color: C.textSecondary, marginLeft: cw(1.2), flex: 1, textAlign: "right" }}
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
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const { profile, refresh: refreshProfile } = useProfile();
  const { groups, loading: loadingCategories, reload: reloadCategories } = useCategoriesRealtime();
  const { location: workoutLoc } = useWorkoutLocation();
  const maxDistanceKm = useMaxTrainerDistance();
  const { coaches, loading: loadingCoaches, reload: reloadCoaches } = useTrainerRealtime(
    workoutLoc
      ? { centerLocation: { latitude: workoutLoc.latitude, longitude: workoutLoc.longitude }, maxDistanceKm }
      : {}
  );
  const { packages, reload: reloadPackages } = useCustomerPackageSessionsRealtime();
  const { videos: popularVideos, reload: reloadVideos } = useCoachVideoFeed({ order: "popular", limit: 4 });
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

  // Fallback ringan: realtime channel bisa saja tidak nyampe (mis. app baru
  // resume dari background) -> tarik ulang status booking tiap Home kebuka,
  // biar status "Menunggu Trainer"/"Upcoming" selalu sesuai DB terkini.
  useFocusEffect(
    React.useCallback(() => {
      void reloadBookings();
    }, [reloadBookings])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refreshProfile(),
      reloadCategories(),
      reloadCoaches(),
      reloadPackages(),
      reloadBookings(),
      reloadVideos(),
      loadPoints(),
    ]);
    setRefreshing(false);
  }, [refreshProfile, reloadCategories, reloadCoaches, reloadPackages, reloadBookings, reloadVideos, loadPoints]);

  const allCategories = useMemo(() => groups.flatMap((g) => g.categories), [groups]);
  const homeCategories = useMemo(() => {
    const byName = new Map(allCategories.map((c) => [c.name, c]));
    const picked = HOME_CATEGORY_ORDER.map((n) => byName.get(n)).filter(Boolean) as Category[];
    const pickedIds = new Set(picked.map((c) => c.id));
    const filler = allCategories.filter((c) => !pickedIds.has(c.id));
    return [...picked, ...filler].slice(0, HOME_CATEGORY_COUNT);
  }, [allCategories]);

  // VM hook mengekspos `remaining` (bukan `remaining_sessions`) — pemakaian nama
  // lama membuat angka Package Sessions di Home selalu 0.
  const remainingSessions = useMemo(
    () => (Array.isArray(packages) ? packages : []).reduce((sum, p: any) => sum + Number(p.remaining ?? 0), 0),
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

  const upcomingAccent = useMemo(
    () => getCategoryAccent(nextSession?.booking?.category_name),
    [nextSession]
  );
  const upcomingTypeLabel = useMemo(() => {
    const raw = String(nextSession?.booking?.booking_type ?? "").trim();
    if (!raw || raw.toLowerCase() === "single") return raw ? "Single" : "";
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  }, [nextSession]);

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
      {/* Hero sengaja full-bleed sampai ke belakang status bar (sesuai Figma), tapi
          begitu di-scroll teks konten ikut lewat di bawah jam/baterai dan jadi tidak
          terbaca. Backdrop ini muncul perlahan saat mulai scroll. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: insets.top,
          backgroundColor: C.bg,
          opacity: scrollY.interpolate({ inputRange: [0, 60], outputRange: [0, 1], extrapolate: "clamp" }),
          zIndex: 5,
        }}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACER_HEIGHT }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {/* HERO: foto + greeting + bell */}
        <ImageBackground source={HOME_HERO} style={{ width: "100%" }} resizeMode="cover">
          <LinearGradient colors={["rgba(10,10,10,0.35)", "rgba(10,10,10,0.9)", C.bg]} locations={[0, 0.62, 1]}>
            <SafeAreaView edges={["top"]}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: H_PAD,
                  paddingTop: hp("3%"),
                  paddingBottom: hp("3.2%"),
                }}
              >
                <View style={{ flex: 1, paddingRight: wp("3%") }}>
                  <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.textPrimary }}>{t("cHome", greetingKey())}</Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: F.heading,
                      fontSize: cw(8),
                      color: C.textPrimary,
                      letterSpacing: 0.5,
                      marginTop: cw(0.8),
                    }}
                  >
                    {(profile?.full_name ?? "Member").toUpperCase()}
                  </Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push("/customer/notifications")}
                  style={{
                    width: cw(11.2),
                    height: cw(11.2),
                    borderRadius: cw(5.6),
                    backgroundColor: "rgba(28,28,28,0.85)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <BellIcon size={cw(5.3)} color={C.primary} />
                </TouchableOpacity>
              </View>

              {/* Points + Package Sessions */}
              <View style={{ flexDirection: "row", gap: cw(3.2), paddingHorizontal: H_PAD, paddingBottom: hp("1.6%") }}>
                <StatCard
                  label={t("cHome", "points")}
                  value={String(points)}
                  Icon={CoinsIcon}
                  onPress={() => router.push("/customer/point")}
                  onPressBadge={() => router.push("/customer/point")}
                />
                <StatCard
                  label={t("cHome", "packageSessions")}
                  value={String(remainingSessions)}
                  Icon={PackageSessionIcon}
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
            marginHorizontal: H_PAD,
            marginTop: hp("1.4%"),
            backgroundColor: C.surface,
            borderRadius: cw(3.2),
            paddingHorizontal: cw(4),
            paddingVertical: cw(3.2),
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.placeholder }}>
            {t("cHome", "searchPlaceholder")}
          </Text>
          <MagnifyingGlassIcon size={cw(4.8)} color={C.primary} />
        </TouchableOpacity>

        {/* KATEGORI — 5 kolom × 2 baris (9 kategori + Others) */}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            paddingHorizontal: cw(2),
            marginTop: hp("2.4%"),
          }}
        >
          {loadingCategories && homeCategories.length === 0 ? (
            <ActivityIndicator color={C.primary} style={{ marginLeft: H_PAD }} />
          ) : (
            <>
              {homeCategories.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  activeOpacity={0.8}
                  onPress={() => openCategory(c)}
                  style={{ width: "20%", alignItems: "center", marginBottom: hp("1.7%") }}
                >
                  <CategoryIcon name={c.name} size={cw(9.6)} />
                  <Text
                    numberOfLines={2}
                    // Nama satu kata ("Bodybuilding") tidak boleh terpotong di tengah kata pada ponsel kecil:
                    // fontSize disusutkan menurut panjang kata terpanjang (adjustsFontSizeToFit tidak andal di Android).
                    style={{
                      fontFamily: F.body,
                      fontSize: cw(Math.max(2.35, Math.min(2.95, 26 / Math.max(...String(c.name).split(" ").map((w: string) => w.length), 1)))),
                      color: C.textPrimary,
                      textAlign: "center",
                      marginTop: cw(1.6),
                      lineHeight: cw(3.9),
                    }}
                  >
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setCategoriesOpen(true)}
                style={{ width: "20%", alignItems: "center", marginBottom: hp("1.7%") }}
              >
                <View
                  style={{
                    width: cw(9.6),
                    height: cw(9.6),
                    borderRadius: cw(4.8),
                    backgroundColor: "#262626",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Squares2X2Icon size={cw(4.6)} color="#9E9E9E" />
                </View>
                <Text
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(2.95),
                    color: C.textPrimary,
                    textAlign: "center",
                    marginTop: cw(1.6),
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
              marginHorizontal: H_PAD,
              borderRadius: cw(3.7),
              borderWidth: 1,
              borderColor: upcomingAccent.main,
              paddingHorizontal: cw(4),
              paddingVertical: cw(3.7),
              marginBottom: hp("2.2%"),
            }}
          >
            <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary, marginBottom: cw(2.4) }}>
              {t("cHome", "upcomingSessions")}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
              <CategoryIcon name={nextSession.booking.category_name} size={cw(7)} />
              <View style={{ flex: 1, marginLeft: cw(2.6) }}>
                <Text numberOfLines={1} style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: upcomingAccent.main }}>
                  {nextSession.booking.category_name ?? "Training"}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(0.8) }}>
                  <View
                    style={{
                      width: cw(3.6),
                      height: cw(3.6),
                      borderRadius: cw(1.8),
                      backgroundColor: C.surfaceAlt,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <UserIcon size={cw(2.4)} color={C.textSecondary} />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary, marginLeft: cw(1.4), flex: 1 }}
                  >
                    {nextSession.booking.trainer_name ?? ""}
                  </Text>
                </View>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.7), color: C.textPrimary, marginTop: cw(1.4) }}>
                  {formatSessionRange(
                    nextSession.session.date,
                    nextSession.session.time,
                    nextSession.session.duration_minutes
                  )}
                </Text>
              </View>
              {upcomingTypeLabel ? (
                <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textSecondary, marginLeft: cw(2) }}>
                  {upcomingTypeLabel}
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        ) : null}

        {/* PROMO */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: H_PAD }}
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
        <View style={{ paddingHorizontal: H_PAD }}>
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
              paddingHorizontal: H_PAD,
              marginBottom: hp("3%"),
            }}
          >
            No coaches available near your location yet.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: H_PAD }}
            style={{ marginBottom: hp("3%") }}
          >
            {coaches.slice(0, 8).map((coach) => (
              <CoachCard key={coach.id} coach={coach} />
            ))}
          </ScrollView>
        )}

        {/* POPULAR COACH VIDEOS */}
        <View style={{ paddingHorizontal: H_PAD }}>
          <SectionHeader
            title={t("cHome", "popularVideos")}
            actionLabel={t("cHome", "seeAll")}
            onAction={() => router.push("/customer/videos")}
          />
          {popularVideos.length === 0 ? (
            <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
              No coach videos yet.
            </Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(3.2) }}>
              {popularVideos.map((video) => (
                <VideoCard key={video.id} video={video} width={`${(100 - 4) / 2}%`} />
              ))}
            </View>
          )}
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
