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
  /** Lihat LogoMark.tsx — skip theme global, subtext selalu putih. */
  forceDark?: boolean;
};

export const LogoMarkSmall = ({ size = 80, forceDark = false }: Props) => {
  const { theme } = useTheme();
  const isLight = !forceDark && theme === "light";
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const scale = isTablet ? size / 100 : size / 120;
  const imageSize = wp(isTablet ? "20%" : "25%");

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
          marginRight: wp("-4%"),
          left: wp("4%"),
        }}
        resizeMode="contain"
      />

      {/* Text */}
      <View
        className="justify-center"
        style={{
          marginRight: wp(isTablet ? "10%" : "10%"),
        }}
      >
        <GradientText
          style={{
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 12 : 14),
            lineHeight: RFValue(isTablet ? 20 : 20),
          }}
        >
          MyCoach
        </GradientText>
        <Text
          className={isLight ? "text-[#0a0a0a]" : "text-white"}
          style={{
            fontFamily: "Moul_400Regular",
            fontSize: RFValue(isTablet ? 8 : 10),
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
