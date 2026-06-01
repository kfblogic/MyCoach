import React from "react";
import { View, Text, Image, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { ZoomIn, ZoomOut } from "react-native-reanimated";
import { ArrowUpTrayIcon, TrashIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import ServiceStatusBadge from "@components/trainer/specialist/ServiceStatusBadge";
import { formatRupiah } from "@utils/formatRupiah";
import type { TrainerServiceView } from "@components/trainer/specialist/types";
import { useTheme } from "@hooks/useTheme";

type Props = {
  item: TrainerServiceView;
  index: number;
  thumbnailUrl: string;
  onPressPreview: (cert?: any) => void;
  onPressDelete: (id: string) => void;
};

export default function TrainerServiceCard({
  item,
  index,
  thumbnailUrl,
  onPressPreview,
  onPressDelete,
}: Props) {
  const { theme, colors } = useTheme();

  return (
    <Animated.View entering={ZoomIn.delay(index * 80)} exiting={ZoomOut} style={{ marginBottom: hp(2.8) }}>
      <LinearGradient
        colors={theme === "light" ? ["#FFFFFF", "#E5E7EB"] : ["#1b1b1b", "#0b0b0b"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 26, padding: 2 }}
      >
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 26,
            paddingVertical: hp(2.5),
            paddingHorizontal: wp(3),
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: wp(22),
              height: wp(22),
              borderRadius: 18,
              overflow: "hidden",
              backgroundColor: colors.surfaceAlt,
            }}
          >
            <Image source={{ uri: thumbnailUrl }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
          </View>

          <View style={{ flex: 1, marginLeft: wp(4) }}>
            <View className="flex-row justify-between items-start">
              <View style={{ flex: 1, paddingRight: wp(2) }}>
                <Text
                  className={`${theme === "light" ? "text-[#0a0a0a]" : "text-gray-100"} font-semibold`}
                  style={{ fontSize: wp(4.3), marginBottom: 3 }}
                  numberOfLines={2}
                >
                  {item.title || item.category}
                </Text>
                <Text className="text-[11px]" style={{ color: colors.subtext }} numberOfLines={1}>
                  {item.groupName}
                </Text>
                {item.price != null && (
                  <Text className="text-[11px] text-[#E7CA66] mt-1">{formatRupiah(item.price)} / Sesi</Text>
                )}
              </View>

              <ServiceStatusBadge status={item.status} />
            </View>

            <View className="flex-row items-center justify-between" style={{ marginTop: hp(2) }}>
              <TouchableOpacity
                onPress={() => onPressPreview(item.certificate)}
                activeOpacity={0.8}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "rgba(231,202,102,0.12)",
                  paddingVertical: hp(0.8),
                  paddingHorizontal: wp(3),
                  borderRadius: 12,
                }}
              >
                <ArrowUpTrayIcon size={18} color="#E7CA66" />
                <Text
                  style={{
                    marginLeft: wp(1),
                    fontSize: wp(3),
                    color: "#E7CA66",
                    fontWeight: "500",
                  }}
                >
                  Lihat Sertifikat
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onPressDelete(item.id)}
                activeOpacity={0.8}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "rgba(255,90,90,0.1)",
                  paddingVertical: hp(0.8),
                  paddingHorizontal: wp(3),
                  borderRadius: 12,
                }}
              >
                <TrashIcon size={17} color="#f87171" />
                <Text
                  style={{
                    marginLeft: wp(1),
                    fontSize: wp(3),
                    color: "#fca5a5",
                    fontWeight: "500",
                  }}
                >
                  Hapus
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}
