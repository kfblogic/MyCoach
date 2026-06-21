// components/ui/MenuItem.tsx
import React from "react";
import { TouchableOpacity, View, Text } from "react-native";
import { ChevronRightIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { useTheme } from "@hooks/useTheme";

type Props = {
  icon: React.ReactNode;
  label: string;
  onPress?: () => void;
  textColor?: string;
  chevron?: React.ReactNode | null; // bisa null untuk sembunyikan
  disabled?: boolean
};

export default function MenuItem({
  icon,
  label,
  onPress,
  textColor,
  chevron,
  disabled
}: Props) {
  const { isTablet } = useScreenSize();
  const { theme } = useTheme();
  const resolvedTextColor = textColor ?? (theme === "light" ? "text-[#0a0a0a]" : "text-white");
  const right =
    chevron === undefined
      ? <ChevronRightIcon size={wp(isTablet ? 2.2 : 4.2)} color="#d6b25e" />
      : chevron;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      className="flex-row items-center justify-between rounded-2xl mb-1"
      style={{ backgroundColor: "rgba(0,0,0,0)", paddingVertical: hp(isTablet ? 1.8 : 1.6), paddingHorizontal: wp(isTablet ? 4 : 5) }}
      disabled={disabled}
    >
      <View className="flex-row items-center">
        {icon}
        <Text
          className={`${resolvedTextColor} font-medium`}
          style={{ marginLeft: wp(2.5), fontSize: isTablet ? wp(1.5) : wp(4) }}
        >
          {label}
        </Text>
      </View>
      {right}
    </TouchableOpacity>
  );
}
