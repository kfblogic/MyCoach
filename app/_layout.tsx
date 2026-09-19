// app/_layout.tsx
import "../global.css";
import "./globalLogger";

import React, { useEffect, useCallback } from "react";
import { Stack, router, type ErrorBoundaryProps } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts, Moul_400Regular } from "@expo-google-fonts/moul";
import { BebasNeue_400Regular } from "@expo-google-fonts/bebas-neue";
// TODO: OpenSauceOne_* pakai Inter sebagai pengganti sementara — ganti ke file
// asli Open Sauce One (Fontshare) di assets/fonts/OpenSauceOne/ saat tersedia.
import {
  Inter_400Regular as OpenSauceOne_400Regular,
  Inter_500Medium as OpenSauceOne_500Medium,
  Inter_600SemiBold as OpenSauceOne_600SemiBold,
} from "@expo-google-fonts/inter";
import { View, Text, TouchableOpacity, StyleSheet, BackHandler, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";

import { attachRefreshTokenPersistence } from "@lib/auth/persist-refresh-listener";
import { attachEnsureRoleOnSignIn } from "@lib/auth/on-auth-bootstrap";
import { attachPushTokenCleanupOnSignOut } from "@lib/auth/registerPushToken";
import { useUserPresence } from "@hooks/useUserPresence";

import FullScreenMaintenanceModal from "@components/modal/MaintenanceModal";
import { useMaintenanceGate } from "@hooks/useMaintenanceGate";
import AppAlertHost, { showAppAlert } from "@components/ui/AppAlert";
import { ThemeProvider } from "@lib/ThemeContext";
import { checkForOtaUpdate } from "@lib/otaUpdate";
import { logErrorToServer } from "@lib/errorLogger";
import { C } from "@components/auth/AuthTokens";
import { loadDisplayPrefs, useDisplayKey } from "@lib/displayScale";
import { MAX_CONTENT_WIDTH } from "@lib/responsiveScreen";

/**
 * Error boundary global expo-router: error render di layar mana pun (mis. parameter rute tidak
 * valid) tidak lagi meninggalkan layar kosong permanen — user melihat pesan + tombol Coba Lagi/Kembali.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  React.useEffect(() => {
    logErrorToServer({ error, tag: "RootErrorBoundary" });
  }, [error]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Text style={{ color: C.textPrimary, fontSize: 20, fontWeight: "700", marginBottom: 8, textAlign: "center" }}>
        Terjadi kesalahan
      </Text>
      <Text style={{ color: C.textSecondary, fontSize: 14, textAlign: "center", marginBottom: 24 }}>
        Halaman ini tidak dapat ditampilkan. Coba lagi atau kembali ke halaman sebelumnya.
      </Text>
      <TouchableOpacity
        onPress={retry}
        style={{ backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 28, marginBottom: 12, minWidth: 180, alignItems: "center" }}
      >
        <Text style={{ color: C.bg, fontWeight: "700" }}>Coba Lagi</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => { if (router.canGoBack()) router.back(); else router.replace("/"); }}
        style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 28, minWidth: 180, alignItems: "center" }}
      >
        <Text style={{ color: C.primary, fontWeight: "700" }}>Kembali</Text>
      </TouchableOpacity>
    </View>
  );
}

function RootLayoutContent() {
  // Ukuran Tampilan (Kecil/Normal/Besar): cw()/wp()/hp() dibaca saat render, jadi subtree
  // di-remount (key) begitu pilihan berubah supaya seluruh layar langsung memakai faktor baru.
  const displaySize = useDisplayKey();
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

    showAppAlert({
      type: "info",
      title: "Maintenance",
      message: "Aplikasi sedang maintenance. Silakan tutup aplikasi secara manual (swipe up dari App Switcher), lalu coba lagi nanti.",
      actions: [{ label: "OK" }],
    });
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={[C.bg, C.bg]} style={StyleSheet.absoluteFill} />

      {/* Kolom konten: di HP selebar layar (identik seperti sebelumnya); di tablet/iPad
          dibatasi & dipusatkan supaya UI tidak "ngezoom" (lihat lib/responsiveScreen.ts). */}
      <View
        key={displaySize}
        style={{ flex: 1, width: "100%", maxWidth: MAX_CONTENT_WIDTH, alignSelf: "center" }}
      >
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

      {/* ✅ GLOBAL MAINTENANCE MODAL */}
      <FullScreenMaintenanceModal
        visible={!!maintenanceVisible}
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

      {/* ✅ GLOBAL APP ALERT — popup tema konsisten, panggil showAppAlert() dari mana saja */}
      <AppAlertHost />
    </View>
  );
}

export default function Layout() {
  useUserPresence();
  const [loaded] = useFonts({
    Moul_400Regular,
    BebasNeue_400Regular,
    OpenSauceOne_400Regular,
    OpenSauceOne_500Medium,
    OpenSauceOne_600SemiBold,
  });

  // OTA update (EAS Update) — bug fix JS/bundle bisa nyampe ke user tanpa
  // lewat review Play Store/App Store, cukup `eas update --branch <channel>`.
  useEffect(() => {
    void checkForOtaUpdate();
    void loadDisplayPrefs();
  }, []);

  useEffect(() => {
    const detachRefresh = attachRefreshTokenPersistence();
    const detachEnsureRole = attachEnsureRoleOnSignIn();
    const detachPushCleanup = attachPushTokenCleanupOnSignOut();
    return () => {
      detachRefresh?.();
      detachEnsureRole?.();
      detachPushCleanup?.();
    };
  }, []);

  // ✅ Minta izin notifikasi secara global saat aplikasi pertama kali dibuka
  useEffect(() => {
    (async () => {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      if (existingStatus !== "granted") {
        await Notifications.requestPermissionsAsync();
      }

      // Channel "chat" harus ada di Android 8+ — push-chat-notification mengirim
      // channelId "chat"; tanpa channel terdaftar notifikasinya bisa tidak muncul.
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("chat", {
          name: "Chat",
          importance: Notifications.AndroidImportance.HIGH,
          sound: "default",
          vibrationPattern: [0, 250, 250, 250],
        });
      }

      // Konfigurasi agar notifikasi muncul saat app sedang dibuka
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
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
      <ThemeProvider>
        <RootLayoutContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

