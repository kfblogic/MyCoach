// components/modal/BookingTncModal.tsx
// Figma_Customer/Home/Terms & Conditions for Coach Booking.png
import React, { useEffect, useRef, useState } from "react";
import { Modal, View, Text, TouchableOpacity, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import CrossSvg from "@icons/cross.svg";

const CloseIcon = svgIcon(CrossSvg);

type Props = {
  visible: boolean;
  onClose: () => void;
  onAccept: () => void;
  onDecline: () => void;
  title?: string;
};

const SECTIONS: { heading: string; bullets: string[] }[] = [
  {
    heading: "1) Customer Safety & Protection",
    bullets: [
      "Never share your OTP, password, or verification code with anyone (including the coach).",
      "Ensure the training location is safe. If the session takes place at home, it is recommended that a family member or friend is aware of it.",
      "Keep your valuables secure.",
      "If you feel uncomfortable at any time, stop the session and contact support/the platform.",
    ],
  },
  {
    heading: "2) Schedule, Attendance, and Communication",
    bullets: [
      "Ensure your address and phone number are accurate so the coach can contact you.",
      "Schedule changes are subject to the platform's policies (depending on booking status and session start time).",
      "Delays may affect the session duration in accordance with operational policies.",
    ],
  },
  {
    heading: "3) Refund Policy",
    bullets: [
      "If a booking is canceled and meets the platform's refund requirements, the refund will be processed within a maximum of 3 business days.",
      "Funds will be returned to the original payment method (or according to the payment gateway's policy).",
      "Certain taxes and service fees may be non-refundable based on the payment provider's policy.",
    ],
  },
];

export default function BookingTncModal({
  visible,
  onClose,
  onAccept,
  onDecline,
  title = "Terms & Conditions for Coach Booking",
}: Props) {
  const insets = useSafeAreaInsets();
  const [atBottom, setAtBottom] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const onScroll = (e: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 24) setAtBottom(true);
  };

  useEffect(() => {
    if (!visible) return;
    setAtBottom(false);
    requestAnimationFrame(() => {
      try {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      } catch {}
    });
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />

        <View
          style={{
            backgroundColor: C.bg,
            borderTopLeftRadius: cw(5),
            borderTopRightRadius: cw(5),
            paddingHorizontal: cw(4.3),
            paddingTop: cw(5),
            paddingBottom: insets.bottom + cw(3),
            maxHeight: hp("88%"),
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(4.4), color: C.textPrimary }}>
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <CloseIcon size={cw(4.6)} color={C.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            ref={scrollRef}
            onScroll={onScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            style={{ marginTop: cw(3) }}
          >
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.textPrimary }}>
              Please read to the bottom to enable the Accept button
            </Text>
            <Text
              style={{
                fontFamily: F.body,
                fontSize: cw(3.4),
                color: C.textSecondary,
                lineHeight: cw(5.2),
                marginTop: cw(1.4),
              }}
            >
              By proceeding with a coach booking, you agree to the following terms:
            </Text>

            {SECTIONS.map((section) => (
              <View key={section.heading} style={{ marginTop: cw(4) }}>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.primary }}>
                  {section.heading}
                </Text>
                {section.bullets.map((bullet) => (
                  <View key={bullet} style={{ flexDirection: "row", marginTop: cw(1.8) }}>
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary }}>{"•  "}</Text>
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: F.body,
                        fontSize: cw(3.4),
                        color: C.textSecondary,
                        lineHeight: cw(5.2),
                      }}
                    >
                      {bullet}
                    </Text>
                  </View>
                ))}
              </View>
            ))}

            <View style={{ marginTop: cw(4) }}>
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.primary }}>4) Agreement</Text>
              <Text
                style={{
                  fontFamily: F.body,
                  fontSize: cw(3.4),
                  color: C.textSecondary,
                  lineHeight: cw(5.2),
                  marginTop: cw(1.4),
                }}
              >
                By clicking Accept, you confirm that you have read, understood, and agreed to all the terms above.
              </Text>
            </View>

            <View style={{ height: cw(6) }} />
          </ScrollView>

          <View style={{ flexDirection: "row", gap: cw(3), marginTop: cw(3) }}>
            <TouchableOpacity
              onPress={onDecline}
              activeOpacity={0.85}
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: C.primary,
                borderRadius: cw(3.2),
                paddingVertical: cw(3.8),
                alignItems: "center",
              }}
            >
              <Text style={{ fontFamily: F.bodyMedium, fontSize: cw(4), color: C.primary }}>Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onAccept}
              disabled={!atBottom}
              activeOpacity={0.85}
              style={{
                flex: 1,
                backgroundColor: C.primary,
                borderRadius: cw(3.2),
                paddingVertical: cw(3.8),
                alignItems: "center",
                opacity: atBottom ? 1 : 0.5,
              }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.bg }}>Accept</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
