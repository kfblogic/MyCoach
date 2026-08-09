// app/customer/privacy-policy/index.tsx — Figma_Customer/Profile/Privacy Policy.png
// Halaman legal read-only. Menu "Privacy Policy" customer dulu mengarah ke
// /customer/profile/privacy — itu layar SETELAN KEAMANAN (password/biometrik),
// bukan dokumen kebijakan. Salah kaprah yang sama pernah diperbaiki di sisi trainer.
import React from "react";
import { ScrollView, Text, View } from "react-native";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";

// Teks mengikuti Figma_Customer/Profile/Privacy Policy.png (judul bernomor + bullet).
// Beda dari Figma: baris "Please read to the bottom to enable the Accept button"
// tidak dipakai — layar ini dibuka dari menu Profile sebagai dokumen baca-saja,
// tombol Accept-nya hidup di TNC saat checkout, bukan di sini.
const INTRO = "By proceeding with a coach booking, you agree to the following terms:";

const SECTIONS: { title: string; body: string[]; paragraph?: string }[] = [
  {
    title: "1) Customer Safety & Protection",
    body: [
      "Never share your OTP, password, or verification code with anyone (including the coach).",
      "Ensure the training location is safe. If the session takes place at home, it is recommended that a family member or friend is aware of it.",
      "Keep your valuables secure.",
      "If you feel uncomfortable at any time, stop the session and contact support/the platform.",
    ],
  },
  {
    title: "2) Schedule, Attendance, and Communication",
    body: [
      "Ensure your address and phone number are accurate so the coach can contact you.",
      "Schedule changes are subject to the platform's policies (depending on booking status and session start time).",
      "Delays may affect the session duration in accordance with operational policies.",
    ],
  },
  {
    title: "3) Refund Policy",
    body: [
      "If a booking is canceled and meets the platform's refund requirements, the refund will be processed within a maximum of 3 business days.",
      "Funds will be returned to the original payment method (or according to the payment gateway's policy).",
      "Certain taxes and service fees may be non-refundable based on the payment provider's policy.",
    ],
  },
  {
    title: "4) Agreement",
    body: [],
    paragraph:
      "By continuing to use MyCoach, you confirm that you have read, understood, and agreed to all the terms above.",
  },
];

export default function CustomerPrivacyPolicy() {
  const headerTop = useHeaderContentTop();

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" title="Privacy Policy" hideChat forceDark />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: cw(4.3), paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={{
            fontFamily: F.body,
            fontSize: cw(3.5),
            color: C.textPrimary,
            lineHeight: cw(5.4),
            marginBottom: hp("2.4%"),
          }}
        >
          {INTRO}
        </Text>

        {SECTIONS.map((s) => (
          <View key={s.title} style={{ marginBottom: hp("2.6%") }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.7), color: C.primary, marginBottom: cw(2) }}>
              {s.title}
            </Text>
            {s.body.map((line, i) => (
              <View key={i} style={{ flexDirection: "row", marginBottom: cw(1.6) }}>
                <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, lineHeight: cw(5.4) }}>
                  {"•  "}
                </Text>
                <Text
                  style={{
                    flex: 1,
                    fontFamily: F.body,
                    fontSize: cw(3.4),
                    color: C.textSecondary,
                    lineHeight: cw(5.4),
                  }}
                >
                  {line}
                </Text>
              </View>
            ))}
            {s.paragraph ? (
              <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, lineHeight: cw(5.4) }}>
                {s.paragraph}
              </Text>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
