import React from "react";
import LanguageList from "@ui/LanguageList";
import BackHeader from "@ui/BackHeader";
import { View } from "react-native";

export default function CustomerLanguage() {
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <BackHeader title="Language" backTo="/customer/profile" />

      <LanguageList
        title="Choose Your Language"
        onSelect={(lang: string) => console.log("Customer selected:", lang)}
      />
    </View>
  );
}
