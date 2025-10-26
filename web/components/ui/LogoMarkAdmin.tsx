import React from "react";
import { View, Image, Text, useWindowDimensions } from "react-native";
import { GradientText } from "@ui/GradientText";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";

export const LogoMarkAdmin = ({ size = 80 }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const scale = isTablet ? size / 100 : size / 120;
  const imageSize = wp(isTablet ? "10%" : "25%");

  return (
    <View
      className="flex-row items-center justify-center"
      style={{
        gap: wp("2%"),
      }}
    >
      {/* Logo Image */}
      <Image
        source={require("@assets/logo.png")}
        className="tint-[#C79B44]"
        style={{
          width: imageSize,
          height: imageSize,
          marginRight: wp("-2%"),
          left: wp("2%"),
        }}
        resizeMode="contain"
      />

      {/* Text */}
      <View
        className="justify-center"
        style={{
          marginRight: wp(isTablet ? "5%" : "5%"),
        }}
      >
        <GradientText
          style={{
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 8 : 8),
            lineHeight: RFValue(isTablet ? 10 : 8),
          }}
        >
          MyCoach
        </GradientText>
        <Text
          className="text-white"
          style={{
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 4 : 4),
            letterSpacing: 1 * scale,
            marginTop: hp("0.3%"),
          }}
        >
          INDONESIA
        </Text>
      </View>
    </View>
  );
};
