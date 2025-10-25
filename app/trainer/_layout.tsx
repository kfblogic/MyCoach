import React from "react";
import { Stack } from "expo-router";
import { Protected } from "../../lib/guards";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function TrainerLayout() {
  return (
    <Protected requiredRole="trainer" redirectOnDeny="/login">
      <Stack screenOptions={{ headerShown: false }}>
      </Stack>
    </Protected>
  );
}