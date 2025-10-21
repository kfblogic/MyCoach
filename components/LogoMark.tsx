import React from "react";
import { View, Image, Text } from "react-native";
import { GradientText } from "./GradientText";

export const LogoMark = ({ size = 72 }: { size?: number }) => {
  return (
    <View className="flex-row items-center" style={{ gap: 12 }}>
      <Image
        source={require("../assets/logo.png")}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
      <View>
        <GradientText style={{ fontFamily: "Moul_400Regular", fontSize: 36 }}>
          MyCoach
        </GradientText>
        <Text className="text-white text-base tracking-wider">INDONESIA</Text>
      </View>
    </View>
  );
};
