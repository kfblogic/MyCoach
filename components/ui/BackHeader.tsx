// components/ui/BackHeader.tsx
import React from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { useTheme } from "@hooks/useTheme";

type Props = { title: string; backTo: string; rightElement?: React.ReactNode };

export default function BackHeader({ title, backTo, rightElement }: Props) {
  const router = useRouter();
  const { isTablet } = useScreenSize();
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => {
          if (backTo === "back") {
            router.back();
          }
          else {
            router.push(backTo)
          }
        }}
        style={[
          styles.backBtn,
          {
            padding: wp(isTablet ? 1.5 : 2.5),
            backgroundColor: colors.iconSurface,
            borderColor: colors.border,
          },
        ]}
      >
        <ArrowLeftIcon size={wp(isTablet ? 2.5 : 5)} color={colors.accent} />
      </TouchableOpacity>

      <Text
        style={[styles.title, { fontSize: wp(isTablet ? 2.4 : 5), color: colors.accent, flexShrink: 1, marginRight: wp(2) }]}
        numberOfLines={1}
      >
        {title}
      </Text>
      {rightElement ?? <View style={{ width: wp(isTablet ? 2.5 : 5) }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: wp(6), paddingTop: hp(7), marginBottom: hp(4),
  },
  backBtn: {
    backgroundColor: "#1C1C1C", borderRadius: 100, borderWidth: 1, borderColor: "#C8A94F30",
  },
  title: { color: "#C8A94F", fontWeight: "600" },
});
