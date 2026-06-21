import React, { useEffect } from "react";
import { Stack, router } from "expo-router";
import { Protected } from "@lib/guards";
import { CopilotProvider } from "react-native-copilot";
import * as Notifications from "expo-notifications";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function CustomerLayout() {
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
      <Protected requiredRole="customer" redirectOnDeny="/login">
        <Stack screenOptions={{ headerShown: false }}></Stack>
      </Protected>
    </CopilotProvider>
  );
}
