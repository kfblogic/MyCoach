// app/trainer/profile/verify/data/upload-id.tsx
// Figma "Verify Your ID" step 1/3 — "Upload Your e-KTP" guidelines, lalu buka kamera (scanId).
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
  "Use the original e-KTP",
  "Capture the entire e-KTP in the frame",
  "Ensure all text is clear and readable",
  "Avoid glare, blur, or cropped edges",
];

export default function UploadIdIntro() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: wp(6), paddingTop: insets.top + 12 }}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace("/trainer/profile")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ArrowLeftIcon size={wp(5)} color={C.textPrimary} />
        </TouchableOpacity>
        <Text style={{ color: C.textPrimary, fontSize: wp(4.6), marginLeft: wp(3) }}>Verify Your ID</Text>
      </View>

      <VerifyProgressBar step={1} />

      <View style={{ paddingHorizontal: wp(6), marginTop: hp(2.5) }}>
        <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: wp(7) }}>UPLOAD YOUR E-KTP</Text>
        <Text style={{ color: C.textSecondary, fontSize: wp(3.5), marginTop: 8, lineHeight: wp(5) }}>
          Upload a clear photo of your e-KTP. We'll automatically extract your information to speed up the verification process.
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
          onPress={() => router.push("/trainer/profile/verify/data/scanId")}
          activeOpacity={0.9}
          style={{ backgroundColor: C.primary, borderRadius: 999, paddingVertical: hp(1.8), alignItems: "center" }}
        >
          <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Upload E-KTP</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
