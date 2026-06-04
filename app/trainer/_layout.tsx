import React, { useEffect } from "react";
import { Stack, router, usePathname } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts, Moul_400Regular } from "@expo-google-fonts/moul";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { CopilotProvider } from "react-native-copilot";
import * as Notifications from "expo-notifications";

import { attachRefreshTokenPersistence } from "@lib/auth/persist-refresh-listener";
import { attachEnsureRoleOnSignIn } from "@lib/auth/on-auth-bootstrap";
import { useUserPresence } from "@hooks/useUserPresence";
import { useTheme } from "@hooks/useTheme";
import { TrainerNavbar } from "@components/trainer/TrainerNavbar";

const TRAINER_NAVBAR_ROUTES = [
  "/trainer",
  "/trainer/",
  "/trainer/message/TrainerChatList",
  "/trainer/trainercalendar",
  "/trainer/trainercalendar/",
  "/trainer/profile",
  "/trainer/profile/",
];

export default function Layout(): React.ReactNode {
  useUserPresence();

  const pathname = usePathname();
  const [loaded] = useFonts({ Moul_400Regular });
  const { colors } = useTheme();

  const showNavbar = TRAINER_NAVBAR_ROUTES.some(
    (route) => pathname === route,
  );

  useEffect(() => {
    const detachRefresh = attachRefreshTokenPersistence();
    const detachEnsureRole = attachEnsureRoleOnSignIn();

    const responseListener =
      Notifications.addNotificationResponseReceivedListener((response) => {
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

          return;
        }

        if (data?.booking_id) {
          router.push({
            pathname: "/trainer/history",
            params: {
              openBookingId: String(data.booking_id),
            },
          });

          return;
        }

        router.push("/trainer/notification");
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
          <View
            style={{
              flex: 1,
              backgroundColor: colors.bg,
            }}
          >
            <LinearGradient
              colors={colors.gradient}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />

            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: {
                  backgroundColor: "transparent",
                },
                animation: "fade",
                animationDuration: 200,
                gestureEnabled: true,
              }}
            />

            {/* {showNavbar ? (
              <View
                pointerEvents="box-none"
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 100,
                  elevation: 100,
                }}
              >
                <TrainerNavbar />
              </View>
            ) : null} */}
          </View>
        </SafeAreaProvider>
      </CopilotProvider>
    </GestureHandlerRootView>
  );
}