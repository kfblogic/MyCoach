import React from "react";
import { LinearGradient } from "expo-linear-gradient";
import { ViewProps } from "react-native";

export default function GradientPage({ children, style }: ViewProps & { children: React.ReactNode }) {
  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ flex: 1 }, style]}
    >
      {children}
    </LinearGradient>
  );
}
