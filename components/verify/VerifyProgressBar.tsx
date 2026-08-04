// components/verify/VerifyProgressBar.tsx
// Progress bar 3-segmen Figma "Verify Your ID" (Upload e-KTP -> Verify Details -> Selfie).
import React from "react";
import { View } from "react-native";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { C } from "@components/auth/AuthTokens";

export default function VerifyProgressBar({ step }: { step: 1 | 2 | 3 }) {
  return (
    <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: wp(6), marginTop: 14, marginBottom: 6 }}>
      {[1, 2, 3].map((s) => (
        <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: s <= step ? C.primary : C.border }} />
      ))}
    </View>
  );
}
