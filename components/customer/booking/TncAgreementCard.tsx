import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  accepted: boolean;
  onPress: () => void;
};

const TncAgreementCard: React.FC<Props> = ({ accepted, onPress }) => {
  return (
    <View className="bg-[#1B1B1B] rounded-2xl p-4 border border-[#2C2C2C] mb-4">
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} className="flex-row items-center">
        <View className="mr-3">
          <Ionicons
            name={accepted ? "checkbox" : "square-outline"}
            size={24}
            color={accepted ? "#E7CA66" : "#9CA3AF"}
          />
        </View>

        <View className="flex-1">
          <Text className="text-white font-semibold text-sm">Saya menyetujui Terms & Conditions Booking</Text>
          <Text className="text-gray-400 text-[11px] mt-0.5">
            Tap untuk membaca T&C (wajib scroll sampai bawah untuk Accept).
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={18} color="#E7CA66" />
      </TouchableOpacity>

      {!accepted && (
        <View className="mt-3 p-3 rounded-xl border border-[#E7CA66]/25 bg-[#E7CA66]/10">
          <Text className="text-white/80 text-[11px] leading-4">
            Persetujuan T&C wajib sebelum kamu bisa melakukan{" "}
            <Text className="text-[#E7CA66] font-bold">Confirm Payment</Text>.
          </Text>
        </View>
      )}
    </View>
  );
};

export default TncAgreementCard;
