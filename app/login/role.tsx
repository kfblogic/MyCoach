import React from "react";
import { View, TouchableOpacity, Text } from "react-native";
import { useRouter } from "expo-router";
import { LogoMark } from "../../components/LogoMark";
import { AnimatedContainer, useFadeSlide } from "../../components/Ani";

export default function RoleSelect() {
  const router = useRouter();
  const c1   = useFadeSlide(0, 28, 420);
  const c2   = useFadeSlide(80, 28, 420);
  const foot = useFadeSlide(180, 10, 360);

  return (
    <View className="flex-1 justify-between px-6 pb-12 pt-10">
      <View className="flex-row justify-around mt-16">
        <AnimatedContainer style={c1}>
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/login", params: { role: "customer" } })}
            className="bg-[#2A241B] px-8 py-10 rounded-2xl items-center"
            activeOpacity={0.9}
          >
            <Text className="text-[#C79B44] font-medium">Customer</Text>
          </TouchableOpacity>
        </AnimatedContainer>

        <AnimatedContainer style={c2}>
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/login", params: { role: "trainer" } })}
            className="bg-[#2A241B] px-8 py-10 rounded-2xl items-center"
            activeOpacity={0.9}
          >
            <Text className="text-[#C79B44] font-medium">Personal Trainer</Text>
          </TouchableOpacity>
        </AnimatedContainer>
      </View>

      <AnimatedContainer style={foot} className="items-center">
        <LogoMark size={44} />
      </AnimatedContainer>
    </View>
  );
}
