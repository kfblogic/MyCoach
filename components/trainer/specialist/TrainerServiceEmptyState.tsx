import React from "react";
import { View, Text } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInUp } from "react-native-reanimated";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";

export default function TrainerServiceEmptyState() {
  const { theme, colors } = useTheme();

  return (
    <Animated.View entering={FadeInUp.duration(600)} className="items-center mt-14">
      <LinearGradient
        colors={theme === "light" ? ["#FFFFFF", "#F3F4F6"] : ["#1c1c1c", "#101010"]}
        style={{
          padding: wp(5),
          borderRadius: 25,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Text className="text-[14px] text-center leading-6" style={{ color: colors.subtext }}>
          Belum ada jasa terdaftar.{"\n"}Tekan{" "}
          <Text className="text-[#E7CA66] font-semibold">Tambah Jasa</Text>{" "}
          untuk menambahkan layanan pertamamu.
        </Text>
      </LinearGradient>
    </Animated.View>
  );
}
