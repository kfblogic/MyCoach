// customer/coach/index.tsx
import React, { useEffect, useMemo, useState } from "react";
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
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon, MagnifyingGlassIcon, UserIcon, UsersIcon, UserGroupIcon, BuildingOfficeIcon } from "react-native-heroicons/solid";
import { Navbar } from "@ui/Navbar";
import { router, useLocalSearchParams } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import { useTrainerRealtime } from "@hooks/trainer/useTrainerRealtime";
import { useCustomerLocations } from "@hooks/customer/useCustomerLocations";

const BOOKING_MODES = [
  { key: "single", title: "Single", min: 1, max: 1 },
  { key: "couple", title: "Couple", min: 1, max: 2 },
  { key: "group", title: "Group", min: 3, max: 5 },
  { key: "corporate", title: "Corporate", min: 5, max: 10 },
];

const SESSION_PACKAGES = [5, 10, 15, 20, 30];

type BookingModeKey = "single" | "couple" | "group" | "corporate";
const DEMO_PACKAGE_COACHES: any[] = [
  {
    id: "demo_pkg_1",
    name: "Nadia Arum",
    avatar_url: "https://i.pravatar.cc/150?img=32",
    rating: 4.9,
    min_price: 175000,
    categories: [{ name: "Strength" }, { name: "Mobility" }],
    booking_types: ["single", "couple"],
    // 🔥 penting: salah satu key yang dicek coachHasSessionPackage
    session_packages: [5, 10, 20],
  },
  {
    id: "demo_pkg_2",
    name: "Raka Setiawan",
    avatar_url: "https://i.pravatar.cc/150?img=59",
    rating: 4.8,
    min_price: 200000,
    categories: [{ name: "HIIT" }, { name: "Fat Loss" }],
    booking_types: ["single", "couple", "group"],
    session_packages: [10, 15, 30],
  },
  {
    id: "demo_pkg_3",
    name: "Dewi Larasati",
    avatar_url: "https://i.pravatar.cc/150?img=45",
    rating: 4.7,
    min_price: 150000,
    categories: [{ name: "Yoga" }, { name: "Pilates" }],
    booking_types: ["single"],
    // contoh bentuk object (juga didukung oleh coachHasSessionPackage)
    session_packages: [{ sessions: 5 }, { sessions: 10 }, { sessions: 20 }],
  },
];
export default function ListCoach() {
  const params = useLocalSearchParams<{
    categoryId?: string;
    category?: string;
    search?: string;
  }>();
  const insets = useSafeAreaInsets();
  const NAVBAR_HEIGHT = 0;

  // extra spacing biar enak
  const bottomSpace = NAVBAR_HEIGHT + insets.bottom + 16;
  const [localSearch, setLocalSearch] = useState(params.search ?? "");
  const [bookingMode, setBookingMode] = useState<BookingModeKey>("single");
  const [sessionFilterEnabled, setSessionFilterEnabled] = useState(false);
  const [selectedSessionPackage, setSelectedSessionPackage] = useState<number | null>(null);

  const { defaultAddress } = useCustomerLocations();

  const { coaches, loading } = useTrainerRealtime({
    categoryId: params.categoryId as string | undefined,
    categoryName: params.category as string | undefined,
    search: (params.search as string | undefined) ?? "",
    centerLocation: defaultAddress
      ? {
        latitude: defaultAddress.raw.latitude,
        longitude: defaultAddress.raw.longitude,
      }
      : undefined,
    maxDistanceKm: defaultAddress ? 15 : undefined,
  });

  const handleSearchChange = (text: string) => {
    setLocalSearch(text);
    router.setParams({
      ...params,
      search: text || undefined,
    });
  };

  const window = useWindowDimensions();
  const isSmallDevice = window.width < 360;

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

  const coachesWithDemo = useMemo(() => {
    const base = Array.isArray(coaches) ? coaches : [];

    // anti duplikat ID
    const existingIds = new Set(base.map((c: any) => String(c?.id)));

    // kalau mau DEMO hanya muncul saat data kosong, pakai:
    // if (base.length > 0) return base;

    const demo = DEMO_PACKAGE_COACHES.filter((d) => !existingIds.has(String(d.id)));

    return [...base, ...demo];
  }, [coaches]);
  const filteredCoaches = React.useMemo(() => {
    const modeKey = bookingMode;

    let list = coachesWithDemo.filter((c: any) => {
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
        list = list.filter((coach: any) =>
          SESSION_PACKAGES.some((pkg) => coachHasSessionPackage(coach, pkg))
        );
      }
    }

    list = [...list].sort((a: any, b: any) => {
      const aP = a.min_price ?? Number.MAX_SAFE_INTEGER;
      const bP = b.min_price ?? Number.MAX_SAFE_INTEGER;
      return aP - bP;
    });

    return list;
  }, [coachesWithDemo, bookingMode, sessionFilterEnabled, selectedSessionPackage]);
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
  const coachId = String(coach?.id ?? "");

  // Mode non single/couple tetap ke flow invite-members
  if (bookingMode !== "single" && bookingMode !== "couple") {
    router.push({
      pathname: "/customer/booking/invite-members",
      params: { coachId, mode: bookingMode },
    });
    return;
  }

  // ✅ Jika filter paket sesi aktif => langsung ke halaman beli paket
  if (sessionFilterEnabled) {
    router.push({
      // kalau route kamu adalah "/booking/package", ganti string ini
      pathname: "/customer/booking/package",
      params: {
        coachId,
        mode: "single", // beli paket biasanya untuk personal (single)
        serviceCategoryId: params.categoryId,
        serviceCategoryName: params.category,
        selectedPackage: selectedSessionPackage ? String(selectedSessionPackage) : undefined,
        demoCoach: buildDemoCoachParam(coach),
      },
    });
    return;
  }

  // Default behaviour lama
  if (bookingMode === "single") {
    router.push({
      pathname: "/customer/trainer/detail",
      params: { id: coachId },
    });
    return;
  }

  // bookingMode couple tapi filter tidak aktif => tetap invite-members
  router.push({
    pathname: "/customer/booking/invite-members",
    params: { coachId, mode: bookingMode },
  });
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
  const buildDemoCoachParam = (coach: any) => {
    const coachId = String(coach?.id ?? "");
    if (!coachId.startsWith("demo_pkg_")) return undefined;

    return JSON.stringify({
      id: coachId,
      name: coach?.name ?? "Demo Coach",
      avatar_url: coach?.avatar_url ?? null,
      rating: coach?.rating ?? 4.8,
      category_label: Array.isArray(coach?.categories)
        ? coach.categories.map((c: any) => c?.name).filter(Boolean).join(" • ")
        : "Personal Coach",
      base_price: coach?.min_price ?? 175000,
      price_per_session: coach?.min_price ?? 175000,
      session_packages:
        coach?.session_packages ??
        coach?.packages ??
        coach?.package_sessions ??
        coach?.available_packages ??
        [],
    });
  };

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      style={{ flex: 1 }}
    >
      <View className="flex-1 px-4 pt-32" style={{ position: "relative" }}>
        <HeaderActions
          backTo="/customer"
          showChatDot={true}
          onPressChat={() => router.push("/customer/message/CustomerChatList")}
        />

        {/* TITLE */}
        <Text className="text-white text-xl font-semibold mb-3 tracking-wide mt-3">
          {params.category
            ? `Coach ${params.category} (≤15 km)`
            : defaultAddress
              ? "Coach dekat kamu (≤15 km)"
              : "Semua Coach"}
        </Text>

        <View className="flex-row items-center bg-[#2A2A2A] rounded-2xl border border-gray-700 mb-4">
          <TextInput
            value={localSearch}
            onChangeText={handleSearchChange}
            placeholder="Cari coach..."
            placeholderTextColor="#8C8C8C"
            className="flex-1 text-white px-5 py-3"
          />
          <View className="px-4">
            <MagnifyingGlassIcon size={20} color="#F8D64E" />
          </View>
        </View>

        <View className="mt-2 mb-4">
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
                      className="mr-2 rounded-full border border-white/10 bg-white/5 px-3 py-2"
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


        {/* LIST COACH */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          className="flex-1"
          contentContainerStyle={{ paddingBottom: bottomSpace }}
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

                className="rounded-3xl mb-5 bg-[#1C1C1E]"
                style={{
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.08)",
                  shadowColor: "#F8D64E",
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.15,
                  shadowRadius: 12,
                  elevation: 6,
                }}
              >
                <View className="flex-row items-center p-4">
                  <Image
                    source={{ uri: coach.avatar_url || undefined }}
                    className="w-20 h-20 rounded-full mr-4 bg-[#222]"
                  />

                  <View className="flex-1">
                    <Text className="text-white font-semibold text-lg">{coach.name}</Text>

                    <Text className="text-gray-400 text-xs mt-1" numberOfLines={1}>
                      {coach.categories?.map((c: any) => c.name).join(" • ")}
                    </Text>

                    <View className="flex-row items-center mt-1">
                      <StarIcon color="#FFD700" size={16} />
                      <Text className="text-gray-300 ml-1 text-sm">
                        {coach.rating?.toFixed(1) ?? "4.8"}
                      </Text>
                    </View>

                    {coach.min_price && (
                      <Text className="text-yellow-400 text-xs mt-1">
                        Start from Rp {coach.min_price.toLocaleString("id-ID")}
                      </Text>
                    )}

                    {SESSION_PACKAGES.some((pkg) => coachHasSessionPackage(coach, pkg)) && (
                      <Text className="text-gray-300 text-xs mt-2">
                        Memiliki paket:{" "}
                        {SESSION_PACKAGES.filter((pkg) => coachHasSessionPackage(coach, pkg)).join(", ")}{" "}
                        sesi
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
        </ScrollView>

        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 50,
            elevation: 50, // penting di Android biar naik ke atas
          }}
        >
          <Navbar />
        </View>


      </View>
    </LinearGradient>
  );
}
