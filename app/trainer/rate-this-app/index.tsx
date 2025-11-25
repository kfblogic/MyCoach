import React from "react";
import { Alert, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import BackHeader from "@ui/BackHeader";
import RateThisApp from "@ui/RateThisApp";

export default function TrainerRateThisAppPage() {
  const handleSubmit = async (data: any) => {
    // 🛑 Kirim ke database khusus trainer
    console.log("Trainer feedback:", data);

    Alert.alert("Thank you!", "Your feedback as a trainer has been submitted.");
  };

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <BackHeader title="Rate This App" backTo="/trainer/profile" />

      <View style={{ flex: 1 }}>
        <RateThisApp
          onSubmit={handleSubmit}
        />
      </View>
    </LinearGradient>
  );
}
