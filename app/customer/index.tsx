// customer/index.tsx
import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
} from "react-native-reanimated";
import { Navbar } from "@ui/Navbar";
import {
  AdjustmentsHorizontalIcon,
  ChevronRightIcon,
  GiftIcon,
  MagnifyingGlassIcon,
  StarIcon,
  EyeIcon,
  LockClosedIcon,
  ClockIcon,
  UserGroupIcon,
  LightBulbIcon,
} from "react-native-heroicons/solid";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { supabase } from "@lib/supabase";
import { useProfile } from "@hooks/useProfile";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useTrainerRealtime } from "@hooks/trainer/useTrainerRealtime";
import {
  CopilotStep,
  walkthroughable,
  useCopilot,
} from "react-native-copilot";
import { useCustomerPackageSessionsRealtime } from "@hooks/customer/useCustomerPackageSessionsRealtime";
import SkeletonLoader from "@components/ui/SkeletonLoader";
import BannerSlider from "@components/customer/BannerSlider";
import SupportSection from "@components/customer/SupportSection";
import TutorialOverlay from "@components/customer/TutorialOverlay";
import TNCModal from "@components/customer/TNCModal";
import AsyncStorage from "@react-native-async-storage/async-storage";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const videos = [
  {
    id: "1",
    name: "Coming Soon ",
    role: "Gym",
    image:
      "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "2",
    name: "Coming Soon",
    role: "Yoga",
    image:
      "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "3",
    name: "Coming Soon",
    role: "Cardio",
    image:
      "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80",
  },
];
const WalkthroughableTouchable = walkthroughable(TouchableOpacity);

interface CopilotProps {
  start: () => void;
  copilotEvents?: {
    on: (event: string, callback: () => void) => void;
    off: (event: string, callback: () => void) => void;
  };
}

const HomeScreen = () => {
  const { start, copilotEvents } = useCopilot();
  useEffect(() => {
    if (!copilotEvents) return;

    const stopListener = () => console.log("Panduan selesai");
    copilotEvents.on("stop", stopListener);

    return () => {
      copilotEvents.off("stop", stopListener);
    };
  }, [copilotEvents]);
  const [search, setSearch] = useState("");
  const [selectedMainCategory, setSelectedMainCategory] = useState<
    string | null
  >(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  const [points, setPoints] = useState<number>(0);
  const [loadingPoints, setLoadingPoints] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tncType, setTncType] = useState<"training" | "payment">("training");
  const [showTNC, setShowTNC] = useState(false);

  // Check first launch for tutorial
  useEffect(() => {
    (async () => {
      try {
        const seen = await AsyncStorage.getItem("mycoach_tutorial_seen_v1");
        if (!seen) setShowTutorial(true);
      } catch { }
    })();
  }, []);

  const handleTutorialComplete = async () => {
    setShowTutorial(false);
    try {
      await AsyncStorage.setItem("mycoach_tutorial_seen_v1", "true");
    } catch { }
  };

  const handleOpenTNC = (type: "training" | "payment") => {
    setTncType(type);
    setShowTNC(true);
  };

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => v.name.toLowerCase().includes(q));
  }, [search]);

  const CARD_GUTTER = 16;
  const CARD_WIDTH = Math.floor((SCREEN_WIDTH - CARD_GUTTER * 3) / 2);

  const { user, profile } = useProfile();
  const { packages, loading: loadingPackages } = useCustomerPackageSessionsRealtime();
  const activePackages = useMemo(() => {
    return (packages ?? []).filter(
      (p) =>
        (p.booking_type === "single" || p.booking_type === "couple") &&
        Number(p.remaining ?? 0) > 0
    );
  }, [packages]);

  const totalPackages = useMemo(() => activePackages.length, [activePackages]);

  const totalSessions = useMemo(() => {
    return activePackages.reduce((sum, p) => sum + Number(p.remaining ?? 0), 0);
  }, [activePackages]);
  const rawName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || "";
  const firstName = rawName?.split(" ")[0] || "Friend";

  const [customerCode, setCustomerCode] = useState<string | null>(null);
  const [loadingCustomerCode, setLoadingCustomerCode] = useState(false);

  const { groups, loading: loadingCategories } = useCategoriesRealtime();
  const { bestCoachOfWeek } = useTrainerRealtime();
  const [showComingSoon, setShowComingSoon] = useState(false);
  const activeGroup =
    groups.find((g) => g.id === selectedMainCategory) || groups[0];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // Simulasi memuat ulang data realtime (memberi waktu tunggu agar UX loading terasa)
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
  }, []);

  const handleSearchChange = (text: string) => {
    setSearch(text);
    const trimmed = text;
    if (trimmed.length > 0) {
      router.replace({
        pathname: "/customer/trainer",
        params: { search: trimmed },
      });
    }
  };

  const handleSearchSubmit = () => {
    const q = search.trim();
    router.push({
      pathname: "/customer/trainer",
      params: q ? { search: q } : {},
    });
  };

  const handleSelectCategory = (catId: string, catName: string) => {
    setSelectedCategory((prev) => (prev === catId ? null : catId));
    // Kategori Gym punya halaman hub khusus
    if (catName.toLowerCase().includes("gym")) {
      router.push("/customer/gym" as any);
      return;
    }
    router.push({
      pathname: "/customer/location-picker",
      params: {
        categoryId: catId,
        category: catName,
      },
    });
  };

  useEffect(() => {
    const ensureCustomerId = async () => {
      if (!user?.id) return;

      try {
        setLoadingCustomerCode(true);

        // 1. cek apakah customer_id sudah ada
        const { data, error } = await supabase
          .from("customer")
          .select("customer_id")
          .eq("id", user.id)
          .maybeSingle();

        if (error) {
          console.error("Error fetching customer_id:", error);
          return;
        }

        if (data?.customer_id) {
          setCustomerCode(String(data.customer_id));
          return;
        }

        // 2. generate 4 digit unik (1000–9999)
        const generateCode = () =>
          String(Math.floor(1000 + Math.random() * 9000));

        let newCode: string | null = null;

        for (let i = 0; i < 10; i++) {
          const candidate = generateCode();

          const { data: exists, error: checkErr } = await supabase
            .from("customer")
            .select("id")
            .eq("customer_id", candidate)
            .limit(1);

          if (checkErr) {
            console.error("Error checking customer_id uniqueness:", checkErr);
            break;
          }

          if (!exists || exists.length === 0) {
            newCode = candidate;
            break;
          }
        }

        if (!newCode) {
          console.warn("Failed to generate unique customer_id");
          return;
        }

        // 3. simpan ke DB
        const { error: updateErr } = await supabase
          .from("customer")
          .update({ customer_id: newCode })
          .eq("id", user.id);

        if (updateErr) {
          console.error("Error updating customer_id:", updateErr);
          return;
        }

        setCustomerCode(newCode);
      } finally {
        setLoadingCustomerCode(false);
      }
    };

    ensureCustomerId();
  }, [user?.id]);

  useEffect(() => {
    const fetchCustomerPoints = async () => {
      if (!user?.id) return;
      try {
        setLoadingPoints(true);
        const { data, error } = await supabase
          .from("customer")
          .select("points")
          .eq("id", user.id)
          .maybeSingle();

        if (error) {
          console.error("Error fetching customer points:", error);
          return;
        }

        setPoints(data?.points ?? 0);
      } catch (err) {
        console.error("Unexpected error fetching points:", err);
      } finally {
        setLoadingPoints(false);
      }
    };

    fetchCustomerPoints();
  }, [user?.id]);
  const openPackageSessions = () => {
    router.push({
      pathname: "/customer/package-sessions",
      params: {},
    } as any);
  };
  const openWorkoutLocationPicker = () => {
    router.push("/customer/location-picker");
  };
  return (
    <LinearGradient
      colors={["#08080A", "#111113", "#0A0A0C"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["top"]} className="flex-1">
        {/* ====================== PROFILE HEADER ====================== */}
        <View className="px-5 pt-1 pb-3">
          {/* ====================== PROFILE CARD ====================== */}
          <Animated.View
            entering={FadeInDown.delay(50).duration(700)}
            style={{
              paddingHorizontal: 16,
              paddingTop: 2,
              paddingBottom: 12,
              position: "relative",
            }}
          >

            {/* === FLOATING COPILOT BUTTON (KANAN ATAS) === */}

            {/* === HEADER TEXT + AVATAR === */}
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View className="flex-1">
                {/* ===== LEFT CONTENT ===== */}
                <View className="flex-1 pr-3">
                  <Text className="text-white font-extrabold text-[17px] tracking-tight">
                    WELCOME BACK,
                  </Text>

                  <Text className="text-[#E7CA66] font-extrabold text-[22px] leading-[26px] mt-[-2px]">
                    {firstName.toUpperCase()}
                  </Text>

                  {/* ===== POINTS MINI CARD ===== */}
                  <CopilotStep
                    text="Menu Points: lihat jumlah poin Anda atau redeem reward."
                    order={2}
                    name="points-mini"
                  >
                    <WalkthroughableTouchable
                      onPress={() => router.push("/customer/point")}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginTop: 6,
                        alignSelf: "flex-start",
                        backgroundColor: "rgba(255,255,255,0.05)",
                        paddingVertical: 5,
                        paddingHorizontal: 12,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.08)",
                      }}
                    >
                      <GiftIcon size={16} color="#E7CA66" />
                      {loadingPoints ? (
                        <SkeletonLoader width={60} height={16} borderRadius={4} style={{ marginLeft: 8 }} />
                      ) : (
                        <Animated.View entering={FadeIn.duration(400)}>
                          <Text className="text-white ml-2 font-semibold text-[12px]">
                            {points} Points
                          </Text>
                        </Animated.View>
                      )}
                      <ChevronRightIcon
                        size={14}
                        color="#aaa"
                        style={{ marginLeft: 4 }}
                      />
                    </WalkthroughableTouchable>
                  </CopilotStep>
                </View>

                {/* ===== RIGHT ACTIONS ===== */}
                <View className="items-end">
                  {/* ===== COPILOT BUTTON ===== */}
                  <View className="mb-3">
                    <WalkthroughableTouchable
                      onPress={() => start()}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        backgroundColor: "#E7CA66",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.12)",
                        alignItems: "center",
                        justifyContent: "center",
                        shadowColor: "#E7CA66",
                        shadowOpacity: 0.35,
                        shadowRadius: 6,
                        elevation: 4, // android safe
                      }}
                    >
                      <LightBulbIcon size={22} color="#1A1A1A" />
                    </WalkthroughableTouchable>
                  </View>
                </View>
              </View>


              {/* AVATAR dengan Copilot */}
              <CopilotStep
                text="Tekan avatar ini untuk melihat preview profil anda."
                order={1}
                name="avatar-profile"
              >
                <WalkthroughableTouchable
                  onPress={() => router.push("/customer/profile-preview")}
                  style={{ position: "relative", marginLeft: 10 }}
                >
                  <Image
                    source={{
                      uri:
                        profile?.avatar_url ||
                        "https://ui-avatars.com/api/?name=" + firstName,
                    }}
                    style={{
                      width: 80,
                      height: 80,
                      borderRadius: 42,
                      marginTop: 10,
                      backgroundColor: "#333",
                      borderWidth: 1.3,
                      borderColor: "#E7CA66",
                      shadowColor: "#E7CA66",
                      shadowOpacity: 0.35,
                      shadowRadius: 6,
                    }}
                  />

                  <View
                    style={{
                      position: "absolute",
                      bottom: -2,
                      right: 6,
                      backgroundColor: "rgba(0,0,0,0.7)",
                      padding: 2,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.2)",
                    }}
                  >
                    <EyeIcon size={16} color="#E7CA66" />
                  </View>
                </WalkthroughableTouchable>
              </CopilotStep>
            </View>

            <CopilotStep
              text="Lihat paket sesi Anda (single & couple). Tekan untuk membuka detail dan booking."
              order={3}
              name="package-sessions-mini"
            >
              <WalkthroughableTouchable
                onPress={openPackageSessions}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: "rgba(231,202,102,0.06)",
                  borderWidth: 1,
                  marginTop: 8,
                  borderColor: "rgba(231,202,102,0.14)",
                  opacity: loadingPackages ? 0.75 : 1,
                }}
                accessibilityLabel="My package sessions"
              >
                {/* Left badge: total sessions */}
                <View
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: 44,
                    height: 38,
                    borderRadius: 10,
                    marginRight: 8,
                    backgroundColor: "rgba(231,202,102,0.12)",
                  }}
                >
                  {loadingPackages ? (
                    <SkeletonLoader width={20} height={18} borderRadius={4} />
                  ) : (
                    <Animated.View entering={FadeIn.duration(400)}>
                      <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 14 }}>
                        {totalSessions}
                      </Text>
                    </Animated.View>
                  )}
                  <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 10 }}>sesi</Text>
                </View>

                {/* Middle: text */}
                <View style={{ flex: 1, minWidth: 120 }}>
                  <Text className="text-white font-semibold text-[13px]">My Package Sessions</Text>
                  {loadingPackages ? (
                    <SkeletonLoader width={120} height={14} borderRadius={4} style={{ marginTop: 4 }} />
                  ) : (
                    <Animated.View entering={FadeIn.duration(400)}>
                      <Text className="text-white/60 text-[11px] mt-0.5">
                        {totalPackages === 0
                          ? "Belum ada paket aktif"
                          : `${totalPackages} paket aktif • ${totalSessions} sesi total`}
                      </Text>
                    </Animated.View>
                  )}
                </View>

                {/* chevron */}
                <ChevronRightIcon size={18} color="#B8860B" />
              </WalkthroughableTouchable>
            </CopilotStep>

            {/* CUSTOMER CODE */}
            {customerCode && (
              <Text className="text-white/60 text-[11px] mt-4">
                Your Customer ID:{" "}
                <Text className="text-[#E7CA66] font-semibold">
                  {customerCode}
                </Text>
              </Text>
            )}
          </Animated.View>

          {/* ============ Search Bar ============ */}
          <Animated.View
            entering={FadeInDown.delay(200).duration(600)}
            className="mt-3"
          >
            <View
              style={{
                backgroundColor: "rgba(255,255,255,0.06)",
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.08)",
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <TextInput
                className="flex-1 text-white"
                placeholder="Search coach or category..."
                placeholderTextColor="#888"
                value={search}
                onChangeText={handleSearchChange}
                onSubmitEditing={handleSearchSubmit}
                returnKeyType="search"
                autoCapitalize="none"
              />

              <CopilotStep
                text="Ini adalah filter jenis kategori pelatihan. Didalam jenis kategori tersebut dapat melihat banyak kategori pelatihan yang dapat anda lihat"
                order={4} // ⚠ sesuaikan urutannya dengan flow copilot kamu
                name="step-category-filter"
              >
                <WalkthroughableTouchable>
                  <TouchableOpacity
                    onPress={() => setShowCategories(!showCategories)}
                  >
                    <AdjustmentsHorizontalIcon
                      size={20}
                      color={showCategories ? "#E7CA66" : "#777"}
                    />
                  </TouchableOpacity>
                </WalkthroughableTouchable>
              </CopilotStep>

              <TouchableOpacity onPress={handleSearchSubmit} className="ml-3">
                <MagnifyingGlassIcon size={20} color="#E7CA66" />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>

        <ScrollView
          className="flex-1 px-5 pt-0"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 140 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#E7CA66"
              colors={["#E7CA66"]}
            />
          }
        >

          {/* ======================================================
              CATEGORY TYPE — Premium Tabs
          ======================================================= */}
          {showCategories && (
            <Animated.View
              entering={FadeInDown.delay(150).duration(500)}
              exiting={FadeOutUp.duration(300)}
              className="mt-5 bg-[#1C1B1B] rounded-2xl border border-[#E7CA66]/10 overflow-hidden"
            >
              {loadingCategories ? (
                <Text className="text-gray-400 text-xs p-4">Loading categories…</Text>
              ) : (
                <ScrollView
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  style={{
                    maxHeight: groups.length > 5 ? 5 * 58 : undefined, // 5 row max (58px/row)
                  }}
                >
                  {groups.map((group) => {
                    const isActive = activeGroup?.id === group.id;
                    return (
                      <TouchableOpacity
                        key={group.id}
                        onPress={() => {
                          setSelectedMainCategory(group.id);
                          setSelectedCategory(null);
                        }}
                        activeOpacity={0.85}
                        className="border-b border-white/5"
                      >
                        <LinearGradient
                          colors={
                            isActive ? ["#E7CA66", "#C8982A"] : ["#262626", "#1A1A1A"]
                          }
                          style={{
                            paddingVertical: 15,
                            paddingHorizontal: 18,
                            justifyContent: "center",
                          }}
                        >
                          <Text
                            className={`text-sm ${isActive
                              ? "text-black font-semibold"
                              : "text-white font-medium"
                              }`}
                          >
                            {group.name}
                          </Text>

                          {isActive && (
                            <Text
                              className="text-[11px] text-black/70 mt-1"
                              numberOfLines={1}
                            >
                              Tap lagi untuk melihat sub-kategori
                            </Text>
                          )}
                        </LinearGradient>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </Animated.View>
          )}


          {/* ======================================================
              SUB CATEGORIES — Modern Showcase
          ======================================================= */}
          {!loadingCategories && activeGroup && (
            <Animated.View
              entering={FadeInDown.delay(250).duration(600)}
              className="mt-6"
            >
              <Text className="text-white text-xl font-semibold mb-4">
                {activeGroup.name}
              </Text>

              <CopilotStep
                text="Di sini kamu dapat melihat daftar kategori pelatihan. Pilih salah satu untuk melihat detail pelatihannya dan melakukan booking sesi."
                order={5} // ⚠ sesuaikan dengan urutan kamu
                name="step-training-categories"
              >
                <WalkthroughableTouchable>
                  {activeGroup.categories.length === 0 ? (
                    <Text className="text-gray-500 text-sm">
                      Belum ada kategori pada grup ini.
                    </Text>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{
                        paddingRight: 20,
                        paddingLeft: 4,
                      }}
                    >
                      {activeGroup.categories.map((cat) => {
                        const isActive = selectedCategory === cat.id;

                        return (
                          <TouchableOpacity
                            key={cat.id}
                            onPress={() =>
                              handleSelectCategory(cat.id, cat.name)
                            }
                            className="mr-4"
                            activeOpacity={0.9}
                          >
                            <View className="items-center">
                              <View className="relative">
                                <Image
                                  source={{
                                    uri:
                                      cat.image_url ||
                                      "https://images.unsplash.com/photo-1554284126-aa88f22d8b74",
                                  }}
                                  className="rounded-2xl"
                                  style={{
                                    width: SCREEN_WIDTH * 0.24,
                                    height: SCREEN_WIDTH * 0.24,
                                    backgroundColor: "#222",
                                  }}
                                />

                                {isActive && (
                                  <View
                                    className="absolute inset-0 rounded-2xl"
                                    style={{
                                      borderWidth: 2,
                                      borderColor: "#E7CA66",
                                      backgroundColor: "rgba(0,0,0,0.3)",
                                    }}
                                  />
                                )}
                              </View>

                              <LinearGradient
                                colors={["#F7D35B", "#C79A27"]}
                                style={{
                                  marginTop: 10,
                                  paddingHorizontal: 18,
                                  paddingVertical: 5,
                                  borderRadius: 999,
                                }}
                              >
                                <Text className="text-black font-semibold text-sm">
                                  {cat.name}
                                </Text>
                              </LinearGradient>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}
                </WalkthroughableTouchable>
              </CopilotStep>
            </Animated.View>
          )}
          {/* ======================================================
              BANNER SLIDER — Auto-sliding Carousel
          ======================================================= */}
          <BannerSlider />
          {/* ======================================================
              BEST COACH — Hero Highlight Card
          ======================================================= */}
          <Animated.View
            entering={FadeInDown.delay(290).duration(650)}
            className="mt-10"
          >
            <Text className="text-white text-xl font-semibold mb-4">
              Best Coach of the Week 🌟
            </Text>

            {bestCoachOfWeek ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() =>
                  router.push({
                    pathname: "/customer/trainer",
                    params: { search: bestCoachOfWeek.name },
                  })
                }
                style={{
                  backgroundColor: "rgba(255,255,255,0.04)",
                  borderRadius: 26,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.06)",
                }}
              >
                <View className="flex-row items-center p-5">
                  <Image
                    source={{
                      uri: bestCoachOfWeek.avatar_url || undefined,
                    }}
                    className="w-20 h-20 rounded-full bg-[#222] mr-5"
                  />

                  <View className="flex-1">
                    <Text className="text-white font-bold text-lg">
                      {bestCoachOfWeek.name}
                    </Text>

                    <View className="flex-row mt-1 items-center">
                      <StarIcon size={18} color="#FFD700" />
                      <Text className="text-yellow-400 ml-1">
                        {bestCoachOfWeek.rating.toFixed(1)}
                      </Text>

                      <Text className="text-gray-500 ml-2 text-xs">
                        {bestCoachOfWeek.total_approved_services} verified
                        services
                      </Text>
                    </View>

                    {bestCoachOfWeek.min_price && (
                      <Text className="text-gray-300 text-xs mt-2">
                        Starting from Rp{" "}
                        {bestCoachOfWeek.min_price.toLocaleString("id-ID")}
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ) : (
              <Text className="text-gray-500 text-sm">
                Belum ada coach minggu ini.
              </Text>
            )}
          </Animated.View>

          {/* ======================================================
              POPULAR VIDEO — Fresh Grid Style
          ======================================================= */}
          <Animated.View
            entering={FadeInDown.delay(320).duration(700)}
            className="mt-8"
          >
            <Text className="text-white text-xl font-semibold mb-4">
              Popular Trainer Videos 🎥
            </Text>

            <View className="flex-row flex-wrap justify-between">
              {filteredVideos.map((video) => (
                <TouchableOpacity
                  key={video.id}
                  activeOpacity={0.8}
                  onPress={() => setShowComingSoon(true)}
                  className="rounded-3xl mb-5 overflow-hidden"
                  style={{
                    width: CARD_WIDTH,
                    backgroundColor: "rgba(255,255,255,0.05)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.08)",
                  }}
                >
                  <View
                    key={video.id}
                    className="rounded-3xl mb-5 overflow-hidden"
                    style={{
                      width: CARD_WIDTH,
                      backgroundColor: "rgba(255,255,255,0.05)",
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.08)",
                    }}
                  >
                    <Image
                      source={{ uri: video.image }}
                      style={{ width: "100%", height: CARD_WIDTH * 0.7 }}
                    />

                    <View className="p-3">
                      <Text className="text-white font-semibold text-base">
                        {video.name}
                      </Text>
                      <Text className="text-yellow-500 text-sm mt-1">
                        {video.role}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          {/* ======================================================
              SUPPORT & CONNECT — Website + Instagram
          ======================================================= */}
          <SupportSection onOpenTNC={handleOpenTNC} />
        </ScrollView>
        {showComingSoon && (
          <Animated.View
            entering={FadeIn.duration(250)}
            exiting={FadeOut.duration(200)}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.65)",
              justifyContent: "center",
              alignItems: "center",
              paddingHorizontal: 20,
              zIndex: 99,
            }}
          >
            {/* MODAL CARD */}
            <Animated.View
              entering={FadeInDown.duration(350)}
              style={{
                width: "92%",
                maxHeight: "78%",
                backgroundColor: "#0D0D0D",
                paddingVertical: 20,
                paddingHorizontal: 18,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.08)",
                shadowColor: "#000",
                shadowOpacity: 0.4,
                shadowRadius: 14,
              }}
            // className="bg-gradient-to-t from-[#000000] via-[#1C1B1B] to-[#0D0D0D]"
            >
              {/* HEADER */}
              <Text className="text-center text-[#E7CA66] font-extrabold text-2xl tracking-wide mb-2">
                COMING SOON
              </Text>

              <Text className="text-center text-gray-300 text-sm mb-4">
                Exclusive premium video training is on the way.
              </Text>
              <ScrollView
                showsVerticalScrollIndicator={false}
                style={{ marginTop: 10 }}
                contentContainerStyle={{
                  paddingBottom: 20,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                  }}
                >
                  {filteredVideos.map((v) => (
                    <View
                      key={v.id}
                      style={{
                        width: "48%",
                        backgroundColor: "rgba(255,255,255,0.06)",
                        marginBottom: 14,
                        borderRadius: 16,
                        overflow: "hidden",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.08)",
                      }}
                    >
                      {/* THUMBNAIL + LOCK */}
                      <View style={{ position: "relative" }}>
                        <Image
                          source={{ uri: v.image }}
                          style={{
                            width: "100%",
                            height: 120,
                            opacity: 0.5,
                          }}
                        />

                        {/* LOCK ICON */}
                        <View
                          style={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: 0,
                            right: 0,
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          <LockClosedIcon size={32} color="white" />
                        </View>
                      </View>

                      {/* CONTENT */}
                      <View style={{ padding: 10 }}>
                        <Text
                          className="text-white font-semibold text-[13px]"
                          numberOfLines={2}
                        >
                          {v.name}
                        </Text>

                        <View className="flex-column items-center mt-2 space-x-2">
                          <View className="flex-row items-center mb-2">
                            <ClockIcon size={14} color="#E7CA66" />
                            <Text className="text-gray-300 text-[11px] ml-1">
                              {"45 Minutes"}
                            </Text>
                          </View>

                          <View className="flex-row items-center">
                            <UserGroupIcon size={14} color="#E7CA66" />
                            <Text className="text-gray-300 text-[11px] ml-1">
                              {"5 Exercises"}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>

              {/* CLOSE BUTTON */}
              <TouchableOpacity
                onPress={() => setShowComingSoon(false)}
                activeOpacity={0.8}
                style={{
                  marginTop: 10,
                  backgroundColor: "rgba(255,255,255,0.08)",
                  paddingVertical: 10,
                  borderRadius: 14,
                }}
              >
                <Text className="text-center text-white font-semibold">
                  Close
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        )}

        {/* NAVBAR */}
        <View className="absolute bottom-2 left-0 right-0">
          <Navbar />
        </View>

        {/* TUTORIAL OVERLAY */}
        {showTutorial && (
          <TutorialOverlay onComplete={handleTutorialComplete} />
        )}

        {/* TNC MODAL */}
        <TNCModal
          visible={showTNC}
          type={tncType}
          onClose={() => setShowTNC(false)}
        />
      </SafeAreaView>
    </LinearGradient>
  );
};
export default HomeScreen;
