// app/trainer/profile/verify/data/selfie-intro.tsx
// Figma "Verify Your ID" step 3/3 — "Take a Selfie with your e-KTP" guidelines, lalu buka
// kamera (scanFace). Submit verifikasi terjadi setelah foto ini diterima (lihat scanFace.tsx).
import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "@components/auth/AuthTokens";
import { CheckIcon } from "@lib/icons";
import VerifyProgressBar from "@components/verify/VerifyProgressBar";

const GUIDELINES = [
  "Hold your e-KTP below your face",
  "Look directly at the camera",
  "Ensure good lighting",
  "Keep your face and e-KTP fully visible",
];

export default function SelfieIntro() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: wp(6), paddingTop: insets.top + 12 }}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace("/trainer/profile/verify/data")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeftIcon size={wp(5)} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={{ color: C.textPrimary, fontSize: wp(4.6), marginLeft: wp(3) }}>Verify Your ID</Text>
      </View>

      <VerifyProgressBar step={3} />

      <View style={{ paddingHorizontal: wp(6), marginTop: hp(2.5) }}>
        <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(6.6) }}>TAKE A SELFIE WITH YOUR E-KTP</Text>
        <Text style={{ color: C.textSecondary, fontSize: wp(3.5), marginTop: 8, lineHeight: wp(5) }}>
          Take a selfie while holding your e-KTP next to your face. Make sure both your face and e-KTP are clearly visible.
        </Text>

        <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: wp(4), marginTop: hp(3.5), marginBottom: hp(1.5) }}>Upload Guidelines</Text>
        {GUIDELINES.map((g) => (
          <View key={g} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <CheckIcon size={14} color={C.primary} />
            <Text style={{ color: C.textSecondary, fontSize: wp(3.5), flex: 1 }}>{g}</Text>
          </View>
        ))}
      </View>

      <View style={{ flex: 1 }} />

      <View style={{ paddingHorizontal: wp(6), paddingBottom: insets.bottom + hp(2) }}>
        <TouchableOpacity
          onPress={() => router.push("/trainer/profile/verify/data/scanFace")}
          activeOpacity={0.9}
          style={{ backgroundColor: C.primary, borderRadius: 999, paddingVertical: hp(1.8), alignItems: "center" }}
        >
          <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Take a Selfie</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
