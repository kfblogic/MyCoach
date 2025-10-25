import React from "react";
import { View, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";


import { LogoMark } from "../components/LogoMark";
import { AnimatedContainer, useFadeSlide } from "../components/Ani";
import { GradientButton } from "../components/GradientButton";
import { GradientText } from "../components/GradientText";
import {
  widthPercentageToDP as wp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";

export default function Welcome() {
  const router = useRouter();

  const head = useFadeSlide(0, 14, 420);
  const btn  = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      {/* SafeAreaView boleh pakai className */}
      <SafeAreaView className="flex-1">
        {/* Center isi, tanpa absolute/top vh */}
        <View className="flex-1 items-center justify-center px-6 gap-y-6">
          {/* Logo */}
          <AnimatedContainer style={head}>
            <View className="items-center justify-center">
              <LogoMark size={wp("30%")} />
            </View>
          </AnimatedContainer>

          {/* Tombol LOGIN */}
          <AnimatedContainer style={[btn, { width: wp("70%") }]}>
            <GradientButton
              title="LOGIN"
              onPress={() => router.push("/login?mode=signup")}
            />
          </AnimatedContainer>

          {/* Link CREATE ACCOUNT */}
          <AnimatedContainer style={link}>
            <TouchableOpacity
              onPress={() => router.push("/login/role")}
              activeOpacity={0.7}
              className="items-center"
            >
              <GradientText
                style={{
                  fontSize: RFValue(12, 680),
                  fontWeight: "600",
                  letterSpacing: 1,
                  textTransform: "uppercase",
                }}
              >
                CREATE ACCOUNT
              </GradientText>
            </TouchableOpacity>
          </AnimatedContainer>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
