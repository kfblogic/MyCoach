import React, { useState } from "react";
import { View, Text, TouchableOpacity, Dimensions, Alert, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeIn, FadeOut } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useVerifyStore } from "@lib/verify/verify-store";
import { compressToJpeg } from "@lib/verify/verify-upload";

const { width } = Dimensions.get("window");

export default function ScanIDScreen() {
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const { setKtpUri } = useVerifyStore();

  async function handleCapture() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission", "Camera permission is required.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: false });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    const { uri } = await compressToJpeg(res.assets[0].uri, 1280, 0.8);
    setPreviewUri(uri); // tampilkan preview; simpan ke store saat user tekan "Use this"
  }

  function handleUse() {
    if (!previewUri) return;
    setKtpUri(previewUri);
    router.back();
  }

  return (
    <LinearGradient colors={["#000000", "#141414", "#0a0a0a"]} style={{ flex: 1 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      {/* Header */}
      <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}>
        <TouchableOpacity activeOpacity={0.8} className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }} onPress={() => router.back()}>
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      {/* Title */}
      <Animated.View entering={FadeInDown.delay(200).springify()} className="items-center mt-32 px-6">
        <Text className="text-[#f2d58a] text-3xl font-bold tracking-wide mb-2">Scan Your ID Card</Text>
        <Text className="text-[#c9a84a]/90 text-center leading-6">Align your ID card inside the frame. Ensure good lighting and no glare.</Text>
      </Animated.View>

      {/* Frame / Preview */}
      <Animated.View entering={FadeInDown.delay(300).springify()} className="items-center mt-16">
        <View
          style={{
            width: width * 0.8,
            height: width * 0.5,
            borderWidth: 3,
            borderColor: "#D6B24E",
            borderRadius: 20,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(255,255,255,0.05)",
            overflow: "hidden",
          }}
        >
          {!previewUri ? (
            <Ionicons name="scan" size={64} color="#D6B24E" />
          ) : (
            <Animated.View entering={FadeIn} exiting={FadeOut} style={{ width: "100%", height: "100%" }}>
              <Image source={{ uri: previewUri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
            </Animated.View>
          )}
        </View>
      </Animated.View>

      {/* Buttons */}
      <Animated.View entering={FadeInDown.delay(500).springify()} className="absolute bottom-16 w-full items-center">
        {previewUri ? (
          <View style={{ width: "70%", flexDirection: "row", gap: 12 }}>
            <TouchableOpacity onPress={() => setPreviewUri(null)} activeOpacity={0.8} style={{ flex: 1 }} className="py-4 bg-[#2a2a2a] rounded-full">
              <Text className="text-center text-white font-semibold">Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleUse} activeOpacity={0.8} style={{ flex: 1 }} className="py-4 bg-[#D6B24E] rounded-full">
              <Text className="text-center text-black font-semibold">Use this</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity onPress={handleCapture} activeOpacity={0.8} className="w-[70%] py-4 bg-[#D6B24E] rounded-full">
            <Text className="text-center text-black font-semibold text-lg">Start Scan</Text>
          </TouchableOpacity>
        )}
      </Animated.View>

      {/* Bottom Indicator */}
      <View className="absolute bottom-3 w-full items-center">
        <View className="w-36 h-1 bg-white/60 rounded-full" />
      </View>
    </LinearGradient>
  );
}
