import React from "react";
import { StyleSheet, View, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LogoMark } from "@ui/LogoMark";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import { GradientText } from "@ui/GradientText";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { useTheme } from "@hooks/useTheme";
import { SunIcon, MoonIcon } from "react-native-heroicons/solid";

export default function Welcome() {
  const router = useRouter();
  const { theme, toggleTheme, colors } = useTheme();

  const head = useFadeSlide(0, 14, 420);
  const btn = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Image
        source={require("@assets/EQX_JUW_MOVE_PXEX00082R_21_1.gif")}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={250}
      />
      <LinearGradient
        colors={
          theme === "light"
            ? ["rgba(255,255,255,0.42)", "rgba(255,255,255,0.56)", "rgba(255,255,255,0.72)"]
            : ["rgba(0,0,0,0.38)", "rgba(0,0,0,0.56)", "rgba(0,0,0,0.78)"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* SafeAreaView boleh pakai className */}
      <SafeAreaView className="flex-1">
        {/* Top Header Row for Switch */}
        <View className="w-full flex-row justify-end px-6 pt-2">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={toggleTheme}
            className="rounded-full p-2.5 border"
            style={{
              backgroundColor: theme === "light" ? "rgba(240, 240, 240, 0.9)" : "rgba(30, 30, 30, 0.8)",
              borderColor: theme === "light" ? "rgba(0, 0, 0, 0.1)" : "rgba(255, 255, 255, 0.1)",
            }}
          >
            {theme === "light" ? (
              <MoonIcon size={wp("5%")} color="#D6B24E" />
            ) : (
              <SunIcon size={wp("5%")} color="#D6B24E" />
            )}
          </TouchableOpacity>
        </View>

        {/* Center isi, tanpa absolute/top vh */}
        <View className="flex-1 items-center justify-center px-6 gap-y-6" style={{ marginTop: hp("-6%") }}>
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
              onPress={() => router.push("/login")}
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
