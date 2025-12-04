//app/trainer/_layout.tsx
import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts, Moul_400Regular } from "@expo-google-fonts/moul";
import { View, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { attachRefreshTokenPersistence } from "@lib/auth/persist-refresh-listener";
import { attachEnsureRoleOnSignIn } from "@lib/auth/on-auth-bootstrap";
import { useUserPresence } from "@hooks/useUserPresence";
import { CopilotProvider } from "react-native-copilot";

export default function Layout() {
  useUserPresence();
  const [loaded] = useFonts({ Moul_400Regular });

  useEffect(() => {
    // Pasang kedua listener, dan detach saat unmount
    const detachRefresh = attachRefreshTokenPersistence();
    const detachEnsureRole = attachEnsureRoleOnSignIn();

    return () => {
      detachRefresh?.();
      detachEnsureRole?.();
    };
  }, []);

  if (!loaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <CopilotProvider>
        <SafeAreaProvider>
          <View style={{ flex: 1, backgroundColor: "#090909" }}>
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
                animation: "fade",
                animationDuration: 200,
                gestureEnabled: true,
              }}
            />
          </View>
        </SafeAreaProvider>
      </CopilotProvider>
    </GestureHandlerRootView>
  );
}
