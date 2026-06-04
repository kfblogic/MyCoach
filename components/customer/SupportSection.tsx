import React from "react";
import {
  Linking,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import { ChevronRightIcon } from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

import { useTheme } from "@hooks/useTheme";
import { logErrorToServer } from "@lib/errorLogger";

const WEBSITE_URL = "https://mycoachid.com";
const INSTAGRAM_URL = "https://www.instagram.com/mycoach.id";

const FONT = {
  regular: "AktRegular",
  medium: "AktMedium",
  semiBold: "AktSemiBold",
  bold: "AktBold",
} as const;

type FontScale = {
  title: number;
  body: number;
  small: number;
  tiny: number;
};

interface Props {
  onOpenTNC?: (type: "training" | "payment") => void;
}

type SupportRowProps = {
  title: string;
  subtitle: string;
  onPress: () => void;
  isLight: boolean;
  fs: FontScale;
  showDivider?: boolean;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const openLink = async (url: string): Promise<void> => {
  try {
    await Linking.openURL(url);
  } catch (error) {
    await logErrorToServer({
      error,
      tag: "SupportSection:openLink",
      extra: { url },
    });
  }
};

function SupportRow({
  title,
  subtitle,
  onPress,
  isLight,
  fs,
  showDivider = false,
}: SupportRowProps): React.ReactNode {
  return (
    <TouchableOpacity
      activeOpacity={0.76}
      onPress={onPress}
      style={{
        minHeight: hp("6.9%"),
        paddingHorizontal: wp("4%"),
        paddingVertical: hp("1.15%"),
        flexDirection: "row",
        alignItems: "center",
        gap: wp("3%"),
      }}
    >
      <View
        style={{
          flex: 1,
          minWidth: 0,
        }}
      >
        <Text
          style={{
            color: isLight ? "#17140B" : "rgba(255,255,255,0.92)",
            fontSize: fs.body,
            fontFamily: FONT.semiBold,
            letterSpacing: -0.15,
          }}
          numberOfLines={1}
        >
          {title}
        </Text>

        <Text
          style={{
            color: isLight
              ? "rgba(23,20,11,0.48)"
              : "rgba(255,255,255,0.44)",
            fontSize: fs.small,
            fontFamily: FONT.regular,
            marginTop: hp("0.22%"),
            lineHeight: fs.small + hp("0.55%"),
          }}
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      </View>

      <ChevronRightIcon
        size={wp("4.6%")}
        color={
          isLight
            ? "rgba(23,20,11,0.28)"
            : "rgba(255,255,255,0.28)"
        }
      />

      {showDivider ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: wp("4%"),
            right: wp("4%"),
            bottom: 0,
            height: 1,
            backgroundColor: isLight
              ? "rgba(23,20,11,0.07)"
              : "rgba(255,255,255,0.065)",
          }}
        />
      ) : null}
    </TouchableOpacity>
  );
}

export default function SupportSection({
  onOpenTNC,
}: Props): React.ReactNode {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const isLight = theme === "light";

  const fs: FontScale = {
    title: clamp(width * 0.052, 19, 24),
    body: clamp(width * 0.036, 13, 16),
    small: clamp(width * 0.032, 11, 14),
    tiny: clamp(width * 0.028, 10, 12),
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(260).duration(560)}
      style={{
        marginTop: hp("3.2%"),
        marginBottom: hp("2.4%"),
      }}
    >
      <View
        style={{
          marginBottom: hp("1.15%"),
        }}
      >
        <Text
          style={{
            color: isLight ? "#17140B" : "#F8F7F2",
            fontSize: fs.title,
            fontFamily: FONT.bold,
            letterSpacing: -0.3,
          }}
        >
          Support Center
        </Text>

        <Text
          style={{
            color: isLight
              ? "rgba(23,20,11,0.48)"
              : "rgba(255,255,255,0.44)",
            fontSize: fs.body,
            fontFamily: FONT.regular,
            lineHeight: fs.body + hp("0.75%"),
            marginTop: hp("0.25%"),
          }}
        >
          Bantuan, komunitas, dan ketentuan utama.
        </Text>
      </View>

      <View
        style={{
          borderRadius: wp("4.8%"),
          borderWidth: 1,
          borderColor: isLight
            ? "rgba(255,255,255,0.58)"
            : "rgba(255,255,255,0.085)",
          backgroundColor: isLight
            ? "rgba(244,241,232,0.28)"
            : "rgba(28,27,25,0.38)",
          overflow: "hidden",
          shadowColor: "#000000",
          shadowOpacity: isLight ? 0.04 : 0.14,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 8 },
          elevation: 2,
        }}
      >
        <BlurView
          intensity={isLight ? 30 : 50}
          tint={isLight ? "light" : "dark"}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
          }}
        />

        <LinearGradient
          pointerEvents="none"
          colors={
            isLight
              ? ([
                  "rgba(255,255,255,0.34)",
                  "rgba(245,240,224,0.08)",
                  "rgba(0,0,0,0.015)",
                ] as const)
              : ([
                  "rgba(255,255,255,0.085)",
                  "rgba(218,205,164,0.012)",
                  "rgba(0,0,0,0.12)",
                ] as const)
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
          }}
        />

        <SupportRow
          title="Website MyCoach"
          subtitle="Info layanan dan pusat bantuan resmi"
          onPress={() => openLink(WEBSITE_URL)}
          isLight={isLight}
          fs={fs}
          showDivider
        />

        <SupportRow
          title="Community Updates"
          subtitle="Tips, promo, dan update komunitas"
          onPress={() => openLink(INSTAGRAM_URL)}
          isLight={isLight}
          fs={fs}
          showDivider
        />

        <SupportRow
          title="Ketentuan Pelatihan"
          subtitle="Aturan booking, sesi, dan pembatalan"
          onPress={() => onOpenTNC?.("training")}
          isLight={isLight}
          fs={fs}
          showDivider
        />

        <SupportRow
          title="Ketentuan Pembayaran"
          subtitle="Informasi transaksi, refund, dan paket"
          onPress={() => onOpenTNC?.("payment")}
          isLight={isLight}
          fs={fs}
        />
      </View>
    </Animated.View>
  );
}