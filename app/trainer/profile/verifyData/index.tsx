// trainer/verifyData/index.tsx
import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router } from "expo-router";
import { supabase } from "@lib/supabase";

type VerifStatus = "pending" | "approved" | "rejected" | "empty";

export default function VerifyIdentity() {
  const [verified, setVerified] = useState({ idCard: false, certificate: false });
  const [status, setStatus] = useState<VerifStatus>("empty");
  const isPending = status === "pending";

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) return;

      // cek status & path KTP/Face di verifications
      const { data: v } = await supabase
        .from("verifications")
        .select("ktp_path, face_path, status")
        .eq("user_id", uid)
        .maybeSingle();

      if (v?.status) setStatus(v.status as VerifStatus);

      // cek sertifikat di tabel trainers (asumsi nama tabel "trainers" kolom "certificate" berupa array)
      const { data: t } = await supabase
        .from("trainers")
        .select("certificate")
        .eq("id", uid)
        .maybeSingle();

      setVerified({
        idCard: !!(v?.ktp_path),
        certificate: Array.isArray(t?.certificate) && (t!.certificate as any[]).length > 0
      });
    })();
  }, []);

  const goBack = () => router.push("/trainer/profile");

  const goIdCard = () => {
    if (isPending) {
      Alert.alert("Menunggu review", "Verifikasi kamu sedang diproses. Kamu tidak bisa mengubah data sementara status masih PENDING.");
      return;
    }
    router.push("/trainer/profile/verifyData/dataId");
  };

  const goCertificate = () => {
    if (isPending) {
      Alert.alert("Menunggu review", "Verifikasi kamu sedang diproses. Kamu tidak bisa mengubah data sementara status masih PENDING.");
      return;
    }
    router.push("/trainer/profile/verifyData/certificate");
  };

  return (
    <LinearGradient colors={["#000000", "#1A1A1A", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      {/* Header */}
      <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}>
        <TouchableOpacity activeOpacity={0.8} className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }} onPress={goBack}>
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      <View className="px-6 mt-40">
        <Text className="text-[#d6b25e] text-2xl font-bold">Verify your identity</Text>
        <Text className="text-[#c9a84a] mt-2">Account verification is required using your ID card and certificate.</Text>
        {status !== "empty" && (
          <Text className="text-[#c9a84a] mt-2">Status: {status.toUpperCase()}</Text>
        )}
      </View>

      {/* ID Card */}
      <TouchableOpacity
        onPress={goIdCard}
        disabled={isPending}
        className="flex-row items-center justify-between border border-[#a07c2d] rounded-xl px-5 py-4 mx-6 mt-10"
        style={{ opacity: isPending ? 0.6 : 1 }}
      >
        <View className="flex-row items-center space-x-3">
          <Ionicons name="card" size={24} color="#d6b25e" />
          <Text className="text-white text-base font-medium ml-2">ID card</Text>
        </View>
        {verified.idCard && (
          <Animated.View entering={FadeIn} exiting={FadeOut}>
            <Ionicons name="checkmark-circle" size={26} color="#22c55e" />
          </Animated.View>
        )}
      </TouchableOpacity>

      {/* Certificate */}
      <TouchableOpacity
        onPress={goCertificate}
        disabled={isPending}
        className="flex-row items-center justify-between border border-[#a07c2d] rounded-xl px-5 py-4 mx-6 mt-4"
        style={{ opacity: isPending ? 0.6 : 1 }}
      >
        <View className="flex-row items-center space-x-3">
          <Ionicons name="document-text" size={24} color="#d6b25e" />
          <Text className="text-white text-base font-medium ml-2">Certificate</Text>
        </View>
        {verified.certificate && (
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
