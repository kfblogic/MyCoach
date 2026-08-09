// components/HeaderActions.tsx
import React from "react";
import { View, TouchableOpacity, Text } from "react-native";
import { ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@hooks/useTheme";
import { cw } from "@lib/responsive";
import { C } from "@components/auth/AuthTokens";
import { svgIcon } from "@lib/icons";
import BackSvg from "@icons/back.svg";
import ChatSvg from "@icons/chat.svg";

// Mode forceDark memakai ikon Figma asli (panah tipis + gelembung chat outline),
// bukan heroicons solid — layar Figma kedua role menggambar ikon ini.
const FigmaBackIcon = svgIcon(BackSvg);
const FigmaChatIcon = svgIcon(ChatSvg);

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
  forceDark?: boolean;    // opsional: kunci ke token dark Figma (Home folder dkk), lepas dari useTheme() global
}

export default function HeaderActions({
  backTo = "/",
  showChatDot = false,
  onPressChat,
  title,
  hideChat = false,
  forceDark = false,
}: HeaderActionsProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const bg = forceDark ? C.bg : colors.bg;
  const textColor = forceDark ? C.textPrimary : colors.text;
  const iconColor = forceDark ? C.primary : "#D6B24E";
  const chatButtonStyle = forceDark
    ? { backgroundColor: C.surface, borderColor: C.surface, borderRadius: 16 }
    : { backgroundColor: colors.iconSurface, borderColor: colors.border, borderRadius: 999 };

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
        backgroundColor: bg,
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
            style={
              forceDark
                ? { padding: cw(2.5) }
                : { padding: cw(2.5), borderRadius: 999, borderWidth: 1, backgroundColor: colors.iconSurface, borderColor: colors.border }
            }
            onPress={() => {
              if (backTo === "back") {
                router.back();
              } else {
                router.push(backTo);
              }
            }}
          >
            {forceDark ? (
              <FigmaBackIcon size={cw(5.5)} color={C.textPrimary} />
            ) : (
              <ArrowLeftIcon size={cw(5.5)} color="#D6B24E" />
            )}
          </TouchableOpacity>

          {!!title && (
            <Text
              numberOfLines={1}
              style={{
                color: textColor,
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
              borderWidth: forceDark ? 0 : 1,
              ...chatButtonStyle,
            }}
          >
            {forceDark ? (
              <FigmaChatIcon size={cw(5.5)} color={iconColor} />
            ) : (
              <ChatBubbleOvalLeftEllipsisIcon size={cw(5.5)} color={iconColor} />
            )}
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
