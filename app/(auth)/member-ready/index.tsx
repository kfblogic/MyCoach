import React from "react";
import { View, Text, TouchableOpacity, StatusBar } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { C, F } from "@components/auth/AuthTokens";
import { WeightlifterIcon } from "@components/auth/icons";
import { useTranslation } from "@lib/i18n/useTranslation";

/**
 * "YOUR MEMBER PROFILE IS READY!" — customer counterpart of
 * app/(auth)/trainer-ready. Same weightlifter mark Figma uses on both.
 */
export default function MemberReady() {
  const { t } = useTranslation();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1, justifyContent: "center", paddingHorizontal: wp("7%") }}>
        <View style={{ alignItems: "center" }}>
          <WeightlifterIcon size={wp("22%")} color={C.primary} />
        </View>

        <Text
          style={{
            fontFamily: F.heading,
            fontSize: RFValue(26),
            color: C.textPrimary,
            textAlign: "center",
            letterSpacing: 0.5,
            marginTop: hp("3%"),
          }}
        >
          {t("cAuth", "memberReadyTitle")}
        </Text>

        <Text
          style={{
            fontFamily: F.body,
            fontSize: RFValue(13),
            color: C.textSecondary,
            textAlign: "center",
            marginTop: hp("1%"),
            lineHeight: RFValue(13) * 1.5,
          }}
        >
          {t("cAuth", "memberReadyBody")}
        </Text>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.replace("/customer")}
          style={{
            backgroundColor: C.primary,
            borderRadius: 12,
            paddingVertical: hp("1.8%"),
            alignItems: "center",
            marginTop: hp("4%"),
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.bg }}>
            {t("common", "startNow")}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}
