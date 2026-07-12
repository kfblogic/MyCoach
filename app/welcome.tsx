import React from "react";
import { StyleSheet, View, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoMark } from "@ui/LogoMark";
import AutoRotatingBackground from "@components/auth/AutoRotatingBackground";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import { GradientText } from "@ui/GradientText";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { C } from "@components/auth/AuthTokens";

export default function Welcome() {
  const router = useRouter();

  const head = useFadeSlide(0, 14, 420);
  const btn = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AutoRotatingBackground />
      <LinearGradient
        colors={["rgba(10,10,10,0.4)", "rgba(10,10,10,0.6)", C.bg]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView className="flex-1">
        <View className="flex-1 items-center justify-center px-6 gap-y-6" style={{ marginTop: hp("-4%") }}>
          {/* Logo */}
          <AnimatedContainer style={head}>
            <View className="items-center justify-center">
              <LogoMark size={wp("30%")} forceDark />
            </View>
          </AnimatedContainer>

          {/* Tombol LOGIN */}
          <AnimatedContainer style={[btn, { width: wp("70%") }]}>
            <GradientButton
              title="LOGIN"
              onPress={() => router.push("/sign-in")}
            />
          </AnimatedContainer>

          {/* Link CREATE ACCOUNT */}
          <AnimatedContainer style={link}>
            <TouchableOpacity
              onPress={() => router.push("/signup/role")}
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
    </View>
  );
}
