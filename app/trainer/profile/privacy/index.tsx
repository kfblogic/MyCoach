// trainer/profile/privacy/index.tsx
import React from "react";
import PrivacyScreen from "@ui/PrivacyScreen";

export default function TrainerPrivacyScreen() {
  return (
    <PrivacyScreen
      backTo="/trainer/profile"
      basePath="/trainer/profile/privacy"
      showPin={true}
    />
  );
}
