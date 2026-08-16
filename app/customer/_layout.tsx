import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Stack, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Protected } from "@lib/guards";
import { CopilotProvider } from "react-native-copilot";
import * as Notifications from "expo-notifications";
import { useTheme } from "@hooks/useTheme";
import CustomerTabBar from "@components/customer/CustomerTabBar";
import EventPopup from "@components/ui/EventPopup";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function CustomerLayout() {
  const { colors } = useTheme();

  useEffect(() => {
    const responseListener = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;
      if (data?.type === "chat" && data?.trainerId) {
        router.push({
          pathname: "/customer/message",
          params: {
            otherName: String(data.otherName || "Coach"),
            meRole: "customer",
            trainerId: String(data.trainerId),
            conversationId: String(data.conversationId || ""),
          },
        });
      }
    });

    return () => {
      responseListener.remove();
    };
  }, []);

  return (
    <CopilotProvider>
      <Protected requiredRole="customer" redirectOnDeny="/sign-in">
        <SafeAreaProvider>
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
            {/* Rendered once here so the bar survives navigation; it hides
                itself on any route that is not a tab root. */}
            <CustomerTabBar />
            <EventPopup role="customer" />
          </View>
        </SafeAreaProvider>
      </Protected>
    </CopilotProvider>
  );
}
