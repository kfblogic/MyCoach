import React from "react";
import { View, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMark } from "../components/LogoMark";
import { AnimatedContainer, useFadeSlide } from "../components/Ani";
import { GradientButton } from "../components/GradientButton";
import { GradientText } from "../components/GradientText";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";

export default function Welcome() {
  const router = useRouter();
  const head = useFadeSlide(0, 14, 420);
  const btn = useFadeSlide(120, 22, 420);
  const link = useFadeSlide(200, 26, 420);

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      className="flex-1"
    >
      <View className="flex-1 justify-end items-center px-[10vw] pb-[25vh]">
        {/* Logo */}
        <AnimatedContainer
          style={[
            head,
            { position: "absolute", top: hp("28%") },
          ]}
        >
          <View className="items-center justify-center">
            <LogoMark size={wp("30%")} />
          </View>
        </AnimatedContainer>

        {/* Tombol LOGIN */}
        <AnimatedContainer
          style={[btn, { width: wp("70%"), marginBottom: hp("-2%") }]}
          className="w-[70vw] mb-[5vh]"
        >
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
            className="mt-[-1vh] items-center"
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
    </LinearGradient>
  );
}
