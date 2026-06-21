import React from "react";
import { View } from "react-native";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import RateThisApp from "@ui/RateThisApp";

export default function TrainerRateThisAppPage() {

  return (
    <GradientPage>
      <BackHeader title="Rate This App" backTo="/trainer/profile" />

      <View style={{ flex: 1 }}>
        <RateThisApp/>
      </View>
    </GradientPage>
  );
}
