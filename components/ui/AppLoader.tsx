import React, { useEffect, useRef } from "react";
import { View, Text, Image, Animated, Easing } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { GradientText } from "@ui/GradientText";

type Props = {
  size?: number;
  label?: string;
};

const STROKE_WIDTH = 3;
// Arc pendek (~28% keliling) berujung bulat — motif lintasan/stopwatch premium
// (referensi: Material circular progress / GitHub primer spinner), bukan
// spinner border-radius generik. Rotasi linear konstan, tanpa easing
// "bouncy" supaya kesannya presisi/profesional, bukan playful.
const ARC_FRACTION = 0.28;

// Loading bermerek MyCoach Indonesia: cincin SVG gold berputar halus + logo
// pulse lembut. Dipakai di boot splash & momen full-screen loading lain.
export function AppLoader({ size = 84, label = "Menyiapkan pengalaman terbaikmu..." }: Props) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: true })
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    spinLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [spin, pulse]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });

  const ringSize = size + 34;
  const radius = ringSize / 2 - STROKE_WIDTH / 2;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * ARC_FRACTION;

  return (
    <View style={{ alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: ringSize, height: ringSize, alignItems: "center", justifyContent: "center" }}>
        {/* Track dasar, statis, samar */}
        <Svg width={ringSize} height={ringSize} style={{ position: "absolute" }}>
          <Circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={radius}
            stroke="rgba(239,211,106,0.14)"
            strokeWidth={STROKE_WIDTH}
            fill="none"
          />
        </Svg>

        {/* Arc gold berputar */}
        <Animated.View style={{ position: "absolute", width: ringSize, height: ringSize, transform: [{ rotate }] }}>
          <Svg width={ringSize} height={ringSize}>
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              stroke="#EFD36A"
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${circumference - arcLength}`}
              fill="none"
            />
          </Svg>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale }], opacity }}>
          <Image
            source={require("@assets/logo-login.png")}
            style={{ width: size * 0.62, height: size * 0.62, tintColor: "#EFD36A" }}
            resizeMode="contain"
          />
        </Animated.View>
      </View>

      <View style={{ alignItems: "center", marginTop: 14 }}>
        <GradientText style={{ fontFamily: "Moul_400Regular", fontSize: size * 0.24, lineHeight: size * 0.3 }}>
          MyCoach
        </GradientText>
        <Text style={{ fontFamily: "Moul_400Regular", fontSize: size * 0.1, color: "#FFFFFF", letterSpacing: 2, marginTop: -2 }}>
          INDONESIA
        </Text>
      </View>

      {!!label && (
        <Text
          style={{
            fontFamily: "OpenSauceOne_400Regular",
            fontSize: 12,
            color: "#9E9E9E",
            marginTop: 16,
            letterSpacing: 0.3,
          }}
        >
          {label}
        </Text>
      )}
    </View>
  );
}
