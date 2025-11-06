import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  StyleSheet
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeIn, FadeOut } from "react-native-reanimated";
import {
  ArrowLeftIcon,
  ChatBubbleOvalLeftEllipsisIcon,
} from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { router } from "expo-router";
import { AnimatedContainer, useFadeSlide } from "@components/ui/Ani";
import { GradientButton } from "@components/ui/GradientButton";

export default function VerifyDataScreen() {
  const [form, setForm] = useState<{
    nik: string;
    name: string;
    age: string;
    birthDate: string;
    address: string;
    scanned: boolean;
    face: boolean;
  }>({
    nik: "",
    name: "",
    age: "",
    birthDate: "",
    address: "",
    scanned: false,
    face: false,
  });

  const handleInput = (field: keyof typeof form, value: string) => {
    setForm({ ...form, [field]: value });
  };


  const btn = useFadeSlide(120, 22, 420);

  // Responsive breakpoints
  const screenWidth = Dimensions.get("window").width;
  const isTablet = screenWidth > 768;
  // const [form, setForm] = React.useState({
  //   scanned: false,
  //   face: false,
  // });
  const handleScan = (field: "scanned" | "face") => {
    // Tandai field sudah discan
    setForm((prev) => ({ ...prev, [field]: true }));

    // Navigasi sesuai tombol
    if (field === "scanned") {
      router.push("/trainer/profile/verifyData/dataId/scanId");
    } else if (field === "face") {
      router.push("/trainer/profile/verifyData/dataId/scanFace");
    }
  };
  return (
    <SafeAreaView
      className="flex-1 bg-[#0a0a0a]"
      style={{
        paddingTop: Platform.OS === "android" ? hp(2) : 0,
      }}
    >
      {/* Background gradient */}
      <LinearGradient
        colors={["#000000", "#1A1A1A", "#0D0D0D"]}
        style={{ ...StyleSheet.absoluteFillObject }}
      />

      {/* Header */}
      <View
        className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
        style={{
          paddingHorizontal: wp(6),
          paddingTop: hp(6),
          zIndex: 10,
        }}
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: hp(10),
          paddingHorizontal: wp(isTablet ? 10 : 5),
          marginTop: hp(6),
        }}
      >
        {/* Title */}
        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          className="mt-8"
        >
          <Text
            className="text-[#f2d58a] font-bold tracking-wide"
            style={{
              fontSize: isTablet ? wp(2.5) : wp(6),
              lineHeight: isTablet ? wp(3.2) : wp(7),
            }}
          >
            Verify Your Identity
          </Text>
          <Text
            className="text-[#c9a84a]/90 mt-3 leading-6"
            style={{
              fontSize: isTablet ? wp(1.8) : wp(4),
              width: isTablet ? "80%" : "100%",
            }}
          >
            Complete your data as stated on your ID card. Accuracy ensures smooth
            verification.
          </Text>
        </Animated.View>

        {/* Form Fields */}
        <Animated.View
          entering={FadeInDown.delay(300).springify()}
          className="mt-10 space-y-5"
        >
          {[
            { label: "NIK", field: "nik", placeholder: "Enter your NIK" },
            { label: "Full Name", field: "name", placeholder: "Your full name" },
          ].map((item, i) => (
            <View key={i}>
              <Text
                className="text-[#c9a84a] mb-2 ml-1"
                style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
              >
                {item.label}
              </Text>
              <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3 mb-2">
                <TextInput
                  value={String(form[item.field as keyof typeof form])}
                  onChangeText={(v) =>
                    handleInput(item.field as keyof typeof form, v)
                  }
                  placeholder={item.placeholder}
                  placeholderTextColor="#777"
                  className="text-white"
                  style={{
                    fontSize: isTablet ? wp(1.8) : wp(4),
                  }}
                />
              </View>
            </View>
          ))}

          {/* Age + Birth Date */}
          <View
            className="flex-row space-x-4 mb-4 gap-2 mt-2"
            style={{ flexDirection: isTablet ? "row" : "row" }}
          >
            <View className="flex-1">
              <Text
                className="text-[#c9a84a] mb-2 ml-1"
                style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
              >
                Age
              </Text>
              <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3">
                <TextInput
                  value={form.age}
                  onChangeText={(v) => handleInput("age", v)}
                  placeholder="Age"
                  placeholderTextColor="#777"
                  className="text-white"
                  style={{
                    fontSize: isTablet ? wp(1.8) : wp(4),
                  }}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View className="flex-1">
              <Text
                className="text-[#c9a84a] mb-2 ml-1"
                style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
              >
                Date of Birth
              </Text>
              <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3">
                <TextInput
                  value={form.birthDate}
                  onChangeText={(v) => handleInput("birthDate", v)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#777"
                  className="text-white"
                  style={{
                    fontSize: isTablet ? wp(1.8) : wp(4),
                  }}
                />
              </View>
            </View>
          </View>

          {/* Address */}
          <View>
            <Text
              className="text-[#c9a84a] mb-3 ml-1"
              style={{ fontSize: isTablet ? wp(1.6) : wp(4) }}
            >
              Address
            </Text>
            <View className="bg-[#1a1a1a]/60 border border-[#a07c2d]/60 rounded-2xl px-4 py-3">
              <TextInput
                value={form.address}
                onChangeText={(v) => handleInput("address", v)}
                placeholder="Your address"
                placeholderTextColor="#777"
                className="text-white"
                style={{
                  fontSize: isTablet ? wp(1.8) : wp(4),
                }}
                multiline
              />
            </View>
          </View>
        </Animated.View>

        {/* Scan Buttons */}
        <Animated.View
      entering={FadeInDown.delay(400).springify()}
      className="flex-row justify-between mt-8 space-x-3 gap-2"
    >
      {[
        { label: "Scan Your ID", icon: "scan", field: "scanned" },
        { label: "Scan Face", icon: "camera", field: "face" },
      ].map((btn, i) => (
        <TouchableOpacity
          key={i}
          onPress={() => handleScan(btn.field as "scanned" | "face")}
          className="flex-1 bg-[#131313] border border-[#a07c2d]/70 rounded-2xl px-5 py-4 flex-row justify-between items-center"
          style={{
            paddingVertical: isTablet ? hp(2.2) : hp(1.5),
            paddingHorizontal: isTablet ? wp(2) : wp(4),
          }}
        >
          <View className="flex-row items-center space-x-3">
            <Ionicons
              name={btn.icon as any}
              size={wp(isTablet ? 1.8 : 5)}
              color="#d6b25e"
            />
            <Text
              className="text-white font-medium ml-2"
              style={{
                fontSize: isTablet ? wp(1.6) : wp(4),
              }}
            >
              {btn.label}
            </Text>
          </View>
          {form[btn.field as keyof typeof form] && (
            <Animated.View entering={FadeIn} exiting={FadeOut}>
              <Ionicons
                name="checkmark-circle"
                size={wp(isTablet ? 2 : 6)}
                color="#22c55e"
              />
            </Animated.View>
          )}
        </TouchableOpacity>
      ))}
    </Animated.View>

        {/* Info Box */}
        <Animated.View
          entering={FadeInDown.delay(500).springify()}
          className="mt-10"
        >
          <View className="border border-[#a07c2d]/50 rounded-2xl p-5 bg-[#141414]/70">
            <Text
              className="text-[#e4c46c] font-semibold mb-1"
              style={{ fontSize: isTablet ? wp(1.8) : wp(4) }}
            >
              ⚠️ Important Information
            </Text>
            <Text
              className="text-gray-300 text-sm leading-6"
              style={{ fontSize: isTablet ? wp(1.6) : wp(3.6) }}
            >
              Your data is used solely for verification purposes under
              Indonesian data protection law. Please ensure clarity and
              accuracy.
            </Text>
          </View>
        </Animated.View>

        {/* Submit Button */}
        <TouchableOpacity
          className="py-6 items-center rounded-full mt-12"
          activeOpacity={0.9}
        >
          <AnimatedContainer style={[btn, { width: wp(isTablet ? "40%" : "80%") }]}>
            <GradientButton title="Submit Verification" />
          </AnimatedContainer>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
