import React from "react";
import { LinearGradient } from "expo-linear-gradient";
import BackHeader from "@ui/BackHeader";
import RateThisApp from "@ui/RateThisApp";
import { C } from "@components/auth/AuthTokens";

export default function CustomerRateThisAppPage() {

  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={{ flex: 1 }}
    >
      <BackHeader title="Rate This App" backTo="/customer/profile" />
  
      <RateThisApp />
    </LinearGradient>
  );
}
