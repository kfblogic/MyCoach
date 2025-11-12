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
import { StarIcon, MagnifyingGlassIcon } from "react-native-heroicons/solid";
import { Navbar } from "@ui/Navbar";
import { router, useLocalSearchParams } from "expo-router";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { useCoachesRealtime } from "@hooks/useCoachesRealtime";
import { useCustomerLocations } from "@hooks/useCustomerLocations";

export default function ListCoach() {
  const params = useLocalSearchParams<{
    categoryId?: string;
    category?: string;
    search?: string;
  }>();

  const [localSearch, setLocalSearch] = useState(params.search ?? "");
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

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <View className="flex-1 px-4 pt-24">
        <HeaderActions
          backTo="/customer"
          showChatDot={true}
          onPressChat={() => router.push("/customer/message/CustomerChatList")}
        />

        <Text className="text-white text-xl font-semibold mb-3 tracking-wide mt-2 pt-12">
          {params.category
            ? `Coach untuk ${params.category} (≤15 km)`
            : defaultAddress
              ? "Coach di dekat kamu (≤15 km)"
              : "All Coaches"}
        </Text>

        {/* Search realtime */}
        <View className="flex-row items-center bg-[#333333] rounded-2xl border border-gray-700 mb-4">
          <TextInput
            value={localSearch}
            onChangeText={handleSearchChange}
            placeholder="Search coach..."
            placeholderTextColor="#aaa"
            className="flex-1 text-white px-5 py-3"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View className="px-4">
            <MagnifyingGlassIcon size={20} color="#F8D64E" />
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} className="mb-16">
          {loading && (
            <Text className="text-gray-400 text-sm mb-2">
              Loading coaches...
            </Text>
          )}

          {!loading && coaches.length === 0 && (
            <Text className="text-gray-500 text-sm">
              {defaultAddress
                ? "Tidak ada coach dalam radius 15 km dari alamat default kamu."
                : "Tidak ada coach yang sesuai dengan filter."}
            </Text>
          )}

          {!loading &&
            coaches.map((coach) => (
              <TouchableOpacity
                key={coach.id}
                activeOpacity={0.85}
                onPress={() =>
                  router.push({
                    pathname: "/customer/coach/detail",
                    params: { id: coach.id },
                  })
                }
                className="rounded-3xl mb-4"
                style={{
                  shadowColor: "#C79A27",
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.25,
                  shadowRadius: 8,
                  elevation: 6,
                }}
              >
                <View className="flex-row items-center bg-[#1C1C1E] rounded-3xl p-4">
                  <Image
                    source={{ uri: coach.avatar_url || undefined }}
                    className="w-20 h-20 rounded-full mr-4 bg-[#222]"
                    resizeMode="cover"
                  />
                  <View className="flex-1">
                    <Text className="text-white text-base font-semibold">
                      {coach.name}
                    </Text>

                    <Text
                      className="text-gray-400 text-xs mt-1"
                      numberOfLines={1}
                    >
                      {coach.categories.map((c) => c.name).join(" • ")}
                    </Text>

                    <View className="flex-row items-center mt-1">
                      <StarIcon color="#FFD700" size={16} />
                      <Text className="text-gray-300 ml-1 text-sm">
                        {coach.rating.toFixed(1)}
                      </Text>
                    </View>

                    {typeof coach.distanceKm === "number" && (
                      <Text className="text-[10px] text-neutral-400 mt-0.5">
                        {coach.distanceKm.toFixed(1)} km dari lokasi kamu
                      </Text>
                    )}

                    {coach.min_price && (
                      <Text className="text-yellow-400 text-xs mt-1">
                        Start from Rp{" "}
                        {coach.min_price.toLocaleString("id-ID")} / session
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ))}
        </ScrollView>

        <View className="absolute left-0 right-0 bottom-2">
          <Navbar />
        </View>
      </View>
    </LinearGradient>
  );
}
