import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import { C, F } from "./AuthTokens";
import { BackIcon } from "./icons";

type Props = {
  segments: number;
  activeIndex: number; // 1-based, how many segments are filled
  title?: string;
  onBack?: () => void;
  onSkip?: () => void;
  showBack?: boolean;
};

export default function AuthStepShell({ segments, activeIndex, title, onBack, onSkip, showBack = true }: Props) {
  return (
    <View style={{ paddingHorizontal: wp("5%"), paddingTop: hp("1%"), paddingBottom: hp("1.5%") }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {showBack ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onBack}
            style={{
              width: wp("10%"),
              height: wp("10%"),
              borderRadius: wp("5%"),
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: C.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BackIcon size={18} color={C.primary} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: wp("10%") }} />
        )}

        {!!title && (
          <Text
            numberOfLines={1}
            style={{ fontFamily: F.heading, fontSize: RFValue(18), color: C.textPrimary, letterSpacing: 0.5, marginLeft: wp("3%"), flex: 1 }}
          >
            {title}
          </Text>
        )}

        {!title && <View style={{ flex: 1 }} />}

        {onSkip && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onSkip}
            style={{
              borderWidth: 1,
              borderColor: C.border,
              borderRadius: 8,
              paddingHorizontal: wp("3%"),
              paddingVertical: hp("0.6%"),
            }}
          >
            <Text style={{ fontFamily: F.body, fontSize: RFValue(12), color: C.textMuted }}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ flexDirection: "row", gap: 6, marginTop: hp("1.5%") }}>
        {Array.from({ length: segments }).map((_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 3,
              backgroundColor: i < activeIndex ? C.stepActive : C.stepInactive,
              borderRadius: 4,
            }}
          />
        ))}
      </View>
    </View>
  );
}
