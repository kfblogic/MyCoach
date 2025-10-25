import "../global.css";

import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts, Moul_400Regular } from "@expo-google-fonts/moul";
import { View, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { attachRefreshTokenPersistence } from "@lib/auth/persist-refresh-listener";

export default function Layout() {
  const [loaded] = useFonts({ Moul_400Regular });
  useEffect(() => {
    const detach = attachRefreshTokenPersistence();
    return detach;
  }, []);
  if (!loaded) return null;



  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: "#090909"}}>
        <LinearGradient
          colors={["#0a0a0a", "#000000"]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "transparent" },
            animation: "fade",                // transisi antar screen mulus
            animationDuration: 200,
            gestureEnabled: true,
          }}
        >
        </Stack>
      </View>
    </SafeAreaProvider>
  );
}