//app/trainer/_layout.tsx
import React, { useEffect } from "react";
import { Stack, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts, Moul_400Regular } from "@expo-google-fonts/moul";
import { View, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { attachRefreshTokenPersistence } from "@lib/auth/persist-refresh-listener";
import { attachEnsureRoleOnSignIn } from "@lib/auth/on-auth-bootstrap";
import { useUserPresence } from "@hooks/useUserPresence";
import { CopilotProvider } from "react-native-copilot";
import { Notifications } from "@lib/notifications/safeNotifications";
import { C } from "@components/auth/AuthTokens";
import { useTheme } from "@hooks/useTheme";
import TrainerTabBar from "@components/trainer/TrainerTabBar";
import AppLockGate from "@components/security/AppLockGate";
import EventPopup from "@components/ui/EventPopup";
import { goToBookingDetail } from "@lib/trainer/bookingNavigation";

export default function Layout() {
  useUserPresence();
  const [loaded] = useFonts({ Moul_400Regular });

  useEffect(() => {
    // Pasang kedua listener, dan detach saat unmount
    const detachRefresh = attachRefreshTokenPersistence();
    const detachEnsureRole = attachEnsureRoleOnSignIn();

    // Handle push notification tap for trainer
    const responseListener = Notifications.addNotificationResponseReceivedListener((response: any) => {
      const data = response.notification.request.content.data;
      if (data?.type === "chat" && data?.customerId) {
        router.push({
          pathname: "/trainer/message",
          params: {
            otherName: String(data.otherName || "Customer"),
            meRole: "trainer",
            customerId: String(data.customerId),
            conversationId: String(data.conversationId || ""),
          },
        });
      } else if (data?.booking_id) {
        // new_booking_request, pending_confirm_reminder, booking_cancelled, dst —
        // semua notifikasi bertautan booking diarahkan ke detail booking-nya
        // (bukan lagi /trainer/history lama). Booking yang sudah cancelled
        // dibawa goToBookingDetail ke layar cancelled full-screen-nya sendiri.
        goToBookingDetail(String(data.booking_id), data?.type === "booking_cancelled" ? "cancelled" : "");
      } else {
        router.push("/trainer/notification");
      }
    });

    return () => {
      detachRefresh?.();
      detachEnsureRole?.();
      responseListener.remove();
    };
  }, []);

  if (!loaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <CopilotProvider>
        <SafeAreaProvider>
          {/* Semua area trainer dikunci PIN: setelah login, setiap app dibuka lagi,
              dan setelah 15 menit (IDLE_MINUTES) tanpa interaksi. */}
          <AppLockGate role="trainer">
          <View style={{ flex: 1, backgroundColor: C.bg }}>
            <LinearGradient colors={[C.bg, C.bg]} style={StyleSheet.absoluteFill} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
                animation: "fade",
                animationDuration: 200,
                gestureEnabled: true,
              }}
            />
            <TrainerTabBar />
            <EventPopup role="trainer" />
          </View>
          </AppLockGate>
        </SafeAreaProvider>
      </CopilotProvider>
    </GestureHandlerRootView>
  );
}
