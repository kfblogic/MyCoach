import React from "react";
import { View, Text, TouchableOpacity, Switch } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { ZoomIn, ZoomOut } from "react-native-reanimated";
import { ArrowUpTrayIcon, TrashIcon, PencilIcon, ClockIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import ServiceStatusBadge from "@components/trainer/specialist/ServiceStatusBadge";
import { formatRupiah } from "@utils/formatRupiah";
import type { TrainerServiceView } from "@components/trainer/specialist/types";
import { useTheme } from "@hooks/useTheme";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { useTranslation } from "@lib/i18n/useTranslation";

type Props = {
  item: TrainerServiceView;
  index: number;
  onPressPreview: (cert?: any) => void;
  onPressDelete: (id: string) => void;
  onPressEdit: (categoryId: string) => void;
  onToggleActive: (id: string, next: boolean) => void;
};

export default function TrainerServiceCard({
  item,
  index,
  onPressPreview,
  onPressDelete,
  onPressEdit,
  onToggleActive,
}: Props) {
  const { theme, colors } = useTheme();
  const { t } = useTranslation();
  const { Icon: GroupIcon, fg: groupColor, bg: groupBg } = getGroupStyle(item.groupName);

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
            alignItems: "flex-start",
          }}
        >
          {/* Figma: badge kecil sejajar judul, bukan lingkaran besar setinggi kartu */}
          <View
            style={{
              width: wp(8),
              height: wp(8),
              borderRadius: wp(4),
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: groupBg,
            }}
          >
            <GroupIcon size={wp(4)} color={groupColor} />
          </View>

          <View style={{ flex: 1, marginLeft: wp(3) }}>
            <View className="flex-row justify-between items-start">
              <View style={{ flex: 1, paddingRight: wp(2) }}>
                <Text
                  className="font-semibold"
                  style={{ fontSize: wp(4.3), marginBottom: 3, color: groupColor }}
                  numberOfLines={2}
                >
                  {item.title || item.category}
                </Text>
                <Text className="text-[11px]" style={{ color: colors.subtext }} numberOfLines={1}>
                  {item.groupName}
                </Text>
                {item.price != null && (
                  <Text className="text-[11px] text-[#E7CA66] mt-1">{t("serviceSetting", "startFrom")} {formatRupiah(item.price)}</Text>
                )}
                {!!item.bookingTypes?.length && (
                  <Text className="text-[10px] mt-1" style={{ color: colors.subtext }} numberOfLines={1}>
                    {item.bookingTypes.join(", ")}
                  </Text>
                )}
              </View>

              <View style={{ alignItems: "flex-end", gap: 6 }}>
                {!!item.durationMinutes && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: colors.surfaceMuted,
                      borderRadius: 10,
                      paddingHorizontal: wp(2),
                      paddingVertical: 3,
                      gap: 4,
                    }}
                  >
                    <ClockIcon size={12} color={colors.subtext} />
                    <Text style={{ fontSize: 10, color: colors.subtext }}>{item.durationMinutes} m</Text>
                  </View>
                )}
                <ServiceStatusBadge status={item.status} />
              </View>
            </View>

            <View className="flex-row items-center justify-between" style={{ marginTop: hp(1.5) }}>
              <Switch
                value={item.isActive}
                onValueChange={(next) => onToggleActive(item.id, next)}
                trackColor={{ false: colors.border, true: "rgba(34,197,94,0.5)" }}
                thumbColor={item.isActive ? "#22c55e" : colors.subtext}
              />

              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity
                  onPress={() => onPressPreview(item.certificate)}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: "rgba(231,202,102,0.12)",
                    paddingVertical: hp(0.8),
                    paddingHorizontal: wp(2.5),
                    borderRadius: 12,
                  }}
                >
                  <ArrowUpTrayIcon size={16} color="#E7CA66" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => onPressEdit(item.categoryId)}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: "#E7CA66",
                    paddingVertical: hp(0.8),
                    paddingHorizontal: wp(3),
                    borderRadius: 12,
                  }}
                >
                  <PencilIcon size={14} color="#E7CA66" />
                  <Text style={{ marginLeft: wp(1), fontSize: wp(3), color: "#E7CA66", fontWeight: "500" }}>{t("serviceSetting", "edit")}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => onPressDelete(item.id)}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: "rgba(255,90,90,0.1)",
                    paddingVertical: hp(0.8),
                    paddingHorizontal: wp(2.5),
                    borderRadius: 12,
                  }}
                >
                  <TrashIcon size={16} color="#f87171" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}
