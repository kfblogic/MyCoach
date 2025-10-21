import React from "react";
import { View, Image, Text, useWindowDimensions } from "react-native";
import { GradientText } from "./GradientText";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";

export const LogoMark = ({ size = 80 }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  // Skala dinamis berdasarkan ukuran layar
  const scale = isTablet ? size / 100 : size / 120;
  const imageSize = wp(isTablet ? "50%" : "55%"); // Gambar menyesuaikan proporsional layar

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: wp("2%"),
      }}
    >
      {/* Logo Image */}
      <Image
        source={require("../assets/logo.png")}
        style={{
          width: imageSize,
          height: imageSize,
          tintColor: "#C79B44",
          marginRight: wp("-14%"),
          left: wp("4%"),
        }}
        resizeMode="contain"
      />

      {/* Text */}
      <View
        style={{
          justifyContent: "center",
          marginRight: wp(isTablet ? "10%" : "18%"),
        }}
      >
        <GradientText
          style={{
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 34 : 28),
            lineHeight: RFValue(isTablet ? 44 : 36),
          }}
        >
          MyCoach
        </GradientText>
        <Text
          style={{
            color: "#FFFFFF",
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 16 : 12),
            letterSpacing: 2 * scale,
            marginTop: hp("0.3%"),
          }}
        >
          INDONESIA
        </Text>
      </View>
    </View>
  );
};
