import React, { useMemo } from "react";
import { Modal, View, Text, TouchableOpacity, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

export type MaintenanceFeature = {
  key: string;
  title: string;
  description?: string;
  etaText?: string; // contoh: "Estimasi: 2-3 hari" atau "Segera hadir"
};

type Props = {
  visible: boolean;
  onClose: () => void;

  title?: string; // default: "Maintenance"
  subtitle?: string; // default: "Beberapa fitur sedang kami perbaiki."

  features: MaintenanceFeature[];

  primaryText?: string; // default: "Mengerti"
  onPrimary?: () => void; // default: close
  secondaryText?: string; // default: undefined
  onSecondary?: () => void;

  // opsional: untuk tombol "Coba lagi"
  showRetry?: boolean;
  onRetry?: () => void;
};

export default function MaintenanceModal({
  visible,
  onClose,
  title = "Maintenance",
  subtitle = "Beberapa fitur sedang kami perbaiki untuk pengalaman yang lebih stabil.",
  features,
  primaryText = "Mengerti",
  onPrimary,
  secondaryText,
  onSecondary,
  showRetry = false,
  onRetry,
}: Props) {
  const safeFeatures = useMemo(
    () => (Array.isArray(features) ? features : []),
    [features]
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/75 items-center justify-center px-5">
        <View
          style={{ width: "100%", maxWidth: 560 }}
          className="rounded-3xl overflow-hidden border border-[#E7CA66]/25 bg-[#0B0B0B]"
        >
          {/* Top Glow Header */}
          <LinearGradient
            colors={["rgba(231,202,102,0.25)", "rgba(231,202,102,0.06)", "rgba(0,0,0,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ padding: 18 }}
          >
            <View className="flex-row items-start justify-between">
              <View className="flex-row items-center">
                <View className="w-10 h-10 rounded-2xl bg-[#E7CA66]/15 border border-[#E7CA66]/25 items-center justify-center mr-3">
                  <Ionicons name="construct" size={20} color="#E7CA66" />
                </View>

                <View style={{ flex: 1 }}>
                  <Text className="text-[#E7CA66] text-lg font-bold">
                    {title}
                  </Text>
                  <Text className="text-gray-300 text-[11px] mt-0.5">
                    {subtitle}
                  </Text>
                </View>
              </View>
            </View>
          </LinearGradient>

          {/* Content */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            className="px-5"
            contentContainerStyle={{ paddingBottom: 14 }}
            style={{ maxHeight: 420 }}
          >
            <View className="rounded-2xl border border-[#E7CA66]/10 bg-[#111] p-4">
              <Text className="text-white/90 text-[12px] leading-5">
                Fitur berikut sedang{" "}
                <Text className="text-[#E7CA66] font-bold">maintenance</Text> dan
                sementara tidak bisa digunakan:
              </Text>

              <View className="mt-3">
                {safeFeatures.length === 0 ? (
                  <View className="p-3 rounded-xl bg-[#0B0B0B] border border-[#E7CA66]/10">
                    <Text className="text-gray-300 text-[11px]">
                      Tidak ada daftar fitur yang diberikan.
                    </Text>
                  </View>
                ) : (
                  safeFeatures.map((f) => (
                    <View
                      key={f.key}
                      className="mb-3 last:mb-0 rounded-2xl border border-[#E7CA66]/15 bg-[#0B0B0B] p-3"
                    >
                      <View className="flex-row items-start">
                        <View className="w-7 h-7 rounded-xl bg-[#E7CA66]/10 border border-[#E7CA66]/20 items-center justify-center mr-3 mt-0.5">
                          <Ionicons name="alert-circle" size={16} color="#E7CA66" />
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text className="text-white font-semibold text-[13px]">
                            {f.title}
                          </Text>

                          {!!f.description && (
                            <Text className="text-gray-400 text-[11px] mt-1 leading-4">
                              {f.description}
                            </Text>
                          )}

                          {!!f.etaText && (
                            <View className="self-start mt-2 px-2 py-1 rounded-full bg-[#E7CA66]/10 border border-[#E7CA66]/25">
                              <Text className="text-[#E7CA66] text-[10px] font-semibold">
                                {f.etaText}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>

            {/* Helper note */}
            <View className="mt-4 p-3 rounded-2xl border border-[#E7CA66]/15 bg-[#E7CA66]/10">
              <Text className="text-white/80 text-[11px] leading-4">
                Terima kasih sudah menunggu 🙏 Kami sedang melakukan perbaikan agar
                sistem lebih aman dan stabil.
              </Text>
            </View>
          </ScrollView>

          {/* Footer Buttons */}
          <View className="px-5 pb-5 pt-3 border-t border-[#E7CA66]/10">
            <View className="flex-row">
              {!!secondaryText && (
                <TouchableOpacity
                  onPress={onSecondary}
                  activeOpacity={0.9}
                  className="flex-1 py-3 rounded-xl border border-[#E7CA66]/25 bg-[#111] mr-2"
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
                  className={`py-3 rounded-xl border border-[#E7CA66]/25 bg-[#111] ${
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
                className={`py-3 rounded-xl bg-[#E7CA66] ${
                  secondaryText || showRetry ? "flex-1 ml-2" : "flex-1"
                }`}
              >
                <Text className="text-center text-black font-bold">
                  {primaryText}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
