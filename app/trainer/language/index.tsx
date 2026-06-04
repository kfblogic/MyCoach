import React from "react";
import LanguageList from "@ui/LanguageList";
import BackHeader from "@ui/BackHeader";
import { View } from "react-native";

export default function TrainerLanguage() {
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <BackHeader title="Language" backTo="/trainer/profile" />

      <LanguageList
        title="Choose Your Language"
        onSelect={(lang: string) => console.log("Trainer selected:", lang)}
      />
    </View>
  );
}
