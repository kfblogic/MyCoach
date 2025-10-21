import React from "react";
import { View, TouchableOpacity, StyleSheet } from "react-native";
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
      style={styles.container}
    >
      <View style={styles.innerContainer}>

        <AnimatedContainer style={[head, { position: "absolute", top: hp("28%") }]}>
          <View style={styles.logoWrapper}>
            <LogoMark size={wp("30%")} />
          </View>
        </AnimatedContainer>

        <AnimatedContainer style={[btn, styles.buttonWrapper]}>
          <GradientButton
            title="LOGIN"
            onPress={() => router.push("/login?mode=signup")}
          />
        </AnimatedContainer>

        <AnimatedContainer style={link}>
          <TouchableOpacity
            onPress={() => router.push("/login/role")}
            activeOpacity={0.7}
            style={styles.footerContainer}
          >
            <GradientText style={styles.footerText}>
              CREATE ACCOUNT
            </GradientText>
          </TouchableOpacity>
        </AnimatedContainer>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  innerContainer: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: wp("10%"),
    paddingBottom: hp("25%"),
  },
  logoWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  buttonWrapper: {
    width: wp("70%"),
    marginBottom: hp("5%"),
  },
  footerContainer: {
    marginTop: hp("-1%"),
    alignItems: "center",
  },
  footerText: {
    fontSize: RFValue(12, 680),
    fontWeight: "600",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
});
