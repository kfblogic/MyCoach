import React from "react";
import { View, Image, Text, useWindowDimensions } from "react-native";
import { GradientText } from "@ui/GradientText";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { useTheme } from "@hooks/useTheme";

type Props = {
  size?: number;
  /** Skip global theme untuk warna "INDONESIA" — selalu putih. Dipakai di
   * layar dark-only (Figma Intro & Login) yang tidak punya toggle theme,
   * supaya tidak ikut ke state theme global (bisa "light" dari layar lama). */
  forceDark?: boolean;
};

export const LogoMark = ({ size = 80, forceDark = false }: Props) => {
  const { theme } = useTheme();
  const isLight = !forceDark && theme === "light";
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const scale = isTablet ? size / 100 : size / 120;
  const imageSize = wp(isTablet ? "50%" : "55%");

  return (
    <View
      className="flex-row items-center justify-center"
      style={{
        gap: wp("2%"),
      }}
    >
      {/* Logo Image */}
      <Image
        source={require("@assets/logo-login.png")}
        className="tint-[#C79B44]"
        style={{
          width: imageSize,
          height: imageSize,
          marginRight: wp("-14%"),
          left: wp("4%"),
        }}
        resizeMode="contain"
      />

      {/* Text */}
      <View
        className="justify-center"
        style={{
          marginRight: wp(isTablet ? "10%" : "18%"),
        }}
      >
        <GradientText
          style={{
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 34 : 28),
            lineHeight: RFValue(isTablet ? 44 : 40),
          }}
        >
          MyCoach
        </GradientText>
        <Text
          className={isLight ? "text-[#0a0a0a]" : "text-white"}
          style={{
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 16 : 12),
            letterSpacing: 2 * scale,
            marginTop: hp("-1%"),
          }}
        >
          INDONESIA
        </Text>
      </View>
    </View>
  );
};
