// components/verify/CaptureScreen.tsx
import React, { useState } from "react";
import { View, Text, TouchableOpacity, Dimensions, Image, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "@hooks/useTheme";
import { validateFaceCapture } from "@lib/verify/faceScanValidation";
import { showAppAlert } from "@components/ui/AppAlert";

type Props = {
  title: string;
  subtitle: string;
  mode: "id" | "face";
  backTo: string;                           // route untuk kembali
  onAccepted: (uri: string) => void;        // simpan ke store sesuai peran
  compress: (uri: string) => Promise<string>; // fungsi kompres (dibalik agar reusable)
  router: any;
};

const { width } = Dimensions.get("window");

export default function CaptureScreen({ title, subtitle, mode, backTo, onAccepted, compress, router }: Props) {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function handleCapture() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      showAppAlert({ type: "warning", title: "Permission", message: "Camera permission is required." });
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: false });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    const c = await compress(res.assets[0].uri);

    if (mode === "face") {
      setChecking(true);
      const result = await validateFaceCapture(c);
      setChecking(false);
      if (!result.ok) {
        showAppAlert({
          type: "warning",
          title: "Foto Belum Sesuai",
          message: result.reasons.map((r) => `•  ${r}`).join("\n\n"),
          actions: [{ label: "Coba Lagi" }],
        });
        return;
      }
    }

    setPreviewUri(c);
  }

  function handleUse() {
    if (!previewUri) return;
    onAccepted(previewUri);
    router.replace(backTo); // pastikan kembali ke halaman verifyData (role-specific)
  }

  const frame =
    mode === "face" ? (
      <Animated.View
        entering={ZoomIn.springify()}
        style={{
          width: width * 0.65,
          height: width * 0.65,
          borderRadius: (width * 0.65) / 2,
          borderWidth: 3,
          borderColor: "#D6B24E",
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
          backgroundColor: previewUri ? "rgba(214,178,78,0.15)" : isLight ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.05)",
        }}
      >
        {!previewUri ? (
          <Ionicons name="camera" size={70} color="#D6B24E" />
        ) : (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={{ width: "100%", height: "100%" }}>
            <Image source={{ uri: previewUri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          </Animated.View>
        )}
      </Animated.View>
    ) : (
      <View
        style={{
          width: width * 0.8,
          height: width * 0.5,
          borderWidth: 3,
          borderColor: "#D6B24E",
          borderRadius: 20,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: isLight ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.05)",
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
    );

  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      {/* Header */}
      <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}>
        <TouchableOpacity
          activeOpacity={0.8}
          className="rounded-full border"
          style={{ padding: wp(2.5), backgroundColor: colors.iconSurface, borderColor: colors.border }}
          onPress={() => router.replace(backTo)}
        >
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      {/* Title */}
      <Animated.View entering={FadeInDown.delay(200).springify()} className="items-center mt-32 px-6">
        <Text className="text-[#f2d58a] text-3xl font-bold tracking-wide mb-2">{title}</Text>
        <Text className={`${isLight ? "text-gray-700" : "text-[#c9a84a]/90"} text-center leading-6`}>{subtitle}</Text>
      </Animated.View>

      {/* Frame */}
      <Animated.View entering={FadeInDown.delay(300).springify()} className="items-center mt-16">
        {frame}
      </Animated.View>

      {/* Buttons */}
      <Animated.View entering={FadeInDown.delay(500).springify()} className="absolute bottom-16 w-full items-center">
        {previewUri ? (
          <View style={{ width: "70%", flexDirection: "row", gap: 12 }}>
            <TouchableOpacity
              onPress={() => setPreviewUri(null)}
              activeOpacity={0.8}
              style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
              className="py-4 rounded-full"
            >
              <Text className={`${isLight ? "text-[#0a0a0a]" : "text-white"} text-center font-semibold`}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleUse} activeOpacity={0.8} style={{ flex: 1 }} className="py-4 bg-[#D6B24E] rounded-full">
              <Text className="text-center text-black font-semibold">Use this</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={handleCapture}
            disabled={checking}
            activeOpacity={0.8}
            style={{ opacity: checking ? 0.6 : 1 }}
            className="w-[70%] py-4 bg-[#D6B24E] rounded-full"
          >
            <Text className="text-center text-black font-semibold text-lg">
              {checking ? "Memeriksa foto..." : mode === "face" ? "Start Face Scan" : "Start Scan"}
            </Text>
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
