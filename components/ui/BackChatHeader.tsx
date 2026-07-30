// components/HeaderActions.tsx
import React from "react";
import { View, TouchableOpacity, Text } from "react-native";
import { ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@hooks/useTheme";
import { cw } from "@lib/responsive";

/**
 * Tinggi baris header (tanpa inset atas). Dipakai layar untuk menghitung
 * paddingTop konten supaya tidak lagi menebak dengan hp("13%") dan sebagainya.
 */
export const HEADER_ROW_HEIGHT = 56;

/** paddingTop yang benar untuk konten di bawah header absolute ini. */
export function useHeaderContentTop(extra = 12) {
  const insets = useSafeAreaInsets();
  return insets.top + HEADER_ROW_HEIGHT + extra;
}

interface HeaderActionsProps {
  backTo?: string;        // route tujuan saat klik back
  showChatDot?: boolean;  // kontrol titik notif
  onPressChat?: () => void;
  title?: string;         // opsional: label judul di sebelah tombol back (mis. Figma "Input PIN")
  hideChat?: boolean;     // opsional: sembunyikan tombol chat (layar minimal ala Figma PIN/OTP)
}

export default function HeaderActions({
  backTo = "/",
  showChatDot = false,
  onPressChat,
  title,
  hideChat = false,
}: HeaderActionsProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const buttonStyle = {
    backgroundColor: colors.iconSurface,
    borderColor: colors.border,
  };

  return (
    // Dulu memakai `top-2 pt-16` (72px tetap) sehingga tombol back terdorong
    // terlalu ke bawah di perangkat dengan status bar pendek dan terlalu mepet di
    // perangkat bernotch. Sekarang mengikuti inset atas perangkat.
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
        paddingTop: insets.top,
        height: insets.top + HEADER_ROW_HEIGHT,
        // Header absolute -> konten yang di-scroll lewat di belakangnya dan
        // terlihat menembus tombol/judul. Backdrop opaque menutupinya.
        backgroundColor: colors.bg,
      }}
    >
      <View
        pointerEvents="box-none"
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: cw(5),
        }}
      >
        <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
          <TouchableOpacity
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{
              padding: cw(2.5),
              borderRadius: 999,
              borderWidth: 1,
              ...buttonStyle,
            }}
            onPress={() => {
              if (backTo === "back") {
                router.back();
              } else {
                router.push(backTo);
              }
            }}
          >
            <ArrowLeftIcon size={cw(5.5)} color="#D6B24E" />
          </TouchableOpacity>

          {!!title && (
            <Text
              numberOfLines={1}
              style={{
                color: colors.text,
                fontWeight: "600",
                fontSize: cw(4),
                marginLeft: cw(3),
                flexShrink: 1,
              }}
            >
              {title}
            </Text>
          )}
        </View>

        {!hideChat && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onPressChat}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{
              position: "relative",
              padding: cw(2.5),
              borderRadius: 999,
              borderWidth: 1,
              ...buttonStyle,
            }}
          >
            <ChatBubbleOvalLeftEllipsisIcon size={cw(5.5)} color="#D6B24E" />
            {showChatDot && (
              <View
                style={{
                  position: "absolute",
                  top: cw(1.5),
                  right: cw(1.5),
                  width: cw(2.5),
                  height: cw(2.5),
                  borderRadius: 999,
                  backgroundColor: "#D6B24E",
                }}
              />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
