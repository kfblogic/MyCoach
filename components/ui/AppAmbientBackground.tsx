import React from "react";
import { Image, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

type AmbientPalette = {
  isLight: boolean;
};

type Props = {
  palette: AmbientPalette;
  ambientBg: string;
};

export function AppAmbientBackground({
  palette,
  ambientBg,
}: Props): React.ReactNode {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        backgroundColor: palette.isLight ? "#F7F4EC" : "#0A0908",
        overflow: "hidden",
      }}
    >
      <LinearGradient
        colors={
          palette.isLight
            ? (["#F7F4EC", "#EFE7D2", "#FFFDF8"] as const)
            : (["#0A0908", "#14120F", "#090807"] as const)
        }
        locations={[0, 0.46, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <Image
        source={{ uri: ambientBg }}
        resizeMode="cover"
        blurRadius={palette.isLight ? 18 : 22}
        style={{
          position: "absolute",
          top: -hp("4%"),
          width: wp("130%"),
          height: hp("108%"),
          alignSelf: "center",
          opacity: palette.isLight ? 0.72 : 1,
          transform: [{ translateX: -wp("10%") }],
        }}
      />

      <LinearGradient
        colors={
          palette.isLight
            ? ([
                "rgba(255,255,255,0.20)",
                "rgba(232,199,90,0.04)",
                "rgba(255,255,255,0.38)",
              ] as const)
            : ([
                "rgba(255,255,255,0.018)",
                "rgba(232,199,90,0.028)",
                "rgba(0,0,0,0.28)",
              ] as const)
        }
        locations={[0, 0.42, 1]}
        start={{ x: 0.22, y: 0 }}
        end={{ x: 0.82, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      <LinearGradient
        colors={
          palette.isLight
            ? ([
                "rgba(255,255,255,0)",
                "rgba(248,241,212,0.24)",
                "rgba(248,241,212,0.72)",
              ] as const)
            : ([
                "rgba(0,0,0,0)",
                "rgba(0,0,0,0.42)",
                "rgba(0,0,0,0.96)",
              ] as const)
        }
        locations={[0, 0.56, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />
    </View>
  );
}