// customer/coach/index.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  useWindowDimensions,
  Modal,
  Pressable,
  Animated,
  Easing,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  SingleIcon as UserIcon,
  DoubleIcon as UsersIcon,
  GroupIcon as UserGroupIcon,
  CorporateIcon as BuildingOfficeIcon,
  MoreIcon as AdjustmentsHorizontalIcon,
  MoreSportsIcon,
  CrossIcon,
  ChevronRightIcon,
  InfoIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { CategoryIcon, getCategoryAccent } from "@lib/icons/categoryIcon";
import { router, useLocalSearchParams } from "expo-router";
import { svgIcon } from "@lib/icons";
import BackSvg from "@icons/back.svg";
import ChatSvg from "@icons/chat.svg";
import SearchSvg from "@icons/search.svg";
import StarSvg from "@icons/star.svg";
import VerifiedSvg from "@icons/verified.svg";
import LocationSvg from "@icons/location.svg";
import PackageSessionSvg from "@icons/package-session.svg";

// Ikon Figma (assets/icons) — bukan padanan heroicons.
const BackIcon = svgIcon(BackSvg);
const ChatIcon = svgIcon(ChatSvg);
const MagnifyingGlassIcon = svgIcon(SearchSvg);
const StarIcon = svgIcon(StarSvg);
const CheckBadgeIcon = svgIcon(VerifiedSvg);
const MapPinIcon = svgIcon(LocationSvg);
const PackageSessionIcon = svgIcon(PackageSessionSvg);
import VideoCard from "@components/customer/VideoCard";
import { useCoachVideoFeed } from "@hooks/customer/useCoachVideos";
import { useTrainerRealtime } from "@hooks/trainer/useTrainerRealtime";
import { useMaxTrainerDistance } from "@hooks/customer/useMaxTrainerDistance";
import { useWorkoutLocation } from "@hooks/customer/useWorkoutLocation";

const BOOKING_MODES = [
  { key: "single", title: "Single", min: 1, max: 1 },
  { key: "couple", title: "Couple", min: 1, max: 2 },
  { key: "group", title: "Group", min: 3, max: 5 },
  { key: "corporate", title: "Corporate", min: 5, max: 10 },
];

const SESSION_PACKAGES = [5, 10, 15, 20, 30];

type BookingModeKey = "single" | "couple" | "group" | "corporate";

type CategoryPick = { id: string; name: string; startFrom?: number | null };


function CategoryPickerModal(props: {
  visible: boolean;
  coachName: string;
  categories: CategoryPick[];
  onClose: () => void;
  onPick: (cat: CategoryPick) => void;
}) {
  const { visible, coachName, categories, onClose, onPick } = props;

  const anim = useRef(new Animated.Value(0)).current; // 0..1

  useEffect(() => {
    if (visible) {
      Animated.timing(anim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      anim.setValue(0);
    }
  }, [visible, anim]);

  const backdropOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.6],
  });

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [40, 0],
  });

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      {/* Backdrop */}
      <Pressable onPress={onClose} style={{ flex: 1 }}>
        <Animated.View
          style={{
            flex: 1,
            backgroundColor: "#000",
            opacity: backdropOpacity,
          }}
        />
      </Pressable>

      {/* Sheet */}
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          transform: [{ translateY }],
        }}
      >
        <View className="rounded-t-[28px] bg-[#0F0F10] border border-white/10 overflow-hidden">
          {/* Handle */}
          <View className="items-center pt-3">
            <View className="w-12 h-1.5 rounded-full bg-white/10" />
          </View>

          {/* Header */}
          <View className="px-5 pt-4 pb-3 flex-row items-start">
            <View className="w-11 h-11 rounded-2xl bg-[#E7CA66]/15 border border-[#E7CA66]/25 items-center justify-center mr-3">
              <MoreSportsIcon size={18} color="#E7CA66" />
            </View>

            <View style={{ flex: 1 }}>
              <Text className="text-white text-[16px] font-semibold">
                Pilih Kategori Layanan
              </Text>
              <Text className="text-gray-400 text-[11px] mt-1">
                {coachName} memiliki beberapa kategori. Pilih dulu kategori yang kamu mau.
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.8}
              className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 items-center justify-center"
            >
              <CrossIcon size={18} color="#E5E7EB" />
            </TouchableOpacity>
          </View>

          {/* List */}
          <ScrollView
            style={{ maxHeight: 420 }}
            contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
          >
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                activeOpacity={0.9}
                onPress={() => onPick(cat)}
                className="mb-3 rounded-2xl bg-[#141414] border border-white/10 overflow-hidden"
                style={{
                  shadowColor: "#E7CA66",
                  shadowOpacity: 0.08,
                  shadowRadius: 10,
                  elevation: 2,
                }}
              >
                <View className="px-4 py-4 flex-row items-center">
                  <View className="w-10 h-10 rounded-2xl bg-[#E7CA66]/15 border border-[#E7CA66]/25 items-center justify-center mr-3">
                    <Text className="text-[#E7CA66] font-bold">
                      {(cat.name?.trim()?.[0] ?? "C").toUpperCase()}
                    </Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text className="text-white font-semibold text-[14px]" numberOfLines={1}>
                      {cat.name}
                    </Text>

                    {typeof cat.startFrom === "number" ? (
                      <Text className="text-[#F8D64E] text-[11px] mt-0.5 font-semibold">
                        Start from Rp {cat.startFrom.toLocaleString("id-ID")}
                      </Text>
                    ) : (
                      <Text className="text-gray-500 text-[11px] mt-0.5">
                        Tap untuk pilih kategori ini
                      </Text>
                    )}
                  </View>


                  <View className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 items-center justify-center">
                    <ChevronRightIcon size={18} color="#E7CA66" />
                  </View>
                </View>
              </TouchableOpacity>
            ))}

            {/* Footer hint */}
            <View className="mt-1 p-3 rounded-2xl bg-white/5 border border-white/10">
              <View className="flex-row items-start">
                <View className="w-8 h-8 rounded-xl bg-[#E7CA66]/15 border border-[#E7CA66]/25 items-center justify-center mr-3 mt-0.5">
                  <InfoIcon size={16} color="#E7CA66" />
                </View>
                <Text className="text-gray-300 text-[11px] leading-4" style={{ flex: 1 }}>
                  Kategori yang kamu pilih akan dipakai untuk proses berikutnya (lihat detail / beli paket / booking).
                </Text>
              </View>
            </View>
          </ScrollView>

          {/* Bottom actions */}
          <View className="px-5 pb-5 pt-2">
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.9}
              className="rounded-full bg-[#1B1B1B] border border-white/10 py-3 items-center"
            >
              <Text className="text-gray-200 font-semibold">Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    </Modal>
  );
}


export default function ListCoach() {
  const params = useLocalSearchParams<{
    categoryId?: string;
    category?: string;
    search?: string;
    workoutLat?: string;
    workoutLon?: string;
    workoutName?: string;
    packageMode?: string;
  }>();
  const insets = useSafeAreaInsets();
  const NAVBAR_HEIGHT = 0;

  // extra spacing biar enak
  const bottomSpace = NAVBAR_HEIGHT + insets.bottom + 16;
  const [localSearch, setLocalSearch] = useState(params.search ?? "");
  const [bookingMode, setBookingMode] = useState<BookingModeKey>("single");
  // `packageMode=1` dipakai layar "Package Sessions" supaya masuk ke sini
  // langsung dalam mode beli paket — tanpa itu user harus menemukan sendiri
  // toggle paket yang tersembunyi di balik ikon filter.
  const [sessionFilterEnabled, setSessionFilterEnabled] = useState(
    String(params.packageMode ?? "") === "1"
  );
  const [selectedSessionPackage, setSelectedSessionPackage] = useState<number | null>(null);

  const [filtersOpen, setFiltersOpen] = useState(false);
  // Tab hasil pencarian: daftar coach atau daftar video (Figma Search Result).
  const [resultTab, setResultTab] = useState<"coach" | "videos">("coach");
  const { videos: resultVideos, loading: videoFeedLoading } = useCoachVideoFeed({
    search: localSearch,
    categoryId: params.categoryId ? String(params.categoryId) : null,
    limit: 30,
  });
  const [catModalVisible, setCatModalVisible] = useState(false);
  const [catModalCoach, setCatModalCoach] = useState<any | null>(null);
  const [catModalCats, setCatModalCats] = useState<CategoryPick[]>([]);

  const openCategoryModal = (coach: any) => {
    const cats = Array.isArray(coach?.categories) ? coach.categories : [];
    const priceMap = (coach?.category_min_prices ?? {}) as Record<string, number | null>;

    setCatModalCoach(coach);
    setCatModalCats(
      cats
        .filter((c: any) => c?.id && c?.name)
        .map((c: any) => {
          const id = String(c.id);
          return {
            id,
            name: String(c.name),
            startFrom: typeof priceMap[id] === "number" ? priceMap[id] : null,
          };
        })
        // optional: sort by cheapest first
        .sort((a: { startFrom: any; }, b: { startFrom: any; }) => {
          const ap = typeof a.startFrom === "number" ? a.startFrom : Number.POSITIVE_INFINITY;
          const bp = typeof b.startFrom === "number" ? b.startFrom : Number.POSITIVE_INFINITY;
          return ap - bp;
        })
    );

    setCatModalVisible(true);
  };

  const closeCategoryModal = () => {
    setCatModalVisible(false);
    setCatModalCoach(null);
    setCatModalCats([]);
  };

  // satu pintu untuk lanjut navigasi dengan category terpilih
  const proceedSelectCoach = (coach: any, pickedCategory?: CategoryPick | null) => {
    const coachId = String(coach?.id ?? "");

    const serviceCategoryId = pickedCategory?.id ?? (params.categoryId ? String(params.categoryId) : undefined);
    const serviceCategoryName = pickedCategory?.name ?? (params.category ? String(params.category) : undefined);

    // Mode non single/couple tetap ke flow invite-members
    if (bookingMode !== "single" && bookingMode !== "couple") {
      router.push({
        pathname: "/customer/booking/invite-members",
        params: {
          coachId,
          mode: bookingMode,
          serviceCategoryId,
          serviceCategoryName,
        },
      });
      return;
    }

    // Filter paket aktif => Checkout dengan mode paket. Figma menaruh pilihan
    // tier paket di dalam Checkout (Checkout-1.png), bukan layar beli terpisah.
    if (sessionFilterEnabled) {
      router.push({
        pathname: "/customer/booking",
        params: {
          coachId,
          mode: bookingMode, // single / couple
          serviceCategoryId,
          serviceCategoryName,
          packageBuy: "1",
          selectedPackage: selectedSessionPackage ? String(selectedSessionPackage) : undefined,
        },
      });
      return;
    }

    // Default behaviour
    if (bookingMode === "single") {
      router.push({
        pathname: "/customer/trainer/detail",
        params: {
          id: coachId,
          serviceCategoryId,
          serviceCategoryName,
        },
      });
      return;
    }

    // couple tapi filter tidak aktif => invite-members
    router.push({
      pathname: "/customer/booking/invite-members",
      params: {
        coachId,
        mode: bookingMode,
        serviceCategoryId,
        serviceCategoryName,
      },
    });
  };


  const { location: workoutLoc } = useWorkoutLocation();

  // Params dari gym hub override AsyncStorage jika tersedia
  const centerLocation = React.useMemo(() => {
    const lat = params.workoutLat ? parseFloat(params.workoutLat) : NaN;
    const lon = params.workoutLon ? parseFloat(params.workoutLon) : NaN;
    if (!isNaN(lat) && !isNaN(lon)) return { latitude: lat, longitude: lon };
    if (workoutLoc) return { latitude: workoutLoc.latitude, longitude: workoutLoc.longitude };
    return undefined;
  }, [params.workoutLat, params.workoutLon, workoutLoc]);

  const maxDistanceKm = useMaxTrainerDistance();
  const { coaches, loading, reload } = useTrainerRealtime({
    categoryId: params.categoryId as string | undefined,
    categoryName: params.category as string | undefined,
    search: (params.search as string | undefined) ?? "",
    centerLocation,
    maxDistanceKm: centerLocation ? maxDistanceKm : undefined,
  });

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const handleSearchChange = (text: string) => {
    setLocalSearch(text);
    router.setParams({
      ...params,
      search: text || undefined,
    });
  };

  const window = useWindowDimensions();
  const isSmallDevice = window.width < 360;

  // Ambil semua ukuran paket yang benar-benar ditawarkan coach, apa pun
  // bentuk datanya (number / string / object).
  const coachSessionPackageSizes = (coach: any): number[] => {
    const keys = [
      "session_packages",
      "packages",
      "package_sessions",
      "available_packages",
      "session_counts",
      "packages_sessions",
    ];
    const out: number[] = [];
    for (const key of keys) {
      const arr = (coach as any)[key];
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (typeof item === "number") out.push(item);
        else if (typeof item === "string") {
          const n = parseInt(item.replace(/[^0-9]/g, ""), 10);
          if (!isNaN(n)) out.push(n);
        } else if (item && typeof item === "object") {
          const raw = item.sessions ?? item.count ?? item.qty ?? item.session_count;
          const n = typeof raw === "number" ? raw : parseInt(String(raw ?? "").replace(/[^0-9]/g, ""), 10);
          if (!isNaN(n)) out.push(n);
        }
      }
    }
    return Array.from(new Set(out));
  };

  // utility: safe check apakah coach menyediakan paket sesi tertentu
  const coachHasSessionPackage = (coach: any, pkg: number) => {
    // cek beberapa kemungkinan nama property dari backend tanpa mengubah backend
    const candidateKeys = [
      "session_packages",
      "packages",
      "package_sessions",
      "available_packages",
      "session_counts",
      "packages_sessions",
    ];

    for (const key of candidateKeys) {
      const arr = (coach as any)[key];
      if (!arr) continue;
      if (!Array.isArray(arr)) continue;

      // tiap elemen bisa berupa number atau object
      for (const item of arr) {
        if (typeof item === "number" && item === pkg) return true;
        if (typeof item === "string") {
          // kadang string "5" atau "5 sesi"
          const n = parseInt(item.replace(/[^0-9]/g, ""), 10);
          if (!isNaN(n) && n === pkg) return true;
        }
        if (typeof item === "object" && item !== null) {
          const possibleNumbers = [
            item.sessions,
            item.count,
            item.qty,
            item.session_count,
            item.sessions_count,
          ];
          for (const v of possibleNumbers) {
            if (typeof v === "number" && v === pkg) return true;
            if (typeof v === "string") {
              const n = parseInt(v.replace(/[^0-9]/g, ""), 10);
              if (!isNaN(n) && n === pkg) return true;
            }
          }
        }
      }
    }

    return false;
  };

  const filteredCoaches = React.useMemo(() => {
    const modeKey = bookingMode;
    let list = coaches.filter((c: any) => {
      const types = (c.booking_types ?? []).map((t: string) => t.toLowerCase());

      if (modeKey === "single") {
        if (!types.length) return true;
        return types.includes("single");
      }

      return types.includes(modeKey);
    });

    if (sessionFilterEnabled && (bookingMode === "single" || bookingMode === "couple")) {
      if (selectedSessionPackage !== null) {
        list = list.filter((coach: any) => coachHasSessionPackage(coach, selectedSessionPackage!));
      } else {
        // Tanpa ukuran paket terpilih, tampilkan coach yang menawarkan paket
        // APA PUN. Sebelumnya dicocokkan ke daftar tetap [5,10,15,20,30], jadi
        // coach yang menjual paket 4/8/12 sesi hilang dari daftar meski jelas
        // punya paket.
        list = list.filter((coach: any) => coachSessionPackageSizes(coach).length > 0);
      }
    }

    list = [...list].sort((a: any, b: any) => {
      const aP = a.min_price ?? Number.MAX_SAFE_INTEGER;
      const bP = b.min_price ?? Number.MAX_SAFE_INTEGER;
      return aP - bP;
    });
    return list;
  }, [coaches, bookingMode, sessionFilterEnabled, selectedSessionPackage]);
  useEffect(() => {
    if (bookingMode !== "single" && bookingMode !== "couple") {
      setSessionFilterEnabled(false);
      setSelectedSessionPackage(null);
    }
  }, [bookingMode]);
  /** ▼▼ Tambahkan Demo Coach Jika Mode ≠ Single ▼▼ */
  const finalCoachesBase = bookingMode === "single" ? filteredCoaches : [...filteredCoaches];

  const finalCoaches = [...finalCoachesBase].sort((a, b) => {
    const aP = a.min_price ?? Number.MAX_SAFE_INTEGER;
    const bP = b.min_price ?? Number.MAX_SAFE_INTEGER;
    return aP - bP;
  });

  const handleSelectCoach = (coach: any) => {
    const cats = Array.isArray(coach?.categories) ? coach.categories : [];
    const hasManyCats = cats.length > 1;

    const usingPackageFilter =
      sessionFilterEnabled && (bookingMode === "single" || bookingMode === "couple");

    // ✅ modal hanya muncul saat filter paket sesi ON
    // dan coach punya > 1 category, dan user belum mengunci params.categoryId
    if (usingPackageFilter && hasManyCats && !params.categoryId) {
      openCategoryModal(coach);
      return;
    }

    // ✅ kalau filter paket sesi ON tapi coach cuma punya 1 category
    // dan params.categoryId kosong -> auto pakai category itu (biar flow package-session tetap bawa category)
    if (usingPackageFilter && !params.categoryId && cats.length === 1) {
      proceedSelectCoach(coach, { id: String(cats[0].id), name: String(cats[0].name) });
      return;
    }

    // default
    proceedSelectCoach(coach, null);
  };




  const MODE_ICONS: Record<BookingModeKey, any> = {
    single: UserIcon,
    couple: UsersIcon,
    group: UserGroupIcon,
    corporate: BuildingOfficeIcon,
  };

  // handler untuk memilih paket (single-select)
  const selectPackage = (pkg: number) => {
    // jika sudah terpilih, unselect
    setSelectedSessionPackage((prev) => (prev === pkg ? null : pkg));
  };

  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={{ flex: 1 }}
    >
      <View style={{ flex: 1, paddingHorizontal: cw(4.3), paddingTop: insets.top + cw(2) }}>
        {/* Header Figma: back + search bar sebaris + tombol chat squircle */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(3), marginBottom: hp("2.4%") }}>
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <BackIcon size={cw(5.5)} color={C.textPrimary} />
          </TouchableOpacity>

          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: C.surface,
              borderRadius: cw(3.2),
              paddingHorizontal: cw(3.6),
            }}
          >
            <TextInput
              value={localSearch}
              onChangeText={handleSearchChange}
              placeholder="Search Coach"
              placeholderTextColor={C.placeholder}
              style={{ flex: 1, color: C.textPrimary, fontFamily: F.body, fontSize: cw(3.6), paddingVertical: cw(3) }}
            />
            <TouchableOpacity onPress={() => setFiltersOpen((v) => !v)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <AdjustmentsHorizontalIcon size={cw(4.8)} color={filtersOpen ? C.primary : C.textSecondary} />
            </TouchableOpacity>
            <View style={{ width: cw(2.6) }} />
            <MagnifyingGlassIcon size={cw(4.8)} color={C.primary} />
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push("/customer/message/CustomerChatList")}
            style={{
              width: cw(11.4),
              height: cw(11.4),
              borderRadius: 16,
              backgroundColor: C.surface,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChatIcon size={cw(5.4)} color={C.primary} />
          </TouchableOpacity>
        </View>

        {/* Chip kategori aktif */}
        {params.category ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2), marginBottom: hp("1.6%") }}>
            <CategoryIcon name={String(params.category)} size={cw(8)} />
            <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary }}>
              {String(params.category)}
            </Text>
          </View>
        ) : null}

        {/* Pill Coach | Videos — dua tab isi layar yang sama (Figma Search Result) */}
        <View style={{ flexDirection: "row", gap: cw(2.5), marginBottom: hp("1.6%") }}>
          {(["coach", "videos"] as const).map((key) => {
            const active = resultTab === key;
            return (
              <TouchableOpacity
                key={key}
                activeOpacity={0.85}
                onPress={() => setResultTab(key)}
                style={{
                  backgroundColor: active ? C.primarySurface : C.surface,
                  borderRadius: cw(2.5),
                  paddingHorizontal: cw(5),
                  paddingVertical: cw(2.2),
                }}
              >
                <Text
                  style={{
                    fontFamily: F.bodySemiBold,
                    fontSize: cw(3.3),
                    color: active ? C.primary : C.textSecondary,
                  }}
                >
                  {key === "coach" ? "Coach" : "Videos"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {!centerLocation && (
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/customer/location-picker", params: { returnTo: "/customer/trainer" } })}
            activeOpacity={0.85}
            className="flex-row items-center gap-2 bg-yellow-500/10 border border-yellow-500/30 rounded-2xl px-4 py-3 mb-3"
          >
            <Text className="text-yellow-400 font-bold text-xs flex-1">
              Set your gym location so coaches show up within range
            </Text>
            <Text className="text-yellow-400 font-bold text-xs">Set →</Text>
          </TouchableOpacity>
        )}

        <View className="mt-2 mb-4" style={{ display: filtersOpen ? "flex" : "none" }}>
          {/* BOOKING MODE CHIPS (compact) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 4, paddingRight: 12 }}
          >
            {BOOKING_MODES.map((mode) => {
              const key = mode.key as BookingModeKey;
              const selected = bookingMode === key;
              const IconComponent = MODE_ICONS[key];

              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => setBookingMode(key)}
                  activeOpacity={0.9}
                  className={`mr-2 flex-row items-center rounded-full border px-4 py-2 ${selected
                    ? "bg-[#F8D64E] border-[#F8D64E]"
                    : "bg-[#1E1E1F] border-[#2C2C2E]"
                    }`}
                  style={{
                    shadowColor: selected ? "#F8D64E" : "transparent",
                    shadowOpacity: selected ? 0.18 : 0,
                    shadowRadius: selected ? 8 : 0,
                    elevation: selected ? 2 : 0,
                    transform: [{ scale: selected ? 1.02 : 1 }],
                  }}
                >
                  <IconComponent
                    size={18}
                    color={selected ? "#000" : "#E5E7EB"}
                    style={{ marginRight: 8 }}
                  />

                  <Text
                    className={`${selected ? "text-black" : "text-gray-200"} font-semibold`}
                    style={{ fontSize: 13 }}
                  >
                    {mode.title}
                  </Text>

                  {!selected && (
                    <View className="ml-2 rounded-full bg-white/5 px-2 py-0.5 border border-white/10">
                      <Text className="text-[9px] text-gray-300">
                        ≤{mode.max} pax
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* SESSION PACKAGE FILTER (compact) */}
          {(bookingMode === "single" || bookingMode === "couple") && (
            <View className="mt-3 px-1">
              <View className="flex-row items-center justify-between">
                <View style={{ flex: 1 }}>
                  <Text className="text-gray-200 text-[13px] font-semibold">
                    Filter paket sesi
                  </Text>
                  <Text className="text-gray-500 text-[11px] mt-0.5">
                    Aktifkan untuk mencari coach yang menyediakan paket.
                  </Text>
                </View>

                <Switch
                  value={sessionFilterEnabled}
                  onValueChange={(v) => {
                    setSessionFilterEnabled(v);
                    if (!v) setSelectedSessionPackage(null);
                  }}
                  disabled={bookingMode !== "single" && bookingMode !== "couple"}
                />
              </View>

              {/* Paket chips — hanya tampil saat switch aktif */}
              {sessionFilterEnabled && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingTop: 10, paddingBottom: 2 }}
                >
                  {SESSION_PACKAGES.map((pkg) => {
                    const active = selectedSessionPackage === pkg;
                    return (
                      <TouchableOpacity
                        key={`pkg-${pkg}`}
                        onPress={() => {
                          if (!sessionFilterEnabled) return;
                          if (bookingMode !== "single" && bookingMode !== "couple") return;
                          selectPackage(pkg);
                        }}
                        activeOpacity={0.9}
                        className={`mr-2 rounded-full border px-4 py-2 ${active
                          ? "bg-[#F8D64E] border-[#F8D64E]"
                          : "bg-[#1E1E1F] border-[#2C2C2E]"
                          }`}
                        style={{
                          transform: [{ scale: active ? 1.02 : 1 }],
                          shadowColor: active ? "#F8D64E" : "transparent",
                          shadowOpacity: active ? 0.16 : 0,
                          shadowRadius: active ? 8 : 0,
                          elevation: active ? 2 : 0,
                        }}
                      >
                        <Text
                          className={`${active ? "text-black" : "text-gray-200"} font-semibold`}
                          style={{ fontSize: 12 }}
                        >
                          {pkg} sesi
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  {/* Clear selected (lebih minimal) */}
                  {selectedSessionPackage !== null && (
                    <TouchableOpacity
                      onPress={() => setSelectedSessionPackage(null)}
                      activeOpacity={0.9}
                      className="mr-2 rounded-full border bg-[#1E1E1F] border-[#2C2C2E] px-4 py-2"
                      style={{ flexDirection: "row", alignItems: "center" }}
                    >
                      <Text className="ml-2 text-[12px] text-gray-200 font-semibold">
                        Clear
                      </Text>
                    </TouchableOpacity>
                  )}
                </ScrollView>
              )}
            </View>
          )}
        </View>


        {/* LIST VIDEO (tab Videos) */}
        {resultTab === "videos" ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            className="flex-1"
            contentContainerStyle={{ paddingBottom: bottomSpace }}
          >
            {videoFeedLoading && resultVideos.length === 0 ? (
              <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>Loading…</Text>
            ) : resultVideos.length === 0 ? (
              <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textSecondary }}>
                No coach videos yet.
              </Text>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(3.2) }}>
                {resultVideos.map((video) => (
                  <VideoCard key={video.id} video={video} width={`${(100 - 4) / 2}%`} />
                ))}
              </View>
            )}
          </ScrollView>
        ) : (
          /* LIST COACH */
          <ScrollView
            showsVerticalScrollIndicator={false}
            className="flex-1"
            contentContainerStyle={{ paddingBottom: bottomSpace }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
          >
            {loading && (
              <Text className="text-gray-400 text-sm mb-2">Loading...</Text>
            )}

            {!loading && finalCoaches.length === 0 && (
              <Text className="text-gray-500 text-sm">Tidak ada coach.</Text>
            )}

            {!loading &&
              finalCoaches.map((coach) => (
                <TouchableOpacity
                  key={coach.id}
                  activeOpacity={0.85}
                  onPress={() => handleSelectCoach(coach)}
                  style={{
                    flexDirection: "row",
                    gap: cw(3.2),
                    backgroundColor: C.surface,
                    borderRadius: cw(3.2),
                    padding: cw(3.2),
                    marginBottom: hp("1.6%"),
                  }}
                >
                  <Image
                    source={{ uri: coach.avatar_url || undefined }}
                    style={{ width: cw(26), height: cw(26), borderRadius: cw(2.2), backgroundColor: C.surfaceAlt }}
                  />

                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.5) }}>
                      <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary }}>
                        {coach.name}
                      </Text>
                      <CheckBadgeIcon size={cw(4.2)} color={C.primary} />
                    </View>

                    <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(1.4) }}>
                      <StarIcon size={cw(3.4)} color={C.primary} />
                      <Text style={{ fontFamily: F.body, fontSize: cw(3.2), color: C.textPrimary, marginLeft: cw(1.2) }}>
                        {coach.rating ? coach.rating.toFixed(0) : "-"}
                        <Text style={{ color: C.textSecondary }}> ({coach.review_count})</Text>
                      </Text>
                      <Text style={{ flex: 1 }} />
                      {coach.min_price ? (
                        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary }}>
                          Start from Rp {coach.min_price.toLocaleString("id-ID")}
                        </Text>
                      ) : null}
                    </View>

                    <View style={{ flexDirection: "row", alignItems: "center", marginTop: cw(1.4) }}>
                      <MapPinIcon size={cw(3.4)} color={C.textSecondary} />
                      <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textSecondary, marginLeft: cw(1.2) }}>
                        {typeof coach.distanceKm === "number" ? `${coach.distanceKm.toFixed(1)} km` : "-"}
                      </Text>
                      <Text style={{ flex: 1 }} />
                      {coach.isOpenNow === false ? (
                        <View style={{ backgroundColor: C.errorSurface, borderRadius: cw(1.6), paddingHorizontal: cw(2), paddingVertical: cw(0.6) }}>
                          <Text style={{ fontFamily: F.body, fontSize: cw(2.6), color: C.error }}>Tutup Sekarang</Text>
                        </View>
                      ) : SESSION_PACKAGES.some((pkg) => coachHasSessionPackage(coach, pkg)) ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(1.2) }}>
                          <PackageSessionIcon size={cw(3.4)} color={C.primary} />
                          <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textPrimary }}>
                            Package Session
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Chip kategori berwarna — bisa digeser kalau lebih dari muat */}
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={{ marginTop: cw(2.2) }}
                      contentContainerStyle={{ gap: cw(1.8) }}
                    >
                      {(coach.categories ?? []).map((c: any) => {
                        const accent = getCategoryAccent(c.name);
                        return (
                          <View
                            key={c.id}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: cw(1.2),
                              backgroundColor: accent.surface,
                              borderRadius: cw(2),
                              paddingHorizontal: cw(2.4),
                              paddingVertical: cw(1.4),
                            }}
                          >
                            <CategoryIcon name={c.name} size={cw(3.8)} />
                            <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(2.9), color: accent.main }}>
                              {c.name}
                            </Text>
                          </View>
                        );
                      })}
                    </ScrollView>
                  </View>
                </TouchableOpacity>
              ))}
          </ScrollView>
        )}

        <CategoryPickerModal
          visible={catModalVisible}
          coachName={String(catModalCoach?.name ?? "Coach")}
          categories={catModalCats}
          onClose={closeCategoryModal}
          onPick={(cat) => {
            const coach = catModalCoach;
            closeCategoryModal();
            if (coach) proceedSelectCoach(coach, cat);
          }}
        />

      </View>
    </LinearGradient>
  );
}
