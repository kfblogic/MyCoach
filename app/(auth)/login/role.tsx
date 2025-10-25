import React from "react";
import { View, TouchableOpacity, Text, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { LogoMarkSmall } from "../../../components/LogoMarkSmall";
import { AnimatedContainer, useFadeSlide } from "../../../components/Ani";
import { UserIcon, UserGroupIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";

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
      style={{ flex: 1 }}
    >
      <View
        className="flex-1 justify-between"
        style={{
          paddingHorizontal: wp("6%"),
          paddingBottom: hp("6%"),
          paddingTop: hp("11%"),
        }}
      >
        {/* Progress Bar */}
        <View
          className="flex-row items-center justify-center"
          style={{
            marginBottom: hp("4%"),
            marginTop: hp("1%"),
          }}
        >
          <View
            className="rounded-full bg-white"
            style={{ width: wp("35%"), height: 3 }}
          />
          <View
            className="rounded-full bg-[#4C4C4C] opacity-60"
            style={{ width: wp("35%"), height: 3 }}
          />
        </View>

        {/* Role Options */}
        <View
          className="flex-row justify-around"
          style={{ marginTop: hp("1%") }}
        >
          {/* Customer */}
          <AnimatedContainer style={c1}>
            <TouchableOpacity
              onPress={() =>
                router.push({ pathname: "/signup", params: { role: "customer" } })
              }
              activeOpacity={0.85}
              className="justify-center items-center"
              style={{
                backgroundColor: "#7A6430",
                width: wp("35%"),
                height: wp("35%"),
                borderRadius: wp("5%"),
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.4,
                shadowRadius: 6,
                elevation: 5,
              }}
            >
              <UserIcon size={RFValue(46)} color="#C79B44" />
              <Text
                className="text-white text-center font-medium"
                style={{
                  fontSize: RFValue(13),
                  marginTop: hp("1%"),
                }}
              >
                Customer
              </Text>
            </TouchableOpacity>
          </AnimatedContainer>

          {/* Trainer */}
          <AnimatedContainer style={c2}>
            <TouchableOpacity
              onPress={() => router.push("/trainer")}
              // onPress={() =>
              //   router.push({ pathname: "/signup", params: { role: "trainer" } })
              // }
              activeOpacity={0.85}
              className="justify-center items-center"
              style={{
                backgroundColor: "#7A6430",
                width: wp("35%"),
                height: wp("35%"),
                borderRadius: wp("5%"),
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.4,
                shadowRadius: 6,
                elevation: 5,
              }}
            >
              <UserGroupIcon size={RFValue(46)} color="#C79B44" />
              <Text
                className="text-white text-center font-medium"
                style={{
                  fontSize: RFValue(13),
                  marginTop: hp("1%"),
                }}
              >
                Personal Trainer
              </Text>
            </TouchableOpacity>
          </AnimatedContainer>
        </View>

        {/* Footer */}
        <AnimatedContainer style={foot}>
          <View
            className="items-center"
            style={{ marginBottom: hp("-1%") }}
          >
            <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
          </View>
        </AnimatedContainer>
      </View>
    </LinearGradient>
  );
}
