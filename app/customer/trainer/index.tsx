// customer/coach/index.tsx
import React, { useEffect, useState } from "react";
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

export default function ListCoach() {
  const params = useLocalSearchParams<{
    categoryId?: string;
    category?: string;
    search?: string;
  }>();

  const [localSearch, setLocalSearch] = useState(params.search ?? "");
  const [bookingMode, setBookingMode] = useState<BookingModeKey>("single");

  // --- filter paket sesi state ---
  // toggle untuk mengaktifkan pencarian berdasarkan paket sesi
  const [sessionFilterEnabled, setSessionFilterEnabled] = useState(false);
  // single-select: user hanya bisa memilih satu paket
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

  const filteredCoaches = React.useMemo(() => {
    const modeKey = bookingMode;

    let list = coaches.filter((c) => {
      const types = (c.booking_types ?? []).map((t: string) => t.toLowerCase());

      if (modeKey === "single") {
        // kalau coach belum set booking_types di availability,
        // kita anggap default bisa Single
        if (!types.length) return true;
        return types.includes("single");
      }

      // mode selain single: wajib ada di booking_types
      return types.includes(modeKey);
    });

    // Jika filter paket sesi diaktifkan dan booking mode adalah single atau couple,
    // filter lagi berdasarkan paket yang dipilih.
    if (sessionFilterEnabled && (bookingMode === "single" || bookingMode === "couple")) {
      if (selectedSessionPackage !== null) {
        // filter coach yang punya paket yang dipilih
        list = list.filter((coach) => coachHasSessionPackage(coach, selectedSessionPackage!));
      } else {
        // kalau belum memilih paket spesifik, tampilkan coaches yang punya minimal satu paket dari SESSION_PACKAGES
        list = list.filter((coach) => SESSION_PACKAGES.some((pkg) => coachHasSessionPackage(coach, pkg)));
      }
    }

    // sort dari harga termurah (min_price) ke mahal
    list = [...list].sort((a, b) => {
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

  const handleSelectCoach = (coachId: string) => {
    if (bookingMode === "single") {
      router.push({
        pathname: "/customer/trainer/detail",
        params: { id: coachId },
      });
      return;
    }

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

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      style={{ flex: 1 }}
    >
      <View className="flex-1 px-4 pt-32">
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
                  activeOpacity={0.85}
                  className={`
            flex-row items-center mr-3 px-6 py-3 rounded-2xl border
            ${selected ? "bg-[#F8D64E] border-[#F8D64E]" : "bg-[#1E1E1F] border-[#2C2C2E]"}
          `}
                  style={{
                    shadowColor: selected ? "#F8D64E" : "transparent",
                    shadowOpacity: selected ? 0.35 : 0,
                    shadowRadius: selected ? 8 : 0,
                    elevation: selected ? 4 : 0,
                    transform: [{ scale: selected ? 1.06 : 1 }],
                  }}
                >
                  {/* ICON */}
                  <IconComponent
                    size={21}
                    color={selected ? "#000" : "#e5e5e5"}
                    style={{ marginRight: 7 }}
                  />

                  {/* LABEL */}
                  <Text
                    className={`font-semibold tracking-wide ${selected ? "text-black" : "text-gray-200"
                      }`}
                    style={{ fontSize: 15 }}
                  >
                    {mode.title}
                  </Text>

                  {/* MINI TAG BUBBLE */}
                  {!selected && (
                    <View className="ml-2 px-2 py-1 bg-[#333] rounded-full">
                      <Text className="text-[10px] text-gray-300">{mode.max} pax</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* --- Session package filter (hanya tampil setelah user menyalakan switch) --- */}
          {(bookingMode === "single" || bookingMode === "couple") && (
            <View className="mt-3 px-1">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-gray-200 text-sm">Aktifkan pencarian paket sesi</Text>

                <Switch
                  value={sessionFilterEnabled}
                  onValueChange={(v) => {
                    setSessionFilterEnabled(v);
                    // jika dimatikan, reset pilihan paket
                    if (!v) setSelectedSessionPackage(null);
                  }}
                  // hanya bisa diaktifkan jika mode single atau couple
                  disabled={bookingMode !== "single" && bookingMode !== "couple"}
                />
              </View>

              {/* Paket chips — hanya tampil saat switch aktif */}
              {sessionFilterEnabled && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 6 }}>
                  {SESSION_PACKAGES.map((pkg) => {
                    const active = selectedSessionPackage === pkg;
                    return (
                      <TouchableOpacity
                        key={`pkg-${pkg}`}
                        onPress={() => {
                          // hanya responsif kalau filter aktif dan booking mode sesuai
                          if (!sessionFilterEnabled) return;
                          if (bookingMode !== "single" && bookingMode !== "couple") return;
                          selectPackage(pkg);
                        }}
                        activeOpacity={0.85}
                        className={`mr-3 px-4 py-2 rounded-full border ${active ? "bg-[#F8D64E] border-[#F8D64E]" : "bg-[#242424] border-[#333]"}`}
                        style={{
                          transform: [{ scale: active ? 1.05 : 1 }],
                          shadowColor: active ? "#F8D64E" : "transparent",
                          shadowOpacity: active ? 0.2 : 0,
                          elevation: active ? 3 : 0,
                        }}
                      >
                        <Text className={`${active ? "text-black font-semibold" : "text-gray-300"}`}>{pkg} sesi</Text>
                      </TouchableOpacity>
                    );
                  })}

                  {/* quick clear selected */}
                  {selectedSessionPackage !== null && (
                    <TouchableOpacity
                      onPress={() => setSelectedSessionPackage(null)}
                      activeOpacity={0.8}
                      className="ml-1 px-3 py-2 rounded-full border bg-[#2B2B2B] border-[#3A3A3A]"
                    >
                      <Text className="text-sm text-gray-300">Clear</Text>
                    </TouchableOpacity>
                  )}
                </ScrollView>
              )}
            </View>
          )}

        </View>

        {/* LIST COACH */}
        <ScrollView showsVerticalScrollIndicator={false} className="mb-20">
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
                onPress={() => handleSelectCoach(coach.id)}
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
                      <Text className="text-gray-300 ml-1 text-sm">{coach.rating?.toFixed(1) ?? "4.8"}</Text>
                    </View>

                    {coach.min_price && (
                      <Text className="text-yellow-400 text-xs mt-1">Start from Rp {coach.min_price.toLocaleString("id-ID")}</Text>
                    )}

                    {/* jika coach punya paket sesi, tampilkan ringkasan singkat */}
                    {SESSION_PACKAGES.some((pkg) => coachHasSessionPackage(coach, pkg)) && (
                      <Text className="text-gray-300 text-xs mt-2">Memiliki paket: {SESSION_PACKAGES.filter((pkg) => coachHasSessionPackage(coach, pkg)).join(', ')} sesi</Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
        </ScrollView>

        <Navbar />
      </View>
    </LinearGradient>
  );
}
