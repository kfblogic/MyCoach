import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router } from "expo-router";
export default function VerifyIdentity() {
  const [verified, setVerified] = useState({
    idCard: false,
    certificate: false,
  });

  const handleVerify = (type: "idCard" | "certificate") => {
    setVerified((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  return (
    <LinearGradient colors={["#000000", "#1A1A1A", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
        <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}>
          <TouchableOpacity activeOpacity={0.8} className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }} onPress={() => router.push("/trainer/profile")}>
            <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
          </TouchableOpacity>
        </View>

      <View className="px-6 mt-40">
        <Text className="text-[#d6b25e] text-2xl font-bold">
          Verify your identity
        </Text>
        <Text className="text-[#c9a84a] mt-2">
          Account verification is required using your ID card and certificate.
        </Text>
      </View>

      {/* ID Card */}
      <TouchableOpacity
        onPress={() => handleVerify("idCard")}
        className="flex-row items-center justify-between border border-[#a07c2d] rounded-xl px-5 py-4 mx-6 mt-10"
      >
        <TouchableOpacity onPress={() => router.push("/trainer/profile/verifyData/dataId")}>
            <View className="flex-row items-center space-x-3">
            <Ionicons name="card" size={24} color="#d6b25e" />
            <Text className="text-white text-base font-medium ml-2">ID card</Text>
            </View>
        </TouchableOpacity>
        {verified.idCard && (
          <Animated.View entering={FadeIn} exiting={FadeOut}>
            <Ionicons name="checkmark-circle" size={26} color="#22c55e" />
          </Animated.View>
        )}
      </TouchableOpacity>

      {/* Certificate */}
      <TouchableOpacity
        onPress={() => router.push("/trainer/profile/verifyData/certificate")}
        className="flex-row items-center justify-between border border-[#a07c2d] rounded-xl px-5 py-4 mx-6 mt-4"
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
