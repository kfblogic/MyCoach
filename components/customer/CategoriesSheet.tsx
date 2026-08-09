import React, { useMemo } from "react";
import { Modal, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CategoryIcon } from "@lib/icons/categoryIcon";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import CrossSvg from "@icons/cross.svg";
import type { Category, CategoryGroup } from "@hooks/useCategoriesRealtime";

const XMarkIcon = svgIcon(CrossSvg);

const COLUMNS = 5;

/** Urutan grup pada Figma Categories.png. */
const GROUP_ORDER = [
  "Fitness & Body Training",
  "Mind-Body & Wellness",
  "Sports Skill Coaching",
  "Combat & Self Defense",
  "Outdoor & Adventure",
  "Rehab & Corrective Training",
  "Performance & Mental Coaching",
];

/** Urutan kategori di dalam grup pada Figma. */
const CATEGORY_ORDER = [
  "Fitness",
  "Bodybuilding",
  "Yoga",
  "Pilates",
  "Aerobics",
  "Football",
  "Racquet",
  "Athletics",
  "Swimming",
  "Golf",
  "Combat",
  "Self-Defense",
  "Cycling",
  "Running",
  "Hiking",
  "Diving",
  "Skiing",
  "Recovery Training",
  "Physio Exercise",
  "Postural Correction",
  "Sports Psychology",
  "Mental Coaching",
];

function CategoryCell({
  category,
  onPress,
}: {
  category: Category;
  onPress: (c: Category) => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPress(category)}
      style={{ width: `${100 / COLUMNS}%`, alignItems: "center", marginBottom: hp("2%") }}
    >
      <CategoryIcon name={category.name} size={cw(12)} />
      <Text
        numberOfLines={2}
        style={{
          fontFamily: F.body,
          fontSize: cw(2.7),
          color: C.textPrimary,
          textAlign: "center",
          marginTop: cw(1.5),
          lineHeight: cw(3.6),
        }}
      >
        {category.name}
      </Text>
    </TouchableOpacity>
  );
}

/**
 * Figma "Categories.png" — bottom sheet: "For You" (kategori paling relevan)
 * lalu "Other Categories" dikelompokkan per grup.
 */
export default function CategoriesSheet({
  visible,
  groups,
  forYou,
  onClose,
  onSelect,
}: {
  visible: boolean;
  groups: CategoryGroup[];
  forYou: Category[];
  onClose: () => void;
  onSelect: (category: Category) => void;
}) {
  const insets = useSafeAreaInsets();

  // Urutan grup & kategori mengikuti Figma, bukan urutan baris DB.
  const orderedGroups = useMemo(() => {
    const rank = (list: string[], name: string) => {
      const i = list.indexOf(name.trim());
      return i === -1 ? list.length + 1 : i;
    };

    return [...groups]
      .sort((a, b) => rank(GROUP_ORDER, a.name) - rank(GROUP_ORDER, b.name))
      .map((group) => ({
        ...group,
        categories: [...group.categories].sort(
          (a, b) => rank(CATEGORY_ORDER, a.name) - rank(CATEGORY_ORDER, b.name)
        ),
      }));
  }, [groups]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View
          style={{
            backgroundColor: C.bg,
            borderTopLeftRadius: cw(6),
            borderTopRightRadius: cw(6),
            maxHeight: hp("88%"),
            paddingTop: hp("2.5%"),
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: wp("5%"),
              marginBottom: hp("2%"),
            }}
          >
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4.5), color: C.textPrimary }}>
              For You
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <XMarkIcon size={cw(6)} color={C.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={{ paddingHorizontal: wp("4%"), paddingBottom: hp("4%") + insets.bottom }}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {forYou.map((c) => (
                <CategoryCell key={c.id} category={c} onPress={onSelect} />
              ))}
            </View>

            <Text
              style={{
                fontFamily: F.bodySemiBold,
                fontSize: cw(4.5),
                color: C.textPrimary,
                marginTop: hp("1.5%"),
                marginBottom: hp("1.5%"),
                paddingHorizontal: wp("1%"),
              }}
            >
              Other Categories
            </Text>

            {orderedGroups.map((group) => (
              <View key={group.id} style={{ marginBottom: hp("1.5%") }}>
                <Text
                  style={{
                    fontFamily: F.body,
                    fontSize: cw(3.4),
                    color: C.textSecondary,
                    marginBottom: hp("1.2%"),
                    paddingHorizontal: wp("1%"),
                  }}
                >
                  {group.name}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                  {group.categories.map((c) => (
                    <CategoryCell key={c.id} category={c} onPress={onSelect} />
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
