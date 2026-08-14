import React from "react";
import { Linking, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  ChatIcon as ChatBubbleLeftRightIcon,
  ChevronRightIcon,
  CoinsIcon as CurrencyDollarIcon,
  NotesIcon as DocumentTextIcon,
  LanguageIcon as GlobeAltIcon,
  VerifiedIcon as ShieldCheckIcon,
} from "@lib/icons";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";
import { logErrorToServer } from "@lib/errorLogger";

const WEBSITE_URL = "https://mycoachid.com";
const INSTAGRAM_URL = "https://www.instagram.com/mycoach.id";

interface Props {
  onOpenTNC?: (type: "training" | "payment") => void;
}

type LinkCardProps = {
  title: string;
  subtitle: string;
  accent: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  onPress: () => void;
};

const openLink = async (url: string): Promise<void> => {
  try {
    await Linking.openURL(url);
  } catch (error) {
    await logErrorToServer({ error, tag: "SupportSection:openLink", extra: { url } });
  }
};

function LinkCard({
  title,
  subtitle,
  accent,
  icon: Icon,
  onPress,
}: LinkCardProps): React.ReactNode {
  const { theme, colors } = useTheme();
  const text = colors.text;
  const subtext = colors.subtext;
  const border = colors.border;
  const surface = colors.surface;

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={{
        borderRadius: wp("4%"),
        borderWidth: 1,
        borderColor: border,
        backgroundColor: surface,
        overflow: "hidden",
      }}
    >
      <LinearGradient
        colors={[`${accent}18`, theme === "light" ? "rgba(255,255,255,0)" : "rgba(0,0,0,0)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          padding: wp("4%"),
          flexDirection: "row",
          alignItems: "center",
          gap: wp("3%"),
        }}
      >
        <View
          style={{
            width: wp("11%"),
            height: wp("11%"),
            maxWidth: 48,
            maxHeight: 48,
            borderRadius: wp("3.2%"),
            backgroundColor: `${accent}16`,
            borderWidth: 1,
            borderColor: `${accent}30`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={wp("5%")} color={accent} />
        </View>

        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: text,
              fontSize: wp("3.6%"),
              fontWeight: "900",
            }}
            numberOfLines={1}
          >
            {title}
          </Text>
          <Text
            style={{
              color: subtext,
              fontSize: wp("2.8%"),
              lineHeight: hp("2%"),
              marginTop: hp("0.25%"),
            }}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        </View>

        <View
          style={{
            width: wp("8%"),
            height: wp("8%"),
            maxWidth: 36,
            maxHeight: 36,
            borderRadius: wp("4%"),
            backgroundColor: `${accent}14`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ChevronRightIcon size={wp("4%")} color={accent} />
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function SupportSection({ onOpenTNC }: Props): React.ReactNode {
  const { theme, colors } = useTheme();
  const gold = "#E7CA66";
  const brass = "#C79B44";

  return (
    <Animated.View
      entering={FadeInDown.delay(260).duration(560)}
      style={{ marginTop: hp("3.2%") }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          marginBottom: hp("1.3%"),
          gap: wp("3%"),
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: colors.text,
              fontSize: wp("4.5%"),
              fontWeight: "900",
            }}
          >
            Support Center
          </Text>
          <Text
            style={{
              color: colors.subtext,
              fontSize: wp("3%"),
              lineHeight: hp("2.1%"),
              marginTop: hp("0.3%"),
            }}
          >
            Bantuan, komunitas, dan ketentuan utama dalam satu tempat.
          </Text>
        </View>
        <View
          style={{
            borderRadius: wp("5%"),
            paddingHorizontal: wp("2.6%"),
            paddingVertical: hp("0.55%"),
            borderWidth: 1,
            borderColor: `${gold}35`,
            backgroundColor: `${gold}12`,
          }}
        >
          <Text style={{ color: gold, fontSize: wp("2.5%"), fontWeight: "900" }}>
            VERIFIED
          </Text>
        </View>
      </View>

      <View style={{ gap: hp("1.1%") }}>
        <LinkCard
          title="Website MyCoach"
          subtitle="Info layanan, pembaruan fitur, dan pusat bantuan resmi."
          accent={gold}
          icon={GlobeAltIcon}
          onPress={() => openLink(WEBSITE_URL)}
        />
        <LinkCard
          title="Community Updates"
          subtitle="Ikuti tips, promo, dan update komunitas MyCoach."
          accent={brass}
          icon={ChatBubbleLeftRightIcon}
          onPress={() => openLink(INSTAGRAM_URL)}
        />
      </View>

      <View
        style={{
          marginTop: hp("2.2%"),
          borderRadius: wp("4.5%"),
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          overflow: "hidden",
        }}
      >
        <LinearGradient
          colors={[
            theme === "light" ? "rgba(231,202,102,0.12)" : "rgba(231,202,102,0.10)",
            "transparent",
          ]}
          style={{ padding: wp("4%") }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: wp("2.6%") }}>
            <View
              style={{
                width: wp("10%"),
                height: wp("10%"),
                maxWidth: 44,
                maxHeight: 44,
                borderRadius: wp("3%"),
                backgroundColor: `${gold}16`,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ShieldCheckIcon size={wp("5%")} color={gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: wp("3.8%"),
                  fontWeight: "900",
                }}
              >
                Terms & Conditions
              </Text>
              <Text
                style={{
                  color: colors.subtext,
                  fontSize: wp("2.8%"),
                  lineHeight: hp("2%"),
                  marginTop: hp("0.25%"),
                }}
              >
                Baca aturan training, pembayaran, refund, dan dispute.
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: wp("2.4%"), marginTop: hp("1.5%") }}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => onOpenTNC?.("training")}
              style={{
                flex: 1,
                borderRadius: wp("3.5%"),
                borderWidth: 1,
                borderColor: `${gold}30`,
                backgroundColor: `${gold}12`,
                padding: wp("3%"),
                minHeight: hp("8.2%"),
              }}
            >
              <DocumentTextIcon size={wp("4.6%")} color={gold} />
              <Text
                style={{
                  color: colors.text,
                  fontSize: wp("3.1%"),
                  fontWeight: "900",
                  marginTop: hp("0.7%"),
                }}
                numberOfLines={2}
              >
                Pelatihan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => onOpenTNC?.("payment")}
              style={{
                flex: 1,
                borderRadius: wp("3.5%"),
                borderWidth: 1,
                borderColor: `${brass}30`,
                backgroundColor: `${brass}12`,
                padding: wp("3%"),
                minHeight: hp("8.2%"),
              }}
            >
              <CurrencyDollarIcon size={wp("4.6%")} color={brass} />
              <Text
                style={{
                  color: colors.text,
                  fontSize: wp("3.1%"),
                  fontWeight: "900",
                  marginTop: hp("0.7%"),
                }}
                numberOfLines={2}
              >
                Pembayaran
              </Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>

      <View style={{ alignItems: "center", paddingTop: hp("2.4%") }}>
        <View
          style={{
            width: wp("10%"),
            height: 1,
            backgroundColor: colors.border,
            marginBottom: hp("1%"),
          }}
        />
        <Text
          style={{
            color: colors.subtext,
            fontSize: wp("2.5%"),
            fontWeight: "800",
            letterSpacing: 0,
          }}
        >
          MYCOACH INDONESIA
        </Text>
      </View>
    </Animated.View>
  );
}
