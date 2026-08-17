// components/verify/CaptureScreen.tsx
import React, { useState } from "react";
import { View, Text, TouchableOpacity, Dimensions, Image, Platform, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";
import { validateFaceCapture, validateDocumentCapture } from "@lib/verify/faceScanValidation";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";
import VerifyProgressBar from "@components/verify/VerifyProgressBar";
import KtpCameraCapture from "@components/verify/KtpCameraCapture";
import FaceCameraCapture from "@components/verify/FaceCameraCapture";
import { C } from "@components/auth/AuthTokens";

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
  const [showKtpCamera, setShowKtpCamera] = useState(false);
  const [showFaceCamera, setShowFaceCamera] = useState(false);

  async function processCapturedUri(uri: string) {
    const c = await compress(uri);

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
    // Kamera custom in-app untuk kedua mode — bukan cuma soal "tanpa galeri",
    // tapi juga karena kamera native OS TIDAK selalu patuh hint cameraType
    // (banyak device Android tetap buka kamera belakang meski diminta depan
    // untuk selfie). Render CameraView sendiri = kepastian penuh atas front/back.
    if (mode === "id") {
      setShowKtpCamera(true);
    } else {
      setShowFaceCamera(true);
    }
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
      // Template frame e-KTP: rasio kotak (0.8 x 0.5 lebar layar) sudah dekat rasio
      // asli kartu ID (85.6 x 54mm, ~1.6:1); 4 bracket sudut jadi panduan visual
      // "posisikan kartu di sini", pola umum UI scan dokumen.
      <View
        style={{
          width: width * 0.8,
          height: width * 0.5,
          borderRadius: 20,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: isLight ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.05)",
          overflow: "hidden",
        }}
      >
        {!previewUri ? (
          <>
            <Ionicons name="card-outline" size={48} color="#D6B24E" style={{ opacity: 0.5 }} />
            {(
              [
                { top: 6, left: 6, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 10 },
                { top: 6, right: 6, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 10 },
                { bottom: 6, left: 6, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 10 },
                { bottom: 6, right: 6, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 10 },
              ] as const
            ).map((corner, i) => (
              <View key={i} style={{ position: "absolute", width: 28, height: 28, borderColor: "#D6B24E", ...corner }} />
            ))}
          </>
        ) : (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={{ width: "100%", height: "100%" }}>
            <Image source={{ uri: previewUri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          </Animated.View>
        )}
      </View>
    );

  if (showKtpCamera) {
    return (
      <KtpCameraCapture
        onCancel={() => setShowKtpCamera(false)}
        onCaptured={(uri) => {
          setShowKtpCamera(false);
          void processCapturedUri(uri);
        }}
      />
    );
  }

  if (showFaceCamera) {
    return (
      <FaceCameraCapture
        onCancel={() => setShowFaceCamera(false)}
        onCaptured={(uri) => {
          setShowFaceCamera(false);
          void processCapturedUri(uri);
        }}
      />
    );
  }

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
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
