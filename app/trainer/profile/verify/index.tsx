import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { router } from "expo-router";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

export default function VerifyIdentityTrainer() {
  const { theme, colors } = useTheme();
  const textClass = theme === "light" ? "text-[#0a0a0a]" : "text-white";
  const subtextClass = theme === "light" ? "text-gray-700" : "text-[#c9a84a]";
  const {
    loading,
    status, 
    hasIdCard,
    hasFace,
  } = useVerificationStatus({ withCertificate: true });
  const isIdLocked = status === "pending" || status === "approved";

  // Checkmark hanya tampil jika BUKAN rejected & BUKAN empty
  const showIdCheck =
    hasIdCard && hasFace && status !== "rejected" && status !== "empty";

  const goBack = () => router.push("/trainer/profile");

  const goIdCard = () => {
    if (isIdLocked) {
      const msg =
        status === "approved"
          ? "Verifikasi kamu sudah DISETUJUI. Data ID card tidak dapat diubah."
          : "Data kamu sudah terkirim dan sedang ditinjau. Kamu tidak bisa mengubah data sementara status masih PENDING.";
      showAppAlert({ type: "warning", title: "Tidak dapat mengubah data", message: msg });
      return;
    }
    router.push("/trainer/profile/verify/data");
  };

  return (
    <LinearGradient
      colors={colors.gradient}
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
          className="rounded-full border"
          style={{ padding: wp(2.5), backgroundColor: colors.iconSurface, borderColor: colors.border }}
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
        <Text className={`${subtextClass} mt-2`}>
          Upload your ID card, selfie, and certificates to complete trainer
          verification.
        </Text>

        {loading && (
          <Text className={`${subtextClass} mt-2`}>
            Checking verification status...
          </Text>
        )}

        {!loading && status !== "empty" && (
          <Text className={`${subtextClass} mt-2`}>
            Status: {status.toUpperCase()}
          </Text>
        )}
      </View>

      {/* ID Card */}
      <TouchableOpacity
        onPress={goIdCard}
        disabled={isIdLocked}
        className="flex-row items-center justify-between border rounded-xl px-5 py-4 mx-6 mt-10"
        style={{ opacity: isIdLocked ? 0.6 : 1, backgroundColor: colors.surface, borderColor: colors.border }}
      >
        <View className="flex-row items-center space-x-3">
          <Ionicons name="card" size={24} color="#d6b25e" />
          <Text className={`${textClass} text-base font-medium ml-2`}>
            ID card & Selfie
          </Text>
        </View>
        {showIdCheck && (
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
