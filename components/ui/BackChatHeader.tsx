// components/HeaderActions.tsx
import React from "react";
import { View, TouchableOpacity } from "react-native";
import { ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import { useTheme } from "@hooks/useTheme";

interface HeaderActionsProps {
  backTo?: string;        // route tujuan saat klik back
  showChatDot?: boolean;  // kontrol titik notif
  onPressChat?: () => void; 
}

export default function HeaderActions({
  backTo = "/",
  showChatDot = false,
  onPressChat,
}: HeaderActionsProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const buttonStyle = {
    backgroundColor: colors.iconSurface,
    borderColor: colors.border,
  };

  return (
    <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center px-6 pt-16 z-10">

      {/* BUTTON BACK */}
      <TouchableOpacity
        activeOpacity={0.8}
        className="p-2.5 rounded-full border"
        style={buttonStyle}
        onPress={() => {
          if (backTo === "back") {
            router.back();
          }
          else {
            router.push(backTo)
          }
        }}
      >
        <ArrowLeftIcon size={22} color="#D6B24E" />
      </TouchableOpacity>

      {/* BUTTON CHAT */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPressChat}
        className="relative p-2.5 rounded-full border"
        style={buttonStyle}
      >
        <ChatBubbleOvalLeftEllipsisIcon size={22} color="#D6B24E" />

        {showChatDot && (
          <View className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-[#D6B24E] rounded-full" />
        )}
      </TouchableOpacity>
    </View>
  );
}
