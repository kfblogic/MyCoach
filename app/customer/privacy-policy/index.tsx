// app/customer/privacy-policy/index.tsx — Figma_Customer/Profile/Privacy Policy.png
// Halaman legal read-only. Menu "Privacy Policy" customer dulu mengarah ke
// /customer/profile/privacy — itu layar SETELAN KEAMANAN (password/biometrik),
// bukan dokumen kebijakan. Salah kaprah yang sama pernah diperbaiki di sisi trainer.
import React from "react";
import { ScrollView, Text, View } from "react-native";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "Customer Safety",
    body: [
      "Never share your OTP, password, or verification code with anyone, including your coach.",
      "Make sure the training location is safe. If you train at home, let a family member or friend know.",
      "Keep your valuables secure during a session.",
      "If you feel unsafe or uncomfortable, stop the session and contact our support immediately.",
    ],
  },
  {
    title: "Schedule & Attendance",
    body: [
      "Make sure your address and phone number are correct so your coach can reach you.",
      "Schedule changes follow the platform policy and depend on the booking status and how close the session is.",
      "Arriving late may shorten the session according to operational policy.",
    ],
  },
  {
    title: "Refund Policy",
    body: [
      "If a booking is cancelled and meets the refund conditions, the refund is processed within a maximum of 3 working days.",
      "Refunds are returned to the original payment method, or as determined by the payment provider.",
      "Certain taxes and service fees may be non-refundable depending on the payment provider's policy.",
    ],
  },
  {
    title: "Your Data",
    body: [
      "We store your profile, health assessment, and booking history to personalise coaching recommendations.",
      "Your health assessment is shared with the coach you book so they can adjust the session safely.",
      "We do not sell your personal data to third parties.",
    ],
  },
  {
    title: "Agreement",
    body: [
      "By continuing to use MyCoach, you agree to the terms above.",
      "Questions about this policy can be sent to support@mycoachid.com.",
    ],
  },
];

export default function CustomerPrivacyPolicy() {
  const headerTop = useHeaderContentTop();

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" title="Privacy Policy" hideChat />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
      >
        {SECTIONS.map((s) => (
          <View key={s.title} style={{ marginBottom: hp("3%") }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.9), color: C.primary, marginBottom: cw(2) }}>
              {s.title}
            </Text>
            {s.body.map((line, i) => (
              <Text
                key={i}
                style={{
                  fontFamily: F.body,
                  fontSize: cw(3.2),
                  color: C.textSecondary,
                  lineHeight: cw(5.2),
                  marginBottom: cw(1.5),
                }}
              >
                {"•"}  {line}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
