import React from "react";
import { View, Text, TouchableOpacity, Switch } from "react-native";
import Animated, { ZoomIn, ZoomOut } from "react-native-reanimated";
import { ClockIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import ServiceStatusBadge from "@components/trainer/specialist/ServiceStatusBadge";
import { formatRupiah } from "@utils/formatRupiah";
import type { TrainerServiceView } from "@components/trainer/specialist/types";
import { C } from "@components/auth/AuthTokens";
import { TrashIconFigma as TrashIcon } from "@lib/icons";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { getCategoryAccent, getCategoryIcon, hasCategoryIcon } from "@lib/icons/categoryIcon";
import { useTranslation } from "@lib/i18n/useTranslation";

type Props = {
  item: TrainerServiceView;
  index: number;
  onPressDelete: (id: string) => void;
  onPressEdit: (categoryId: string) => void;
  onToggleActive: (id: string, next: boolean) => void;
};

export default function TrainerServiceCard({
  item,
  index,
  onPressDelete,
  onPressEdit,
  onToggleActive,
}: Props) {
  const { t } = useTranslation();
  const { Icon: GroupIcon, fg: groupColor, bg: groupBg } = getGroupStyle(item.groupName);

  // Kartu ini dulu selalu memakai ikon dan warna GRUP: Pilates tampil sebagai
  // percikan merah karena grupnya "Mind-Body & Wellness". Customer melihat badge
  // Pilates yang asli untuk kategori yang sama, jadi satu kategori punya dua
  // rupa tergantung siapa yang membukanya.
  //
  // Pola yang sudah benar ada di BookingProgressCard: badge kategori dulu,
  // gaya grup hanya cadangan untuk nama kategori yang tidak dikenal.
  const categoryName = item.category || item.title || "";
  const knownCategory = hasCategoryIcon(categoryName);
  const CategoryBadge = getCategoryIcon(categoryName);
  const accentColor = knownCategory ? getCategoryAccent(categoryName).main : groupColor;

  return (
    <Animated.View entering={ZoomIn.delay(index * 80)} exiting={ZoomOut} style={{ marginBottom: hp(2.8) }}>
      <View
        style={{
          backgroundColor: C.surface,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: C.border,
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
            // Badge kategori sudah membawa lingkaran berwarnanya sendiri.
            backgroundColor: knownCategory ? "transparent" : groupBg,
          }}
        >
          {knownCategory ? <CategoryBadge width={wp(5)} height={wp(5)} /> : <GroupIcon size={wp(4)} color={groupColor} />}
        </View>

        <View style={{ flex: 1, marginLeft: wp(3) }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1, paddingRight: wp(2) }}>
              <Text style={{ fontWeight: "600", fontSize: wp(4.3), marginBottom: 3, color: accentColor }} numberOfLines={2}>
                {item.title || item.category}
              </Text>
              <Text style={{ fontSize: 11, color: C.textSecondary }} numberOfLines={1}>
                {item.groupName}
              </Text>
              {item.price != null && (
                <Text style={{ fontSize: 11, color: C.primary, marginTop: 4 }}>{t("serviceSetting", "startFrom")} {formatRupiah(item.price)}</Text>
              )}
              {!!item.bookingTypes?.length && (
                <Text style={{ fontSize: 10, marginTop: 4, color: C.textSecondary }} numberOfLines={1}>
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
                    backgroundColor: C.surfaceAlt,
                    borderRadius: 10,
                    paddingHorizontal: wp(2),
                    paddingVertical: 3,
                    gap: 4,
                  }}
                >
                  <ClockIcon size={12} color={C.textSecondary} />
                  <Text style={{ fontSize: 10, color: C.textSecondary }}>{item.durationMinutes} m</Text>
                </View>
              )}
              <ServiceStatusBadge status={item.status} />
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: hp(1.5) }}>
            <Switch
              value={item.isActive}
              onValueChange={(next) => onToggleActive(item.id, next)}
              trackColor={{ false: C.border, true: "rgba(42,198,89,0.5)" }}
              thumbColor={item.isActive ? C.success : C.textSecondary}
            />

            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <TouchableOpacity
                onPress={() => onPressEdit(item.categoryId)}
                activeOpacity={0.8}
                style={{
                  borderWidth: 1,
                  borderColor: C.primary,
                  paddingVertical: hp(0.7),
                  paddingHorizontal: wp(4),
                  borderRadius: 12,
                }}
              >
                <Text style={{ fontSize: wp(3.2), color: C.primary, fontWeight: "600" }}>{t("serviceSetting", "edit")}</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => onPressDelete(item.id)} activeOpacity={0.8}>
                <TrashIcon size={18} color={C.error} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}
