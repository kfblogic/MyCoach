import React from "react";
import { View, Text, TouchableOpacity, StatusBar } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router } from "expo-router";
import { C, F } from "@components/auth/AuthTokens";
import { CoachReadyIcon } from "@components/auth/icons";

export default function TrainerReady() {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <SafeAreaView style={{ flex: 1, justifyContent: "center", paddingHorizontal: wp("9%") }}>
        <View style={{ alignItems: "center" }}>
          <CoachReadyIcon size={80} />
          <Text
            style={{
              fontFamily: F.heading,
              fontSize: RFValue(26),
              color: C.textPrimary,
              letterSpacing: 0.5,
              marginTop: hp("3%"),
              textAlign: "center",
            }}
          >
            YOUR COACH PROFILE IS READY!
          </Text>
          <Text
            style={{
              fontFamily: F.body,
              fontSize: RFValue(13),
              color: C.textSecondary,
              textAlign: "center",
              lineHeight: RFValue(13) * 1.5,
              marginTop: 10,
            }}
          >
            Based on your profile, clients can now discover your services and book training sessions with you
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.replace("/trainer")}
          style={{
            backgroundColor: C.primary,
            borderRadius: 12,
            paddingVertical: hp("1.8%"),
            alignItems: "center",
            justifyContent: "center",
            marginTop: hp("5%"),
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: "#1C1C1C", letterSpacing: 0.5 }}>
            Start Now
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}
