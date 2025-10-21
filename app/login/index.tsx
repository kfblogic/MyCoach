import React from "react";
import { View, Text, TextInput } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { GradientButton } from "../../components/GradientButton";
import { AnimatedContainer, useFadeSlide } from "../../components/Ani";

export default function Login() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  const h  = useFadeSlide(0, 10, 380);
  const f1 = useFadeSlide(80, 16, 420);
  const f2 = useFadeSlide(140, 18, 420);
  const btn= useFadeSlide(200, 22, 420);

  return (
    <View className="flex-1 justify-center px-6">
      <AnimatedContainer style={h}>
        <Text className="text-white text-center text-xl mb-4">
          Login as {role || "user"}
        </Text>
      </AnimatedContainer>

      <AnimatedContainer style={f1}>
        <TextInput
          placeholder="Email"
          placeholderTextColor="#bbb"
          className="bg-[#151515] text-white rounded-xl px-4 py-3 mb-3"
        />
      </AnimatedContainer>

      <AnimatedContainer style={f2}>
        <TextInput
          placeholder="Password"
          secureTextEntry
          placeholderTextColor="#bbb"
          className="bg-[#151515] text-white rounded-xl px-4 py-3 mb-5"
        />
      </AnimatedContainer>

      <AnimatedContainer style={btn}>
        <GradientButton title="CONTINUE" onPress={() => { /* submit di sini */ }} />
      </AnimatedContainer>
    </View>
  );
}
