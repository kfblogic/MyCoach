import React from "react";
import { View, Text, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type CoachSummary = {
  id: string;
  name: string;
  avatar_url: string | null;
  category_label: string;
  rating: number;
  base_price: number | null;
};

type Props = {
  coach: CoachSummary | null;
  serviceCategoryName?: string;
  durationMinutes?: number | null;
  priceFallback: number;
};

export const CoachCard: React.FC<Props> = ({
  coach,
  serviceCategoryName,
  durationMinutes,
  priceFallback,
}) => {
  if (!coach) {
    // Skeleton kosong selama data coach belum ke-load - sebelumnya nampilin
    // placeholder teks "Coach"/"Personal Coach"/"-" yang keliatan kayak data
    // asli sesaat sebelum hydrate, bikin bingung (ditemukan saat QA live testing).
    return (
      <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C] flex-row items-center">
        <View className="w-16 h-16 rounded-full bg-[#222]" />
        <View className="ml-4 flex-1 gap-2">
          <View className="w-2/3 h-4 rounded bg-[#222]" />
          <View className="w-1/3 h-3 rounded bg-[#222]" />
        </View>
      </View>
    );
  }

  return (
    <View className="bg-[#1B1B1B] rounded-2xl p-4 mb-4 border border-[#2C2C2C] flex-row items-center">
      <Image
        source={{
          uri:
            coach.avatar_url ||
            "https://ui-avatars.com/api/?name=" + encodeURIComponent(coach.name),
        }}
        className="w-16 h-16 rounded-full bg-[#222]"
      />
      <View className="ml-4 flex-1">
        <Text className="text-white font-semibold text-base">{coach.name}</Text>
        <Text className="text-gray-400 text-sm">{coach.category_label || "Personal Coach"}</Text>

        {(serviceCategoryName || durationMinutes) && (
          <View className="flex-row gap-2 mt-1">
            {serviceCategoryName ? (
              <View className="px-2 py-1 rounded-full bg-[#E7CA66]/15 border border-[#E7CA66]/30">
                <Text className="text-[#E7CA66] text-[10px] font-semibold">{serviceCategoryName}</Text>
              </View>
            ) : null}
            {durationMinutes ? (
              <View className="px-2 py-1 rounded-full bg-[#E7CA66]">
                <Text className="text-black text-[10px] font-semibold">⏱ {durationMinutes} m</Text>
              </View>
            ) : null}
          </View>
        )}

        <View className="flex-row items-center mt-1">
          <Ionicons name="star" size={14} color="#E7CA66" />
          <Text className="text-[#E7CA66] text-sm ml-1">{coach.rating.toFixed(1)}</Text>
        </View>
      </View>

      <Text className="text-[#E7CA66] font-semibold text-lg">
        Rp {(coach.base_price || priceFallback).toLocaleString("id-ID")}
      </Text>
    </View>
  );
};

export default CoachCard;