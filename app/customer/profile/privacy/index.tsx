// customer/profile/privacy/index.tsx
import React from "react";
import PrivacyScreen from "@ui/PrivacyScreen";

export default function CustomerPrivacyScreen() {
  return (
    <PrivacyScreen
      backTo="/customer/profile"
      basePath="/customer/profile/privacy"
      showPin={false} // customer tidak punya PIN menu
    />
  );
}
