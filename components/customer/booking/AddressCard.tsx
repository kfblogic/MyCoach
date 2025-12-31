import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  name: string;
  phone: string;
  address: string;
  isFar: boolean;
  onPress: () => void;
};

const AddressCard: React.FC<Props> = ({ name, phone, address, isFar, onPress }) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className="bg-[#1B1B1B] rounded-2xl px-4 py-4 mb-4 border border-[#2C2C2C]"
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="text-white text-base font-semibold">{name}</Text>
          <Text className="text-gray-400 text-sm">{phone}</Text>
          <Text className="text-gray-400 text-sm w-[90%]">{address}</Text>

          {isFar && (
            <View className="bg-[#C79B44]/20 mt-2 p-2 rounded-xl border border-[#E7CA66]/40">
              <Text className="text-[#E7CA66] text-xs text-center">
                ⚠️ Lokasi cukup jauh, mungkin dikenakan biaya tambahan.
              </Text>
            </View>
          )}
        </View>
        <Ionicons name="chevron-forward" size={22} color="#E7CA66" />
      </View>
    </TouchableOpacity>
  );
};

export default AddressCard;
