import React from "react";
import { Modal, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { XMarkIcon } from "react-native-heroicons/outline";
import { CategoryIcon } from "@lib/icons/categoryIcon";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import type { Category, CategoryGroup } from "@hooks/useCategoriesRealtime";

const COLUMNS = 5;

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
            contentContainerStyle={{ paddingHorizontal: wp("4%"), paddingBottom: hp("4%") }}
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

            {groups.map((group) => (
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
