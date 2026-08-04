// components/verify/CaptureScreen.tsx
import React, { useState } from "react";
import { View, Text, TouchableOpacity, Dimensions, Image, Platform, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "@hooks/useTheme";
import { validateFaceCapture, validateDocumentCapture } from "@lib/verify/faceScanValidation";
import { showAppAlert } from "@components/ui/AppAlert";
import VerifyProgressBar from "@components/verify/VerifyProgressBar";

type Props = {
  title: string;
  subtitle: string;
  mode: "id" | "face";
  backTo: string;                           // route untuk kembali
  onAccepted: (uri: string) => void;        // simpan ke store sesuai peran
  compress: (uri: string) => Promise<string>; // fungsi kompres (dibalik agar reusable)
  router: any;
  nextTo?: string;                          // opsional: navigasi wizard 3-step baru (trainer) setelah "Use this"
  onAcceptedAsync?: (uri: string) => Promise<void>; // opsional: aksi async (mis. submit) sebelum navigate ke nextTo
  progress?: 1 | 2 | 3;                     // opsional: tampilkan progress bar wizard
};

const { width } = Dimensions.get("window");

export default function CaptureScreen({ title, subtitle, mode, backTo, onAccepted, compress, router, nextTo, onAcceptedAsync, progress }: Props) {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function captureFrom(source: "camera" | "library") {
    const perm = source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAppAlert({ type: "warning", title: "Permission", message: source === "camera" ? "Izin kamera diperlukan." : "Izin akses galeri diperlukan." });
      return;
    }
    const res = source === "camera"
      ? await ImagePicker.launchCameraAsync({ quality: 0.7, base64: false })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    const c = await compress(res.assets[0].uri);

    setChecking(true);
    const result = mode === "face" ? await validateFaceCapture(c) : await validateDocumentCapture(c);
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

    setPreviewUri(c);
  }

  function handleCapture() {
    showAppAlert({
      type: "info",
      title: mode === "face" ? "Ambil Selfie" : "Ambil Foto e-KTP",
      actions: [
        { label: "Buka Kamera", onPress: () => captureFrom("camera") },
        { label: "Pilih dari Galeri", onPress: () => captureFrom("library") },
        { label: "Batal", style: "cancel" },
      ],
    });
  }

  async function handleUse() {
    if (!previewUri) return;
    onAccepted(previewUri);
    if (onAcceptedAsync) {
      setSubmitting(true);
      try {
        await onAcceptedAsync(previewUri);
      } catch (e) {
        logErrorToServer({ error: e, tag: "CaptureScreen:onAcceptedAsync" });
        showAppAlert({ type: "error", title: "Gagal", message: e instanceof Error ? e.message : "Terjadi kesalahan." });
        setSubmitting(false);
        return;
      }
      setSubmitting(false);
    }
    router.replace(nextTo ?? backTo);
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
      {/* Header — panah polos tanpa lingkaran (pola header standar) */}
      <View className="absolute top-2 left-0 right-0" style={{ zIndex: 10 }}>
        <View className="flex-row items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(7) }}>
          <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace(backTo)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <ArrowLeftIcon size={wp(5)} color={colors.text} />
          </TouchableOpacity>
        </View>
        {!!progress && <VerifyProgressBar step={progress} />}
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
              disabled={submitting}
              style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, opacity: submitting ? 0.6 : 1 }}
              className="py-4 rounded-full"
            >
              <Text className={`${isLight ? "text-[#0a0a0a]" : "text-white"} text-center font-semibold`}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleUse} activeOpacity={0.8} disabled={submitting} style={{ flex: 1, opacity: submitting ? 0.7 : 1 }} className="py-4 bg-[#D6B24E] rounded-full">
              {submitting ? <ActivityIndicator color="#1C1C1C" /> : <Text className="text-center text-black font-semibold">{nextTo ? "Send" : "Use this"}</Text>}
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
