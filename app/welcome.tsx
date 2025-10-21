import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { LogoMark } from "../components/LogoMark";
import { GradientButton } from "../components/GradientButton";
import { AnimatedContainer, useFadeSlide } from "../components/Ani";

export default function Welcome() {
  const router = useRouter();
  const head = useFadeSlide(0, 14, 420);
  const btn  = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  return (
    <View className="flex-1 justify-end pb-20 px-6">
      <AnimatedContainer style={head} className="mb-10">
        <LogoMark size={72} />
      </AnimatedContainer>

      <AnimatedContainer style={btn}>
        <GradientButton title="LOGIN" onPress={() => router.push("/login/role")} />
      </AnimatedContainer>

      <AnimatedContainer style={link} className="mt-3">
        <TouchableOpacity onPress={() => router.push("/login?mode=signup")}>
          <Text className="text-[#C79B44] text-center">CREATE ACCOUNT</Text>
        </TouchableOpacity>
      </AnimatedContainer>
    </View>
  );
}
