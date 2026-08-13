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
import * as Notifications from "expo-notifications";
import { useTheme } from "@hooks/useTheme";
import TrainerTabBar from "@components/trainer/TrainerTabBar";
import AppLockGate from "@components/security/AppLockGate";
import EventPopup from "@components/ui/EventPopup";
import { goToBookingDetail } from "@lib/trainer/bookingNavigation";

export default function Layout() {
  useUserPresence();
  const [loaded] = useFonts({ Moul_400Regular });
  const { colors } = useTheme();

  useEffect(() => {
    // Pasang kedua listener, dan detach saat unmount
    const detachRefresh = attachRefreshTokenPersistence();
    const detachEnsureRole = attachEnsureRoleOnSignIn();

    // Handle push notification tap for trainer
    const responseListener = Notifications.addNotificationResponseReceivedListener((response) => {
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
      } else if (data?.type === "pending_confirm_reminder" && data?.booking_id) {
        goToBookingDetail(String(data.booking_id), "");
      } else if (data?.booking_id) {
        router.push({ pathname: "/trainer/history", params: { openBookingId: String(data.booking_id) } });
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
              dan setelah 2 menit tanpa interaksi. */}
          <AppLockGate role="trainer">
          <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <LinearGradient
              colors={colors.gradient}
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
            <TrainerTabBar />
            <EventPopup role="trainer" />
          </View>
          </AppLockGate>
        </SafeAreaProvider>
      </CopilotProvider>
    </GestureHandlerRootView>
  );
}
