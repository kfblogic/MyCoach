// app/trainer/privacy-policy/index.tsx
import React from "react";
import { View, Text, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C } from "@components/auth/AuthTokens";

const SECTIONS = [
  {
    title: "1) Customer Safety & Protection",
    points: [
      "Never share your OTP, password, or verification code with anyone (including the coach).",
      "Ensure the training location is safe. If the session takes place at home, it is recommended that a family member or friend is aware of it.",
      "Keep your valuables secure.",
      "If you feel uncomfortable at any time, stop the session and contact support/the platform.",
    ],
  },
  {
    title: "2) Schedule, Attendance, and Communication",
    points: [
      "Ensure your address and phone number are accurate so the coach can contact you.",
      "Schedule changes are subject to the platform's policies (depending on booking status and session start time).",
      "Delays may affect the session duration in accordance with operational policies.",
    ],
  },
  {
    title: "3) Refund Policy",
    points: [
      "If a booking is canceled and meets the platform's refund requirements, the refund will be processed within a maximum of 3 business days.",
      "Funds will be returned to the original payment method (or according to the payment gateway's policy).",
      "Certain taxes and service fees may be non-refundable based on the payment provider's policy.",
    ],
  },
];

export default function PrivacyPolicyScreen() {
  const headerTop = useHeaderContentTop();
  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, paddingHorizontal: wp(5) }}>
      <HeaderActions backTo="/trainer/profile" title="Privacy Policy" hideChat forceDark />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: headerTop, paddingBottom: hp(4) }}>
        {/* Layar ini read-only untuk trainer — tidak ada tombol Accept, dan trainer
            bukan pihak yang melakukan booking coach. */}
        <Text style={{ color: C.textPrimary, fontWeight: "700", marginBottom: 6 }}>
          Terms that apply to every session you deliver
        </Text>
        <Text style={{ color: C.textSecondary, marginBottom: 20, lineHeight: 20 }}>
          By accepting bookings on MyCoach, you agree to the following terms:
        </Text>

        {SECTIONS.map((section) => (
          <View key={section.title} style={{ marginBottom: 20 }}>
            <Text style={{ color: C.primary, fontWeight: "700", marginBottom: 8 }}>{section.title}</Text>
            {section.points.map((p, i) => (
              <Text key={i} style={{ color: C.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 6 }}>
                {"•"} {p}
              </Text>
            ))}
          </View>
        ))}

        <Text style={{ color: C.primary, fontWeight: "700", marginBottom: 8 }}>4) Agreement</Text>
        <Text style={{ color: C.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 40 }}>
          Continuing to accept bookings on MyCoach means you have read, understood, and agreed to all the terms above.
        </Text>
      </ScrollView>
    </LinearGradient>
  );
}
