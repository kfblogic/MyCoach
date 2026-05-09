// app/_layout.tsx
import "../global.css";
import "./globalLogger";

import React, { useEffect, useCallback } from "react";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts, Moul_400Regular } from "@expo-google-fonts/moul";
import { View, StyleSheet, Alert, BackHandler, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";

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
  } = useMaintenanceGate();

  const exitAppSafely = useCallback(() => {
    if (Platform.OS === "android") {
      BackHandler.exitApp();
      return;
    }

    Alert.alert(
      "Maintenance",
      "Aplikasi sedang maintenance. Silakan tutup aplikasi secara manual (swipe up dari App Switcher), lalu coba lagi nanti.",
      [{ text: "OK" }]
    );
  }, []);

  useEffect(() => {
    const detachRefresh = attachRefreshTokenPersistence();
    const detachEnsureRole = attachEnsureRoleOnSignIn();
    return () => {
      detachRefresh?.();
      detachEnsureRole?.();
    };
  }, []);

  // ✅ Minta izin notifikasi secara global saat aplikasi pertama kali dibuka
  useEffect(() => {
    (async () => {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      if (existingStatus !== "granted") {
        await Notifications.requestPermissionsAsync();
      }

      // Konfigurasi agar notifikasi muncul saat app sedang dibuka
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
    })();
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

        {/* ✅ GLOBAL MAINTENANCE MODAL */}
        <FullScreenMaintenanceModal
          visible={!!maintenanceVisible}
          // onClose dipakai juga untuk Android back (onRequestClose) → exit
          onClose={exitAppSafely}
          title={maintenancePayload?.title}
          subtitle={maintenancePayload?.subtitle}
          message={maintenancePayload?.message}
          etaText={maintenancePayload?.etaText}
          reasonItems={maintenancePayload?.reasonItems}
          showRetry
          onRetry={retryMaintenance}
          primaryText="Mengerti"
          onPrimary={exitAppSafely}
        />
      </View>
    </SafeAreaProvider>
  );
}
