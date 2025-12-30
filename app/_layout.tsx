// app/_layout.tsx
import "../global.css";

import "./globalLogger";

import React, { useEffect } from "react";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts, Moul_400Regular } from "@expo-google-fonts/moul";
import { View, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { attachRefreshTokenPersistence } from "@lib/auth/persist-refresh-listener";
import { attachEnsureRoleOnSignIn } from "@lib/auth/on-auth-bootstrap";
import { useUserPresence } from "@hooks/useUserPresence";
import FullScreenMaintenanceModal from "@components/modal/MaintenanceModal";
import { useMaintenanceGate } from "@hooks/useMaintenanceGate";

export default function Layout() {
  useUserPresence();
  const [loaded] = useFonts({ Moul_400Regular });

  const {
    maintenanceVisible,
    maintenancePayload,
    retryMaintenance,
    dismissMaintenance,
  } = useMaintenanceGate();

  useEffect(() => {
    const detachRefresh = attachRefreshTokenPersistence();
    const detachEnsureRole = attachEnsureRoleOnSignIn();
    return () => {
      detachRefresh?.();
      detachEnsureRole?.();
    };
  }, []);

  if (!loaded) return null;

  return (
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
        <FullScreenMaintenanceModal
          visible={!!maintenanceVisible}
          onClose={dismissMaintenance}
          title={maintenancePayload?.title}
          subtitle={maintenancePayload?.subtitle}
          message={maintenancePayload?.message}
          etaText={maintenancePayload?.etaText}
          reasonItems={maintenancePayload?.reasonItems}
          showRetry
          onRetry={retryMaintenance}
          // kalau forced maintenance (allow_close=false), kamu bisa ubah teks tombol:
          primaryText={maintenancePayload?.allow_close === false ? "Coba Lagi" : "Mengerti"}
          onPrimary={maintenancePayload?.allow_close === false ? retryMaintenance : dismissMaintenance}
        />
      </View>
    </SafeAreaProvider>
  );
}
