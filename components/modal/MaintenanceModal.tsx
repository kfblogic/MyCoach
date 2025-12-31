import React, { useEffect, useMemo } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  visible: boolean;
  onClose: () => void;

  title?: string; // default: "Maintenance"
  subtitle?: string; // default: "Aplikasi sedang maintenance"

  message?: string; // isi utama (paragraf)
  etaText?: string; // contoh: "Estimasi selesai: 2-3 jam" / "Segera hadir kembali"

  // opsional: poin ringkas (misal alasan / catatan)
  reasonItems?: string[];

  primaryText?: string; // default: "Mengerti"
  onPrimary?: () => void; // default: close

  secondaryText?: string; // optional
  onSecondary?: () => void;

  showRetry?: boolean;
  onRetry?: () => void;
};

export default function FullScreenMaintenanceModal({
  visible,
  onClose,

  title = "Maintenance",
  subtitle = "Aplikasi sedang dalam perbaikan sistem.",

  message = "Kami sedang melakukan pemeliharaan untuk meningkatkan keamanan, performa, dan stabilitas layanan. Selama proses ini, beberapa bagian aplikasi mungkin tidak dapat digunakan sementara.",
  etaText = "Silakan coba beberapa saat lagi.",

  reasonItems = [
    "Peningkatan keamanan & stabilitas sistem",
    "Optimasi performa dan pengalaman pengguna",
    "Perbaikan bug dan sinkronisasi layanan",
  ],

  primaryText = "Mengerti",
  onPrimary,

  secondaryText,
  onSecondary,

  showRetry = false,
  onRetry,
}: Props) {
  const safeItems = useMemo(
    () => (Array.isArray(reasonItems) ? reasonItems.filter(Boolean) : []),
    [reasonItems]
  );

  useEffect(() => {
    if (!visible) return;

    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true; // block default behavior
    });

    return () => sub.remove();
  }, [visible, onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* FULL SCREEN OVERLAY */}
      <View className="flex-1">
        {/* Background gradient */}
        <LinearGradient
          colors={["#000000", "#121212", "#000000"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1 }}
        >
          {/* Top glow */}
          <LinearGradient
            colors={[
              "rgba(231,202,102,0.20)",
              "rgba(231,202,102,0.06)",
              "rgba(0,0,0,0)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 260,
            }}
          />

          {/* Content */}
          <View className="flex-1 px-6 pt-16 pb-8">
            {/* Header */}
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <View className="w-12 h-12 rounded-2xl bg-[#E7CA66]/15 border border-[#E7CA66]/30 items-center justify-center mr-4">
                  <Ionicons name="construct" size={22} color="#E7CA66" />
                </View>

                <View style={{ flex: 1 }}>
                  <Text className="text-[#E7CA66] text-xl font-extrabold">
                    {title}
                  </Text>
                  <Text className="text-gray-300 text-[12px] mt-1">
                    {subtitle}
                  </Text>
                </View>
              </View>
            </View>

            {/* Main Card */}
            {/* Main Card (FULL HEIGHT — no ScrollView) */}
            <View className="mt-6 rounded-3xl border border-[#E7CA66]/20 bg-[#0B0B0B] overflow-hidden flex-1">
              <LinearGradient
                colors={["rgba(231,202,102,0.18)", "rgba(0,0,0,0)"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ padding: 18 }}
              >
                <Text className="text-white text-[14px] font-semibold">
                  Aplikasi Sedang Maintenance
                </Text>
                <Text className="text-gray-300 text-[12px] mt-2 leading-5">
                  {message}
                </Text>

                <View className="mt-4 self-start px-3 py-1 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/25">
                  <Text className="text-[#E7CA66] text-[11px] font-semibold">
                    {etaText}
                  </Text>
                </View>
              </LinearGradient>

              {/* FULL AREA CONTENT (no scroll) */}
              <View className="px-5 pb-5 flex-1">
                {/* Bullet / reasons */}
                {safeItems.length > 0 && (
                  <View className="mt-2">
                    <Text className="text-[#E7CA66] text-[12px] font-bold mb-2">
                      Yang sedang kami lakukan:
                    </Text>

                    {safeItems.map((t, idx) => (
                      <View
                        key={`${idx}-${t}`}
                        className="flex-row items-start mb-2 rounded-2xl border border-[#E7CA66]/10 bg-[#111] p-3"
                      >
                        <View className="w-7 h-7 rounded-xl bg-[#E7CA66]/10 border border-[#E7CA66]/20 items-center justify-center mr-3 mt-0.5">
                          <Ionicons
                            name="checkmark"
                            size={16}
                            color="#E7CA66"
                          />
                        </View>
                        <Text
                          className="text-gray-200 text-[12px] leading-5"
                          style={{ flex: 1 }}
                        >
                          {t}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Note — dipaksa nempel bawah card (biar selalu rapih & fullscreen) */}
                <View className="mt-auto p-3 rounded-2xl border border-[#E7CA66]/15 bg-[#E7CA66]/10">
                  <Text className="text-white/80 text-[11px] leading-4">
                    Terima kasih sudah menunggu 🙏 Jika kamu sedang melakukan
                    pembayaran, jangan khawatir — status akan tersinkron
                    otomatis setelah layanan normal kembali.
                  </Text>
                </View>
              </View>
            </View>

            {/* Footer Buttons */}
            <View className="mt-auto pt-6">
              <View className="flex-row">
                {!!secondaryText && (
                  <TouchableOpacity
                    onPress={onSecondary}
                    activeOpacity={0.9}
                    className="flex-1 py-4 rounded-2xl border border-[#E7CA66]/25 bg-[#0B0B0B] mr-2"
                  >
                    <Text className="text-center text-[#E7CA66] font-semibold">
                      {secondaryText}
                    </Text>
                  </TouchableOpacity>
                )}

                {showRetry && (
                  <TouchableOpacity
                    onPress={onRetry}
                    activeOpacity={0.9}
                    className={`py-4 rounded-2xl border border-[#E7CA66]/25 bg-[#0B0B0B] ${
                      secondaryText ? "w-[38%]" : "flex-1 mr-2"
                    }`}
                  >
                    <Text className="text-center text-[#E7CA66] font-semibold">
                      Coba Lagi
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={onPrimary ? onPrimary : onClose}
                  activeOpacity={0.9}
                  className={`py-4 rounded-2xl bg-[#E7CA66] ${
                    secondaryText || showRetry ? "flex-1 ml-2" : "flex-1"
                  }`}
                >
                  <Text className="text-center text-black font-extrabold">
                    {primaryText}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text className="text-gray-500 text-[10px] text-center mt-3">
                © {new Date().getFullYear()} — Sistem akan kembali normal
                otomatis.
              </Text>
            </View>
          </View>
        </LinearGradient>
      </View>
    </Modal>
  );
}
