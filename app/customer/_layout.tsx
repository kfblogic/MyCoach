import React from "react";
import { Stack } from "expo-router";
import { Protected } from "@lib/guards";
import { CopilotProvider } from "react-native-copilot";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function CustomerLayout() {
  return (
    <CopilotProvider>
      <Protected requiredRole="customer" redirectOnDeny="/login">
        <Stack screenOptions={{ headerShown: false }}></Stack>
      </Protected>
    </CopilotProvider>
  );
}
