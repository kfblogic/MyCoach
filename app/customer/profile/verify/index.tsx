import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { router } from "expo-router";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { showAppAlert } from "@components/ui/AppAlert";

export default function VerifyIdentityCustomer() {
  const { loading, status, hasIdCard, hasFace } =
    useVerificationStatus({ withCertificate: false });

  const isLocked = status === "pending" || status === "approved";

  const showCheck =
    hasIdCard && hasFace && status !== "rejected" && status !== "empty";

  const goBack = () => router.back();

  const goIdCard = () => {
    if (isLocked) {
      const msg =
        status === "approved"
          ? "Verifikasi kamu sudah DISETUJUI. Data ID card tidak dapat diubah."
          : "Data kamu sudah terkirim dan sedang ditinjau. Kamu tidak bisa mengubah data sementara status masih PENDING.";
      showAppAlert({ type: "warning", title: "Tidak dapat mengubah data", message: msg });
      return;
    }
    router.push("/customer/profile/verify/data");
  };

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      {/* Header */}
      <View
        className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
        style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30"
          style={{ padding: wp(2.5) }}
          onPress={goBack}
        >
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      {/* Title + Status */}
      <View className="px-6 mt-40">
        <Text className="text-[#d6b25e] text-2xl font-bold">
          Verify your identity
        </Text>
        <Text className="text-[#c9a84a] mt-2">
          Account verification is required using your ID card and selfie.
        </Text>

        {loading && (
          <Text className="text-[#c9a84a] mt-2">
            Checking verification status...
          </Text>
        )}

        {!loading && status !== "empty" && (
          <Text className="text-[#c9a84a] mt-2">
            Status: {status.toUpperCase()}
          </Text>
        )}
      </View>

      {/* ID Card */}
      <TouchableOpacity
        onPress={goIdCard}
        disabled={isLocked}
        className="flex-row items-center justify-between rounded-xl px-5 py-4 mx-6 mt-10"
        style={{
          borderWidth: 1,
          borderColor: "#a07c2d",
          opacity: isLocked ? 0.5 : 1,
        }}
      >
        <View className="flex-row items-center space-x-3">
          <Ionicons name="card" size={24} color="#d6b25e" />
          <Text className="text-white text-base font-medium ml-2">
            ID card & Selfie
          </Text>
        </View>
        {showCheck && (
          <Animated.View entering={FadeIn} exiting={FadeOut}>
            <Ionicons name="checkmark-circle" size={26} color="#22c55e" />
          </Animated.View>
        )}
      </TouchableOpacity>

      {/* Bottom indicator */}
      <View className="absolute bottom-3 w-full items-center">
        <View className="w-36 h-1 bg-white/70 rounded-full" />
      </View>
    </LinearGradient>
  );
}
