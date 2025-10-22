import React from "react";
import { View, TouchableOpacity, Text, StyleSheet, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMark } from "../../components/LogoMark";
import { AnimatedContainer, useFadeSlide } from "../../components/Ani";
import { UserIcon, UserGroupIcon } from "react-native-heroicons/solid";

// Responsiveness helper
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { LogoMarkSmall } from "../../components/LogoMarkSmall";

export default function RoleSelect() {
  const router = useRouter();
  const c1 = useFadeSlide(0, 28, 420);
  const c2 = useFadeSlide(80, 28, 420);
  const foot = useFadeSlide(180, 10, 360);
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.container}
    >
      <View style={styles.innerContainer}>
           <View style={styles.progressBar}>
              <View style={styles.progressActive} />
              <View style={styles.progressInactive} />
            </View>
        <View style={styles.roleContainer}>
          <AnimatedContainer style={c1}>
            <TouchableOpacity
              onPress={() =>
                router.push({ pathname: "/signup", params: { role: "customer" } })
              }
              activeOpacity={0.85}
              style={styles.roleButton}
            >
              <UserIcon size={RFValue(46)} color="#C79B44" />
              <Text style={styles.roleText}>Customer</Text>
            </TouchableOpacity>
          </AnimatedContainer>

          <AnimatedContainer style={c2}>
            <TouchableOpacity
              onPress={() =>
                router.push({ pathname: "/signup", params: { role: "trainer" } })
              }
              activeOpacity={0.85}
              style={styles.roleButton}
            >
              <UserGroupIcon size={RFValue(46)} color="#C79B44" />
              <Text style={styles.roleText}>Personal Trainer</Text>
            </TouchableOpacity>
          </AnimatedContainer>
        </View>

        <AnimatedContainer style={foot}>
          <View style={styles.footer}>
            <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
          </View>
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
    justifyContent: "space-between",
    paddingHorizontal: wp("6%"),
    paddingBottom: hp("6%"),
    paddingTop: hp("11%"),
  },
  roleContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: hp("1%"),
  },
  progressBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: hp("4%"),
    marginTop: hp("1%"),
  },
  progressActive: {
    width: wp("35%"),
    height: 3,
    backgroundColor: "#ffffff",
    borderRadius: 5,
  },
  progressInactive: {
    width: wp("35%"),
    height: 3,
    backgroundColor: "#4C4C4C",
    opacity: 0.6,
    borderRadius: 5,
  },
  roleButton: {
    backgroundColor: "#7A6430",
    width: wp("35%"),
    height: wp("35%"),
    borderRadius: wp("5%"),
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  roleText: {
    color: "#FFFFFF",
    fontSize: RFValue(13),
    fontWeight: "500",
    marginTop: hp("1%"),
    textAlign: "center",
  },
  footer: {
    alignItems: "center",
    marginBottom: hp("-1%"),
  },
});
