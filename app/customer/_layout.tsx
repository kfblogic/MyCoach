import React, { useEffect } from "react";
import { Stack, router, usePathname } from "expo-router";
import { View } from "react-native";
import { CopilotProvider } from "react-native-copilot";
import * as Notifications from "expo-notifications";

import { Protected } from "@lib/guards";
import { CustomerNavbar } from "@components/customer/CustomerNavbar";

export const unstable_settings = {
  initialRouteName: "index",
};

const CUSTOMER_NAVBAR_ROUTES = [
  "/customer",
  "/customer/",
  "/customer/message/CustomerChatList",
  "/customer/activity",
  "/customer/activity/",
  "/customer/profile",
  "/customer/profile/",
];

export default function CustomerLayout(): React.ReactNode {
  const pathname = usePathname();

  const showNavbar = CUSTOMER_NAVBAR_ROUTES.some(
    (route) => pathname === route,
  );

  useEffect(() => {
    const responseListener =
      Notifications.addNotificationResponseReceivedListener((response) => {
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
    <Protected
      requiredRole="customer"
      redirectOnDeny="/login"
    >
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              backgroundColor: "transparent",
            },
          }}
        />

        {showNavbar ? (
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
            <CustomerNavbar />
          </View>
        ) : null}
      </View>
    </Protected>
  </CopilotProvider>
);
}