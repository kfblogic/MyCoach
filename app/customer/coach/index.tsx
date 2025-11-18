import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon, MagnifyingGlassIcon, UserIcon, UsersIcon, UserGroupIcon, BuildingOfficeIcon } from "react-native-heroicons/solid";
import { Navbar } from "@ui/Navbar";
import { router, useLocalSearchParams } from "expo-router";
import HeaderActions from "@components/ui/BackChatHeader";
import { useCoachesRealtime } from "@hooks/useCoachesRealtime";
import { useCustomerLocations } from "@hooks/useCustomerLocations";

const BOOKING_MODES = [
  { key: "single", title: "Single", min: 1, max: 1 },
  { key: "couple", title: "Couple", min: 1, max: 2 },
  { key: "group", title: "Group", min: 3, max: 5 },
  { key: "corporate", title: "Corporate", min: 5, max: 10 },
];

/** ▼▼  EXTRA DEMO TRAINERS ▼▼ */
const DEMO_GROUP_COACHES = [
  {
    id: "demo1",
    name: "Coach Emily",
    role: "Yoga Corporate",
    max_people: 10,
    rating: 4.9,
    avatar_url: "https://i.imgur.com/4ZQZ4Zp.jpeg",
    min_price: 300000,
    categories: [{ name: "Yoga" }, { name: "Corporate" }],
  },
  {
    id: "demo2",
    name: "Coach Andi",
    role: "HIIT Group",
    max_people: 5,
    rating: 4.7,
    avatar_url: "https://i.imgur.com/vy1JdFd.jpeg",
    min_price: 200000,
    categories: [{ name: "HIIT" }, { name: "Group Training" }],
  },
];
type BookingModeKey = "single" | "couple" | "group" | "corporate";

export default function ListCoach() {
  const params = useLocalSearchParams<{
    categoryId?: string;
    category?: string;
    search?: string;
  }>();

  const [localSearch, setLocalSearch] = useState(params.search ?? "");
  const [bookingMode, setBookingMode] = useState<
    "single" | "couple" | "group" | "corporate"
  >("single");

  const { defaultAddress } = useCustomerLocations();

  const { coaches, loading } = useCoachesRealtime({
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
  const filteredCoaches = coaches.filter((c) => {
    if (bookingMode === "single") return true;
    return c.max_people && c.max_people > 1;
  });

  /** ▼▼ Tambahkan Demo Coach Jika Mode ≠ Single ▼▼ */
  const finalCoaches =
    bookingMode === "single"
      ? filteredCoaches
      : [...DEMO_GROUP_COACHES, ...filteredCoaches];

  const handleSelectCoach = (coachId: string) => {
    if (bookingMode === "single") {
      router.push({
        pathname: "/customer/coach/detail",
        params: { id: coachId },
      });
      return;
    }

    router.push({
      pathname: "/customer/booking/invite-members",
      params: { coachId, mode: bookingMode },
    });
  };
  const MODE_ICONS = {
    single: UserIcon,
    couple: UsersIcon,
    group: UserGroupIcon,
    corporate: BuildingOfficeIcon,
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

        <View className="mt-2 mb-6">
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
        </View>


        {/* SEARCH ENGINE */}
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
                    <Text className="text-white font-semibold text-lg">
                      {coach.name}
                    </Text>

                    <Text className="text-gray-400 text-xs mt-1" numberOfLines={1}>
                      {coach.categories?.map((c) => c.name).join(" • ")}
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
