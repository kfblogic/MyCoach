import React from "react";
import { LinearGradient } from "expo-linear-gradient";
import { ViewProps } from "react-native";
import { C } from "@components/auth/AuthTokens";

export default function GradientPage({ children, style }: ViewProps & { children: React.ReactNode }) {
  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={[{ flex: 1 }, style]}
    >
      {children}
    </LinearGradient>
  );
}

