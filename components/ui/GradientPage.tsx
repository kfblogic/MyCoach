import React from "react";
import { LinearGradient } from "expo-linear-gradient";
import { ViewProps } from "react-native";
import { useTheme } from "@hooks/useTheme";

export default function GradientPage({ children, style }: ViewProps & { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <LinearGradient
      colors={colors.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ flex: 1 }, style]}
    >
      {children}
    </LinearGradient>
  );
}

