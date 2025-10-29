import React, { useState } from "react";
import { View, Text, TouchableOpacity, Image, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeIn, FadeOut } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router } from "expo-router";

const { width } = Dimensions.get("window");

export default function ScanIDScreen() {
  const [scanned, setScanned] = useState(false);

  const handleScan = () => {
    setScanned(true);
    setTimeout(() => router.push("/customer/profile/scanFace"), 1200);
  };

  return (
    <LinearGradient
      colors={["#000000", "#141414", "#0a0a0a"]}
      style={{ flex: 1 }}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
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
          onPress={() => router.back()}
        >
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      {/* Title */}
      <Animated.View
        entering={FadeInDown.delay(200).springify()}
        className="items-center mt-32 px-6"
      >
        <Text className="text-[#f2d58a] text-3xl font-bold tracking-wide mb-2">
          Scan Your ID Card
        </Text>
        <Text className="text-[#c9a84a]/90 text-center leading-6">
          Align your ID card inside the frame. Ensure good lighting and no glare.
        </Text>
      </Animated.View>

      {/* Camera frame */}
      <Animated.View
        entering={FadeInDown.delay(300).springify()}
        className="items-center mt-16"
      >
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
          {!scanned ? (
            <Ionicons name="scan" size={64} color="#D6B24E" />
          ) : (
            <Animated.View entering={FadeIn} exiting={FadeOut}>
              <Ionicons name="checkmark-circle" size={80} color="#22c55e" />
            </Animated.View>
          )}
        </View>
      </Animated.View>

      {/* Button */}
      <Animated.View
        entering={FadeInDown.delay(500).springify()}
        className="absolute bottom-16 w-full items-center"
      >
        <TouchableOpacity
          onPress={handleScan}
          activeOpacity={0.8}
          className="w-[70%] py-4 bg-[#D6B24E] rounded-full"
        >
          <Text className="text-center text-black font-semibold text-lg">
            {scanned ? "Scanning..." : "Start Scan"}
          </Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Bottom Indicator */}
      <View className="absolute bottom-3 w-full items-center">
        <View className="w-36 h-1 bg-white/60 rounded-full" />
      </View>
    </LinearGradient>
  );
}
