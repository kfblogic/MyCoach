import React, { useCallback, useEffect, useMemo, useState } from "react";
import CopilotIcon from "@assets/icons/copilot.svg";
import { BlurView } from "expo-blur";
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

import GymIcon from "@assets/icons/gym.svg";
import PilatesIcon from "@assets/icons/pilates.svg";
import ProgressIcon from "@assets/icons/progress.svg";
import GlassIcon from "@assets/icons/glass.svg";
import GembokIcon from "@assets/icons/gembok.svg";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn,
  FadeInDown,
  FadeOut, 
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming, } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import PaketIcon from "@assets/icons/paket.svg";
import { router } from "expo-router";
import {
  MagnifyingGlassIcon,
} from "react-native-heroicons/solid";
import {
  ArrowRightIcon,
  BoltIcon,
  ChatBubbleLeftRightIcon,
  ClipboardDocumentListIcon,
  FireIcon,
  GiftIcon,
  ChevronRightIcon,
  LockClosedIcon,
  MapPinIcon,
  PlayIcon,
  SparklesIcon,
  StarIcon,
  UserCircleIcon,
  XMarkIcon,
} from "react-native-heroicons/solid";
import {
  CopilotStep,
  walkthroughable,
  useCopilot,
} from "react-native-copilot";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import Svg, {
  Circle,
  Defs,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import SkeletonLoader from "@components/ui/SkeletonLoader";
import SupportSection from "@components/customer/SupportSection";
import TutorialOverlay from "@components/customer/TutorialOverlay";
import TNCModal from "@components/customer/TNCModal";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { useTheme } from "@hooks/useTheme";
import { useProfile } from "@hooks/useProfile";
import { useCategoriesRealtime, type Category } from "@hooks/useCategoriesRealtime";
import { useTrainerRealtime } from "@hooks/trainer/useTrainerRealtime";
import { useCustomerPackageSessionsRealtime } from "@hooks/customer/useCustomerPackageSessionsRealtime";
import { useNotifications } from "@hooks/useNotifications";
import MapsIcon from "@assets/icons/map.svg";
import TrainerIcon from "@assets/icons/trainer.svg";
import CalendarIcon from "@assets/icons/calendar.svg";
import RiwayatIcon from "@assets/icons/riwayat.svg";

const WalkthroughableTouchable = walkthroughable(TouchableOpacity);
const WalkthroughableView = walkthroughable(View);

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80";

const AMBIENT_BG =
  "data:image/jpeg;base64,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";


const TRAINING_LIBRARY = [
  {
    id: "power",
    title: "Strength Primer",
    category: "Gym",
    duration: "38 menit",
    image:
      "https://images.unsplash.com/photo-1534368270820-9de3d8053204?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "mobility",
    title: "Mobility Reset",
    category: "Recovery",
    duration: "24 menit",
    image:
      "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "cardio",
    title: "Cardio Control",
    category: "Cardio",
    duration: "30 menit",
    image:
      "https://images.unsplash.com/photo-1549060279-7e168fcee0c2?auto=format&fit=crop&w=900&q=80",
  },
];

const FONT = {
  regular: "AktRegular",
  medium: "AktMedium",
  semiBold: "AktSemiBold",
  bold: "AktBold",
  black: "AktExtraBold",
  moul: "Moul_400Regular",
} as const;

type TncType = "training" | "payment";

type Palette = {
  isLight: boolean;
  ink: string;
  deep: string;
  coal: string;
  steel: string;
  slate: string;
  line: string;
  glass: string;
  glassStrong: string;
  gold: string;
  champagne: string;
  amber: string;
  bronze: string;
  copper: string;
  rust: string;
  brown: string;
  white: string;
  text: string;
  subtext: string;
  muted: string;
  surface: string;
  surfaceAlt: string;
  surfaceMuted: string;
  border: string;
  input: string;
  placeholder: string;
  iconSurface: string;
  shadow: string;
};

type FontScale = {
  hero: number;
  display: number;
  title: number;
  section: number;
  body: number;
  small: number;
  tiny: number;
  caption: number;
};

type SpaceScale = {
  page: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
};

type QuickAction = {
  id: string;
  title: string;
  caption: string;
  icon: React.ComponentType<{
    width?: number | string;
    height?: number | string;
    color?: string;
  }>;
  accent: string;
  onPress: () => void;
};


const categoryIconMap: Record<
  string,
  React.ComponentType<{
    width?: number | string;
    height?: number | string;
    color?: string;
  }>
> = {
  gym: GymIcon,
  pilates: PilatesIcon,
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "MC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const formatRupiahCompact = (value: number | null | undefined): string => {
  if (typeof value !== "number") return "Harga fleksibel";
  if (value >= 1000000) return `Rp ${(value / 1000000).toFixed(1)} jt`;
  if (value >= 1000) return `Rp ${Math.round(value / 1000)} rb`;
  return `Rp ${value.toLocaleString("id-ID")}`;
};

const getCardTone = (isLight: boolean) => ({
  background: isLight
    ? "rgba(244,241,232,0.30)"
    : "rgba(28,27,25,0.38)",
  border: isLight
    ? "rgba(255,255,255,0.66)"
    : "rgba(255,255,255,0.10)",
  iconSurface: isLight
    ? "rgba(255,255,255,0.64)"
    : "rgba(255,255,255,0.085)",
  gradient: isLight
    ? ([
        "rgba(255,255,255,0.44)",
        "rgba(245,240,224,0.11)",
        "rgba(0,0,0,0.015)",
      ] as const)
    : ([
        "rgba(255,255,255,0.11)",
        "rgba(218,205,164,0.018)",
        "rgba(0,0,0,0.12)",
      ] as const),
});

function AmbientBackground({ palette }: { palette: Palette }): React.ReactNode {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        backgroundColor: palette.isLight ? "#F7F4EC" : "#0A0908",
        overflow: "hidden",
      }}
    >
        <LinearGradient
          colors={
            palette.isLight
              ? ["#F7F4EC", "#EFE7D2", "#FFFDF8"]
              : ["#0A0908", "#14120F", "#090807"]
          }
          locations={[0, 0.46, 1]}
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

<Image
  source={{ uri: AMBIENT_BG }}
  resizeMode="cover"
  blurRadius={palette.isLight ? 18 : 22}
  style={{
    position: "absolute",
    top: -hp("4%"),
    width: wp("130%"),
    height: hp("108%"),
    alignSelf: "center",
    opacity: palette.isLight ? 0.72 : 1,
    transform: [{ translateX: -wp("10%") }],
  }}
/>

      <LinearGradient
        colors={
          palette.isLight
            ? [
                "rgba(255,255,255,0.20)",
                "rgba(232,199,90,0.04)",
                "rgba(255,255,255,0.38)",
              ]
            : [
                "rgba(255,255,255,0.018)",
                "rgba(232,199,90,0.028)",
                "rgba(0,0,0,0.28)",
              ]
        }
        locations={[0, 0.42, 1]}
        start={{ x: 0.22, y: 0 }}
        end={{ x: 0.82, y: 1 }}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
      />

      <LinearGradient
        colors={
          palette.isLight
            ? ["rgba(255,255,255,0)", "rgba(248,241,212,0.24)", "rgba(248,241,212,0.72)"]
            : ["rgba(0,0,0,0)", "rgba(0,0,0,0.42)", "rgba(0,0,0,0.96)"]
        }
        locations={[0, 0.56, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
      />
    </View>
  );
}

function FrostPanel({
  children,
  palette,
  accent,
  style,
}: {
  children: React.ReactNode;
  palette: Palette;
  accent?: string;
  style?: object;
}): React.ReactNode {
  return (
    <View
      style={{
        borderRadius: wp("6.8%"),
        borderWidth: 0,
        borderColor: "transparent",
        backgroundColor: palette.isLight ? "rgba(255,255,255,0.36)" : "rgba(255,255,255,0.085)",
        overflow: "hidden",
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.04 : 0.16,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 12 },
        elevation: 2,
        ...style,
      }}
    >
      <LinearGradient
        pointerEvents="none"
        colors={
          palette.isLight
            ? ["rgba(255,255,255,0.42)", "rgba(255,255,255,0.14)", "rgba(255,255,255,0.04)"]
            : ["rgba(255,255,255,0.135)", "rgba(255,255,255,0.052)", "rgba(0,0,0,0.05)"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: hp("7%"),
          borderTopLeftRadius: wp("6.8%"),
          borderTopRightRadius: wp("6.8%"),
          backgroundColor: palette.isLight ? "rgba(255,255,255,0.26)" : "rgba(255,255,255,0.04)",
        }}
      />
      {children}
    </View>
  );
}

function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  palette,
  fs,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  palette: Palette;
  fs: FontScale;
}): React.ReactNode {
  return (
    <View style={{ marginBottom: hp("1.25%") }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: wp("3%"),
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: palette.text,
              fontSize: fs.title,
              fontFamily: FONT.bold,
            
            }}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>

        {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          activeOpacity={0.72}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={{
            paddingHorizontal: wp("1%"),
            paddingVertical: hp("0.4%"),
          }}
        >
          <Text
            style={{
              color: palette.isLight ? "rgba(21,18,6,0.38)" : "rgba(255,255,255,0.32)",
              fontSize: fs.body,
              fontFamily: FONT.regular,
              letterSpacing: -0.1,
              textDecorationLine: "underline",
              textDecorationColor: palette.isLight ? "rgba(21,18,6,0.28)" : "rgba(255,255,255,0.24)",
            }}
          >
            {actionLabel}
          </Text>
        </TouchableOpacity>
      ) : null}
      </View>

      {subtitle ? (
        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.body,
            marginTop: hp("0.05%"),
            lineHeight: fs.body + hp("1.1%"),
            fontFamily: FONT.regular,
          }}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

function Badge({
  label,
  icon: Icon,
  palette,
  fs,
  accent,
}: {
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  palette: Palette;
  fs: FontScale;
  accent?: string;
}): React.ReactNode {
  const active = accent ?? palette.gold;

  return (
    <View
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: wp("1.4%"),
        borderRadius: wp("9%"),
        paddingHorizontal: wp("3%"),
        paddingVertical: hp("0.58%"),
        backgroundColor: `${active}18`,
        borderWidth: 1,
        borderColor: palette.line,
      }}
    >
      <Icon size={wp("3.8%")} color={active} />
      <Text
        style={{
          color: active,
          fontSize: fs.tiny,
          fontFamily: FONT.black,
          letterSpacing: 0.7,
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

function SearchCommand({
  value,
  onChangeText,
  onSubmit,
  palette,
  fs,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
  palette: Palette;
  fs: FontScale;
}): React.ReactNode {
  return (
    <CopilotStep
      text="Command center ini untuk mencari trainer langsung. Tulis nama atau kategori, lalu tekan ikon pencarian untuk masuk ke daftar trainer."
      order={3}
      name="home-command-search"
    >
    <WalkthroughableView
      style={{
        marginTop: hp("0.2%"),
        marginBottom: hp("0.8%"),
        borderRadius: 999,
        borderWidth: 1,
        borderColor: palette.isLight
          ? "rgba(21,18,6,0.12)"
          : "rgba(232,199,90,0.14)",
        backgroundColor: palette.isLight
          ? "rgba(225,222,212,0.42)"
          : "rgba(15,15,14,0.58)",
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.04 : 0.12,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
        elevation: 2,
        paddingLeft: wp("4.2%"),
        paddingRight: wp("2%"),
        paddingVertical: hp("0.55%"),
        flexDirection: "row",
        alignItems: "center",
        gap: wp("2%"),
        overflow: "hidden",
      }}
    >
    <LinearGradient
      pointerEvents="none"
      colors={
        palette.isLight
          ? ([
              "rgba(255,255,255,0.24)",
              "rgba(255,255,255,0.06)",
              "rgba(0,0,0,0.02)",
            ] as const)
          : ([
              "rgba(255,255,255,0.07)",
              "rgba(232,199,90,0.015)",
              "rgba(0,0,0,0.14)",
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

          <TextInput
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={onSubmit}
            placeholder="Cari trainer, kelas, atau lokasi"
            placeholderTextColor="rgba(255,255,255,0.38)"
            returnKeyType="search"
            autoCapitalize="none"
            style={{
              flex: 1,
              color: "rgba(255,255,255,0.92)",
              fontSize: fs.body,
              paddingVertical: 0,
              fontFamily: FONT.medium,
              letterSpacing: -0.1,
            }}
          />

          <TouchableOpacity
            onPress={onSubmit}
            activeOpacity={0.72}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{
              width: wp("8.4%"),
              height: wp("8.4%"),
              maxWidth: 36,
              maxHeight: 36,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
          <GlassIcon
            width={wp("4.8%")}
            height={wp("4.8%")}
            color="rgba(255,255,255,0.52)"
            strokeWidth={3}
          />
          </TouchableOpacity>
        </WalkthroughableView>
    </CopilotStep>
  );
}

function PremiumProgressRing({
  progressPercent,
  hasSessions,
  loading,
  palette,
  fs,
}: {
  progressPercent: number;
  hasSessions: boolean;
  loading: boolean;
  palette: Palette;
  fs: FontScale;
}): React.ReactNode {
  const size = wp("12.4%");
  const strokeWidth = 3.5;
  const radius = size / 2 - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (Math.min(progressPercent, 100) / 100) * circumference;

  return (
    <View
      style={{
        width: size,
        height: size,
        maxWidth: 52,
        maxHeight: 52,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${size} ${size}`}
        style={{
          position: "absolute",
          transform: [{ rotate: "-90deg" }],
        }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={
            palette.isLight
              ? "rgba(21,18,6,0.10)"
              : "rgba(255,255,255,0.10)"
          }
          strokeWidth={strokeWidth}
        />

        {hasSessions ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={palette.gold}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
          />
        ) : null}
      </Svg>

      <Text
        style={{
          color: hasSessions
            ? palette.gold
            : palette.isLight
              ? "rgba(21,18,6,0.48)"
              : "rgba(255,255,255,0.58)",
          fontSize: fs.tiny,
          fontFamily: FONT.black,
          letterSpacing: -0.25,
        }}
      >
        {loading ? "--" : `${progressPercent}%`}
      </Text>
    </View>
  );
}

function SessionStatusCard({
  totalSessions,
  loading,
  palette,
  fs,
  screenWidth,
  onPress,
}: {
  totalSessions: number;
  loading: boolean;
  palette: Palette;
  fs: FontScale;
  screenWidth: number;
  onPress: () => void;
}): React.ReactNode {
  const hasSessions = totalSessions > 0;
  const maxVisualSessions = 12;
  const progress = Math.min(totalSessions / maxVisualSessions, 1);
  const progressPercent = Math.round(progress * 100);

  const pulse = useSharedValue(0.25);

  useEffect(() => {
  pulse.value = withRepeat(
    withTiming(1, {
      duration: 1100,
      easing: Easing.inOut(Easing.ease),
    }),
    -1,
    true,
  );
}, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: 0.96 + pulse.value * 0.10 }],
  }));

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.88}
      style={{
      marginTop: hp("1.2%"),
      borderRadius: wp("5.4%"),
      borderWidth: 1,
      borderColor: palette.isLight
        ? "rgba(126,96,20,0.14)"
        : "rgba(232,199,90,0.12)",
      backgroundColor: palette.isLight
        ? "rgba(244,241,232,0.34)"
        : "rgba(17,16,14,0.82)",
      shadowColor: "#000000",
      shadowOpacity: palette.isLight ? 0.05 : 0.18,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 3,
      overflow: "hidden",
    }}
    >
      <BlurView
        intensity={palette.isLight ? 34 : 58}
        tint={palette.isLight ? "light" : "dark"}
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
          [
            "rgba(232,199,90,0.085)",
            "rgba(232,199,90,0.018)",
            "rgba(0,0,0,0)",
          ] as const
        }
        locations={[0, 0.42, 1]}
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

<LinearGradient
  pointerEvents="none"
  colors={
    palette.isLight
      ? [
          "rgba(255,255,255,0.30)",
          "rgba(239,232,211,0.18)",
          "rgba(160,116,27,0.10)",
        ]
      : [
          "rgba(18,18,17,0.94)",
          "rgba(27,24,19,0.90)",
          "rgba(72,52,17,0.34)",
        ]
  }
  locations={[0, 0.58, 1]}
  start={{ x: 0, y: 0.5 }}
  end={{ x: 1, y: 0.5 }}
  style={{
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  }}
/>

<View
  pointerEvents="none"
  style={{
    position: "absolute",
    right: -wp("15%"),
    top: -hp("8%"),
    width: wp("52%"),
    height: wp("52%"),
    opacity: palette.isLight ? 0.18 : 0.24,
  }}
>
  <Svg width="100%" height="100%">
    <Defs>
      <RadialGradient id="sessionCardGlow" cx="50%" cy="50%" rx="50%" ry="50%">
        <Stop
          offset="0%"
          stopColor={palette.gold}
          stopOpacity="0.42"
        />
        <Stop
          offset="45%"
          stopColor={palette.gold}
          stopOpacity="0.16"
        />
        <Stop
          offset="100%"
          stopColor={palette.gold}
          stopOpacity="0"
        />
      </RadialGradient>
    </Defs>

    <Rect width="100%" height="100%" fill="url(#sessionCardGlow)" />
  </Svg>
</View>

    <LinearGradient
      pointerEvents="none"
      colors={
        palette.isLight
          ? [
              "rgba(255,255,255,0.24)",
              "rgba(255,255,255,0.05)",
              "rgba(0,0,0,0.01)",
            ]
          : [
              "rgba(255,255,255,0.08)",
              "rgba(255,255,255,0.018)",
              "rgba(0,0,0,0.08)",
            ]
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

      <View
        style={{
          paddingHorizontal: wp("4%"),
          paddingVertical: hp("1.35%"),
          flexDirection: "row",
          alignItems: "center",
          gap: wp("3%"),
        }}
      >
        <View
          style={{
            width: wp("11.8%"),
            height: wp("11.8%"),
            maxWidth: 50,
            maxHeight: 50,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                width: "100%",
                height: "100%",
                borderRadius: 999,
                backgroundColor: palette.isLight
                  ? "rgba(232,199,90,0.22)"
                  : "rgba(232,199,90,0.16)",
                shadowColor: palette.gold,
                shadowOpacity: 0.28,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 0 },
                elevation: 4,
              },
              pulseStyle,
            ]}
          />

          <View
            style={{
              width: "84%",
              height: "84%",
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: palette.isLight
                ? "rgba(255,255,255,0.58)"
                : "rgba(255,255,255,0.085)",
            }}
          >
            <ProgressIcon
              width={wp("9%")}
              height={wp("9%")}
              color={palette.gold}
            />
          </View>
        </View>

        <View
          style={{
            flex: 1,
            minWidth: 0,
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: palette.text,
              fontSize: fs.section,
              fontFamily: FONT.black,
              lineHeight: fs.section + hp("0.5%"),
            }}
            numberOfLines={1}
          >
            {hasSessions ? "Sesi Tersisa" : "Belum Aktif"}
          </Text>

          <Text
            style={{
              color: palette.subtext,
              fontSize: fs.caption,
              fontFamily: FONT.medium,
              marginTop: hp("0.25%"),
              lineHeight: fs.caption + hp("0.45%"),
            }}
            numberOfLines={1}
          >
            {hasSessions ? "Paket aktif kamu" : "Mulai booking"}
          </Text>
        </View>

        <View
          style={{
            width: 1,
            height: hp("4.2%"),
            marginHorizontal: wp("2.2%"),
            backgroundColor: palette.isLight
              ? "rgba(21,18,6,0.10)"
              : "rgba(255,255,255,0.10)",
          }}
        />

        <View
          style={{
            width: wp("12%"),
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {loading ? (
            <SkeletonLoader
              width={wp("8%")}
              height={hp("2.4%")}
              borderRadius={999}
            />
          ) : (
            <Text
              style={{
                color: palette.text,
                fontSize: fs.section,
                fontFamily: FONT.black,
                lineHeight: clamp(screenWidth * 0.068, 26, 34),
              }}
              numberOfLines={1}
            >
              {totalSessions}
            </Text>
          )}

          <Text
            style={{
              color: palette.subtext,
              fontSize: fs.caption,
              fontFamily: FONT.medium,
              marginTop: hp("0.25%"),
              lineHeight: fs.caption + hp("0.45%"),
            }}
            numberOfLines={1}
          >
            sesi
          </Text>
        </View>

        <View
          style={{
            width: wp("11.8%"),
            height: wp("11.8%"),
            maxWidth: 50,
            maxHeight: 50,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            marginLeft: wp("0.5%"),
          }}
        >
          <View
            style={{
              position: "absolute",
              width: "100%",
              height: "100%",
              borderRadius: 999,
              borderWidth: 5,
              borderColor: "rgba(255,255,255,0.10)",
            }}
          />

          <View
            style={{
              position: "absolute",
              width: "100%",
              height: "100%",
              borderRadius: 999,
              borderWidth: 5,
              borderTopColor: hasSessions
                ? palette.gold
                : "rgba(255,255,255,0.16)",
              borderLeftColor:
                progressPercent >= 25
                  ? palette.gold
                  : "rgba(255,255,255,0.10)",
              borderBottomColor:
                progressPercent >= 50
                  ? palette.gold
                  : "rgba(255,255,255,0.10)",
              borderRightColor:
                progressPercent >= 75
                  ? palette.gold
                  : "rgba(255,255,255,0.10)",
              transform: [{ rotate: "-45deg" }],
            }}
          />

          <Text
            style={{
              color: hasSessions ? palette.gold : palette.subtext,
              fontSize: fs.tiny,
              fontFamily: FONT.black,
              letterSpacing: -0.2,
            }}
          >
            {loading ? "--" : `${progressPercent}%`}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}
function MiniMetric({
  label,
  value,
  accent,
  palette,
  fs,
  loading,
  onPress,
}: {
  label: string;
  value: string | number;
  accent: string;
  palette: Palette;
  fs: FontScale;
  loading?: boolean;
  onPress?: () => void;
}): React.ReactNode {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.88}
      style={{
        flex: 1,
        minHeight: hp("10.4%"),
        borderRadius: wp("5%"),
        borderWidth: 0,
        borderColor: "transparent",
        backgroundColor: palette.isLight ? "rgba(255,255,255,0.36)" : "rgba(255,255,255,0.082)",
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.04 : 0.14,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 2,
        padding: wp("3.25%"),
        overflow: "hidden",
      }}
    >
      <LinearGradient
        pointerEvents="none"
        colors={
          palette.isLight
            ? ["rgba(255,255,255,0.42)", "rgba(255,255,255,0.14)", "rgba(0,0,0,0.015)"]
            : ["rgba(255,255,255,0.12)", "rgba(255,255,255,0.04)", "rgba(0,0,0,0.1)"]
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

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.small,
            fontFamily: FONT.black,
            flex: 1,
            letterSpacing: 0.35,
          }}
          numberOfLines={1}
        >
          {label.toUpperCase()}
        </Text>

        <View
          style={{
            width: wp("5.4%"),
            height: 2,
            borderRadius: 2,
            backgroundColor: accent,
            opacity: 0.42,
          }}
        />
      </View>

      {loading ? (
        <SkeletonLoader
          width={wp("16%")}
          height={hp("2.1%")}
          borderRadius={8}
          style={{ marginTop: hp("1.05%") }}
        />
      ) : (
        <Text
          style={{
            color: palette.text,
            fontSize: fs.title,
            fontFamily: FONT.black,
            marginTop: hp("1%"),
            letterSpacing: -0.5,
          }}
          numberOfLines={1}
        >
          {value}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function QuickActionTile({
  action,
  palette,
  fs,
}: {
  action: QuickAction;
  palette: Palette;
  fs: FontScale;
  compact: boolean;
}): React.ReactNode {
  const Icon = action.icon;
  const iconColor = palette.gold;
  const cardTone = getCardTone(palette.isLight);

  return (
  <TouchableOpacity
    onPress={action.onPress}
    activeOpacity={0.88}
    style={{
      width: "48.5%",
      minHeight: hp("7.2%"),
      borderRadius: wp("4.6%"),
      borderWidth: 1,
      borderColor: cardTone.border,
      backgroundColor: cardTone.background,
      shadowColor: "#000000",
      shadowOpacity: palette.isLight ? 0.05 : 0.16,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 8 },
      elevation: 3,
      paddingHorizontal: wp("2.6%"),
      paddingVertical: hp("0.9%"),
      overflow: "hidden",
    }}
  >
<BlurView
  intensity={palette.isLight ? 34 : 58}
  tint={palette.isLight ? "light" : "dark"}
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
  colors={cardTone.gradient}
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

    <View
      style={{
        flex: 1,
        
        flexDirection: "row",
        alignItems: "center",
        gap: wp("2.4%"),
      }}
    >
      <View
        style={{
          width: wp("12%"),
          height: wp("12%"),
          maxWidth: 43,
          maxHeight: 43,
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: cardTone.iconSurface,
        }}
      >
        <Icon
          width={wp("6%")}
          height={wp("6%")}
          color={iconColor}
        />
      </View>

      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            color: palette.text,
            fontSize: fs.body + 1,
            fontFamily: FONT.bold,
          }}
          numberOfLines={1}
        >
          {action.title}
        </Text>

        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.tiny,
            fontFamily: FONT.regular,
            marginTop: hp("0.16%"),
            lineHeight: fs.tiny + hp("0.55%"),
          }}
          numberOfLines={1}
        >
          {action.caption}
        </Text>
      </View>
    </View>
  </TouchableOpacity>
  );
}
function CategoryCard({
  item,
  selected,
  palette,
  fs,
  accent,
  onPress,
}: {
  item: Category;
  selected: boolean;
  palette: Palette;
  fs: FontScale;
  accent: string;
  onPress: () => void;
}): React.ReactNode {
  const categoryKey = item.name.toLowerCase().trim();
  const Icon = categoryIconMap[categoryKey];
  const iconColor = selected ? palette.gold : accent;
  const cardTone = getCardTone(palette.isLight);

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.84}
      style={{
        width: wp("24%"),
      }}
    >
    <View
      style={{
        width: "100%",
        height: hp("10.2%"),
        borderRadius: wp("4.8%"),
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: selected
          ? "rgba(232,199,90,0.28)"
          : cardTone.border,
        backgroundColor: cardTone.background,
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.04 : 0.14,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 7 },
        elevation: 2,
        overflow: "hidden",
        paddingHorizontal: wp("2%"),
        paddingVertical: hp("0.8%"),
      }}
    >
      <BlurView
        intensity={palette.isLight ? 34 : 58}
        tint={palette.isLight ? "light" : "dark"}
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
          selected
            ? palette.isLight
              ? ([
                  "rgba(255,255,255,0.58)",
                  "rgba(255,249,226,0.20)",
                  "rgba(232,199,90,0.07)",
                ] as const)
              : ([
                  "rgba(255,255,255,0.16)",
                  "rgba(232,199,90,0.045)",
                  "rgba(0,0,0,0.10)",
                ] as const)
            : cardTone.gradient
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

      {Icon ? (
        <Icon
          width={wp("7.4%")}
          height={wp("7.4%")}
          color={iconColor}
        />
      ) : (
        <Image
          source={{
            uri:
              item.image_url ||
              "https://cdn-icons-png.flaticon.com/512/68/68736.png",
          }}
          style={{
            width: wp("7.4%"),
            height: wp("7.4%"),
            tintColor: iconColor,
          }}
          resizeMode="contain"
        />
      )}

      <Text
        style={{
          color: selected ? palette.gold : palette.text,
          fontSize: fs.body + 1,
          fontFamily: FONT.semiBold,
          textAlign: "center",
          marginTop: hp("0.65%"),
          lineHeight: fs.body + hp("0.55%"),
        }}
        numberOfLines={1}
      >
        {item.name}
      </Text>
    </View>
    </TouchableOpacity>
  );
}

function LockedLibraryCard({
  item,
  width,
  palette,
  fs,
  accent,
  onPress,
}: {
  item: (typeof TRAINING_LIBRARY)[number];
  width: number;
  palette: Palette;
  fs: FontScale;
  accent: string;
  onPress: () => void;
}): React.ReactNode {
  const cardTone = getCardTone(palette.isLight);

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={{
        width,
        marginRight: wp("3%"),
        borderRadius: wp("5.2%"),
        borderWidth: 1,
        borderColor: palette.isLight
          ? "rgba(255,255,255,0.58)"
          : "rgba(255,255,255,0.09)",
        backgroundColor: cardTone.background,
        shadowColor: "#000000",
        shadowOpacity: palette.isLight ? 0.06 : 0.18,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 9 },
        elevation: 3,
        overflow: "hidden",
      }}
    >
      <BlurView
        intensity={palette.isLight ? 32 : 54}
        tint={palette.isLight ? "light" : "dark"}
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
          palette.isLight
            ? ([
                "rgba(255,255,255,0.34)",
                "rgba(245,240,224,0.08)",
                "rgba(0,0,0,0.015)",
              ] as const)
            : ([
                "rgba(255,255,255,0.10)",
                "rgba(218,205,164,0.018)",
                "rgba(0,0,0,0.14)",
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

      <View
        style={{
          height: hp("16%"),
          backgroundColor: palette.surfaceAlt,
          overflow: "hidden",
        }}
      >
        <Image
          source={{ uri: item.image }}
          style={{
            width: "100%",
            height: "100%",
          }}
          resizeMode="cover"
        />

        <LinearGradient
          pointerEvents="none"
          colors={
            [
              "rgba(0,0,0,0.02)",
              "rgba(0,0,0,0.16)",
              "rgba(0,0,0,0.72)",
            ] as const
          }
          locations={[0, 0.55, 1]}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
          }}
        />

        <View
          style={{
            position: "absolute",
            left: wp("3%"),
            bottom: wp("3%"),
            flexDirection: "row",
            alignItems: "center",
            gap: wp("1%"),
            borderRadius: 999,
            paddingHorizontal: wp("2.3%"),
            paddingVertical: hp("0.42%"),
            backgroundColor: "rgba(16,16,15,0.58)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.10)",
          }}
        >
          <PlayIcon
            size={wp("3.1%")}
            color="rgba(255,255,255,0.88)"
          />

          <Text
            style={{
              color: "rgba(255,255,255,0.88)",
              fontSize: fs.tiny,
              fontFamily: FONT.semiBold,
              letterSpacing: 0.25,
            }}
          >
            PREVIEW
          </Text>
        </View>

        <View
          style={{
            position: "absolute",
            right: wp("3%"),
            top: wp("3%"),
            width: wp("8.4%"),
            height: wp("8.4%"),
            maxWidth: 36,
            maxHeight: 36,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(18,18,17,0.52)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.10)",
          }}
        >
          <GembokIcon
             height={wp("4%")}
            color={palette.gold}
          />
        </View>
      </View>

      <View
        style={{
          paddingHorizontal: wp("3.4%"),
          paddingTop: hp("1.1%"),
          paddingBottom: hp("1.25%"),
        }}
      >
        <Text
          style={{
            color: palette.text,
            fontSize: fs.body,
            fontFamily: FONT.bold,
            letterSpacing: -0.15,
          }}
          numberOfLines={1}
        >
          {item.title}
        </Text>

        <Text
          style={{
            color: palette.subtext,
            fontSize: fs.tiny,
            fontFamily: FONT.regular,
            marginTop: hp("0.32%"),
          }}
          numberOfLines={1}
        >
          {item.category} · {item.duration}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function ComingSoonModal({
  visible,
  palette,
  fs,
  onClose,
}: {
  visible: boolean;
  palette: Palette;
  fs: FontScale;
  onClose: () => void;
}): React.ReactNode {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(160)}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.78)",
          justifyContent: "center",
          paddingHorizontal: wp("5%"),
        }}
      >
        <View
          style={{
            borderRadius: wp("6.5%"),
            backgroundColor: palette.deep,
            borderWidth: 1,
            borderColor: palette.line,
            overflow: "hidden",
          }}
        >
          <LinearGradient
            colors={[`${palette.gold}1E`, `${palette.bronze}12`, palette.deep]}
            style={{ padding: wp("5%") }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: wp("3%") }}>
              <View style={{ flex: 1 }}>

                <Text
                  style={{
                    color: "#FFFFFF",
                    fontSize: fs.title,
                    fontFamily: FONT.black,
                    marginTop: hp("1.1%"),
                  }}
                >
                  Training Videos akan segera hadir!
                </Text>

                <Text
                  style={{
                    color: "rgba(255,255,255,0.7)",
                    fontSize: fs.small,
                    lineHeight: fs.small + hp("0.7%"),
                    marginTop: hp("0.8%"),
                    fontFamily: FONT.regular,
                  }}
                >
                  Konten premium berisi program ringkas, warm-up, teknik dasar, dan latihan mandiri yang bisa dipakai di rumah maupun gym.
                </Text>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={{
                  width: wp("10%"),
                  height: wp("10%"),
                  maxWidth: 44,
                  maxHeight: 44,
                  borderRadius: wp("3.8%"),
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderColor: palette.line,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <XMarkIcon size={wp("4.6%")} color={palette.gold} />
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: hp("2%"), gap: hp("1%") }}>
              {TRAINING_LIBRARY.map((item, index) => {
                const accents = [palette.gold, palette.amber, palette.rust, palette.bronze];
                const accent = accents[index % accents.length];

                return (
                  <View
                    key={item.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: wp("3%"),
                      borderRadius: wp("4.4%"),
                      borderWidth: 1,
                      borderColor: palette.line,
                      backgroundColor: "rgba(255,255,255,0.07)",
                      padding: wp("3%"),
                    }}
                  >
                    <Image
                      source={{ uri: item.image }}
                      style={{
                        width: wp("16%"),
                        height: wp("16%"),
                        borderRadius: wp("3.6%"),
                        backgroundColor: palette.surfaceMuted,
                      }}
                    />

                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "rgba(255,255,255,0.62)", fontFamily: FONT.black, fontSize: fs.body }}>
                        {item.title}
                      </Text>

                      <Text
                      style={{
                        color: "rgba(255,255,255,0.62)",
                        fontFamily: FONT.regular,
                        fontSize: fs.tiny,
                        marginTop: hp("0.25%"),
                      }}
                    >
                      {item.category} · {item.duration}
                    </Text>
                    </View>

                    <GembokIcon width={wp("9%")}
                      height={wp("4%")}
                      color={palette.gold}
                    />
                  </View>
                );
              })}
            </View>
          </LinearGradient>
        </View>
      </Animated.View>
    </Modal>
  );
}

export default function HomeScreen(): React.ReactNode {
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const { theme, colors } = useTheme();
  const { start, copilotEvents } = useCopilot();
  const { user, profile } = useProfile();
  const { unreadCount } = useNotifications({ role: "customer", onlyUnread: true });
  const {
    packages,
    loading: loadingPackages,
    reload: reloadPackages,
  } = useCustomerPackageSessionsRealtime();
  const {
    groups,
    loading: loadingCategories,
    reload: reloadCategories,
  } = useCategoriesRealtime();
  const {
    bestCoachOfWeek,
    loading: loadingTrainers,
    reload: reloadTrainers,
  } = useTrainerRealtime();

  const [search, setSearch] = useState<string>("");
  const [selectedMainCategory, setSelectedMainCategory] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [points, setPoints] = useState<number>(0);
  const [loadingPoints, setLoadingPoints] = useState<boolean>(true);
  const [customerCode, setCustomerCode] = useState<string | null>(null);
  const [loadingCustomerCode, setLoadingCustomerCode] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [tncType, setTncType] = useState<TncType>("training");
  const [showTNC, setShowTNC] = useState<boolean>(false);
  const [showComingSoon, setShowComingSoon] = useState<boolean>(false);

  const fs: FontScale = useMemo(
    () => ({
      hero: clamp(width * 0.082, 29, 39),
      display: clamp(width * 0.112, 42, 58),
      title: clamp(width * 0.052, 19, 24),
      section: clamp(width * 0.043, 16, 20),
      body: clamp(width * 0.036, 13, 16),
      small: clamp(width * 0.031, 11, 13),
      tiny: clamp(width * 0.026, 9, 11),
      caption: clamp(width * 0.033, 12, 14),
    }),
    [width],
  );

  const space: SpaceScale = useMemo(
    () => ({
      page: wp(compact ? "4.5%" : "5.2%"),
      xs: wp("1.4%"),
      sm: wp("2.6%"),
      md: wp("3.6%"),
      lg: wp("4.8%"),
      xl: wp("6%"),
    }),
    [compact],
  );

  const palette: Palette = useMemo(
    () => ({
      isLight: theme === "light",
      ink: "#0B0A06",
      deep: theme === "light" ? "#F7F4EC" : "#050504",
      coal: theme === "light" ? "#FFFDF8" : "#12110E",
      steel: "#A9A187",
      slate: theme === "light" ? "#E9E3D3" : "#1B1A15",
      line: theme === "light" ? "rgba(255,255,255,0.58)" : "rgba(255,255,255,0.10)",
      glass: theme === "light" ? "rgba(248,246,238,0.58)" : "rgba(53,52,47,0.46)",
      glassStrong: theme === "light" ? "rgba(255,253,247,0.74)" : "rgba(65,63,56,0.62)",
      gold: "#E8C75A",
      champagne: "#FFF4D2",
      amber: "#D9AE43",
      bronze: "#B9872F",
      copper: "#9E6E32",
      rust: "#744A27",
      brown: "#2B2416",
      white: "#FFFFFF",
      text: theme === "light" ? "#17140B" : "#F8F7F2",
      subtext: theme === "light" ? "#686252" : "#AAA69A",
      muted: theme === "light" ? "#817A67" : "#817D73",
      surface: colors.surface,
      surfaceAlt: colors.surfaceAlt,
      surfaceMuted: colors.surfaceMuted,
      border: colors.border,
      input: colors.input,
      placeholder: colors.placeholder,
      iconSurface: colors.iconSurface,
      shadow: colors.shadow,
    }),
    [colors, theme],
  );

  const accentCycle = useMemo(
    () => [palette.gold, palette.amber, palette.rust, palette.bronze, palette.copper],
    [palette.gold, palette.amber, palette.rust, palette.bronze, palette.copper],
  );

  useEffect(() => {
    if (!copilotEvents) return;

    const stopListener = (): void => console.log("Panduan selesai");
    copilotEvents.on("stop", stopListener);

    return () => {
      copilotEvents.off("stop", stopListener);
    };
  }, [copilotEvents]);

  useEffect(() => {
    (async () => {
      try {
        const seen = await AsyncStorage.getItem("mycoach_tutorial_seen_v1");
        if (!seen) setShowTutorial(true);
      } catch {}
    })();
  }, []);

  const rawName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || "";
  const firstName = rawName?.split(" ")[0] || "Friend";
  const avatarUri =
    profile?.avatar_url ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName)}`;

  const activePackages = useMemo(
    () =>
      (packages ?? []).filter(
        (pkg) =>
          (pkg.booking_type === "single" || pkg.booking_type === "couple") &&
          Number(pkg.remaining ?? 0) > 0,
      ),
    [packages],
  );

  const totalSessions = useMemo(
    () => activePackages.reduce((sum, pkg) => sum + Number(pkg.remaining ?? 0), 0),
    [activePackages],
  );

  const activeGroup = useMemo(
    () => groups.find((group) => group.id === selectedMainCategory) || groups[0],
    [groups, selectedMainCategory],
  );

  const featuredCategories = useMemo(() => {
    const activeCategories = activeGroup?.categories ?? [];
    if (activeCategories.length) return activeCategories;
    return groups.flatMap((group) => group.categories).slice(0, 8);
  }, [activeGroup?.categories, groups]);

  const loadCustomerMeta = useCallback(async (): Promise<void> => {
    if (!user?.id) return;

    try {
      setLoadingPoints(true);
      setLoadingCustomerCode(true);

      const { data, error } = await supabase
        .from("customer")
        .select("customer_id, points")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        await logErrorToServer({ error, tag: "HomeScreen:loadCustomerMeta" });
        return;
      }

      setPoints(Number(data?.points ?? 0));

      if (data?.customer_id) {
        setCustomerCode(String(data.customer_id));
        return;
      }

      const generateCode = (): string => String(Math.floor(1000 + Math.random() * 9000));
      let newCode: string | null = null;

      for (let i = 0; i < 10; i += 1) {
        const candidate = generateCode();

        const { data: exists, error: checkErr } = await supabase
          .from("customer")
          .select("id")
          .eq("customer_id", candidate)
          .limit(1);

        if (checkErr) {
          await logErrorToServer({
            error: checkErr,
            tag: "HomeScreen:checkCustomerCode",
          });
          break;
        }

        if (!exists || exists.length === 0) {
          newCode = candidate;
          break;
        }
      }

      if (!newCode) return;

      const { error: updateErr } = await supabase
        .from("customer")
        .update({ customer_id: newCode })
        .eq("id", user.id);

      if (updateErr) {
        await logErrorToServer({ error: updateErr, tag: "HomeScreen:updateCustomerCode" });
        return;
      }

      setCustomerCode(newCode);
    } catch (error) {
      await logErrorToServer({ error, tag: "HomeScreen:loadCustomerMetaException" });
    } finally {
      setLoadingPoints(false);
      setLoadingCustomerCode(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadCustomerMeta();
  }, [loadCustomerMeta]);

  const handleTutorialComplete = async (): Promise<void> => {
    setShowTutorial(false);

    try {
      await AsyncStorage.setItem("mycoach_tutorial_seen_v1", "true");
    } catch {}
  };

  const handleOpenTNC = (type: TncType): void => {
    setTncType(type);
    setShowTNC(true);
  };

  const onRefresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);

    try {
      await Promise.all([
        loadCustomerMeta(),
        reloadPackages(),
        reloadCategories(),
        reloadTrainers(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [loadCustomerMeta, reloadCategories, reloadPackages, reloadTrainers]);

  const handleSearchSubmit = (): void => {
    const q = search.trim();

    router.push({
      pathname: "/customer/trainer",
      params: q ? { search: q } : {},
    });
  };

  const handleSelectCategory = (catId: string, catName: string): void => {
    setSelectedCategory((prev) => (prev === catId ? null : catId));

    if (catName.toLowerCase().includes("gym")) {
      router.push("/customer/gym" as any);
      return;
    }

    router.push({
      pathname: "/customer/location-picker",
      params: {
        categoryId: catId,
        category: catName,
      },
    });
  };

  const openPackageSessions = (): void => {
    router.push({ pathname: "/customer/package-sessions", params: {} } as any);
  };

  const quickActions: QuickAction[] = useMemo(
    () => [
      {
        id: "gym",
        title: "Jadwal",
        caption: "Latihan & kesehatan",
        icon: CalendarIcon,
        accent: palette.gold,
        onPress: () => router.push("/customer/gym" as any),
      },
      {
        id: "trainer",
        title: "Cari Trainer",
        caption: "Sesuai lokasi",
        icon: TrainerIcon,
        accent: "#F0D77A",
        onPress: () => router.push("/customer/trainer" as any),
      },
      {
        id: "activity",
        title: "Aktivitas",
        caption: "Riwayat sesi",
        icon: RiwayatIcon,
        accent: "#DDBD58",
        onPress: () => router.push("/customer/activity" as any),
      },
      {
        id: "location",
        title: "Lokasi",
        caption: "Titik latihan",
        icon: MapsIcon,
        accent: "#CFA343",
        onPress: () => router.push("/customer/location-picker" as any),
      },
    ],
    [palette.gold],
  );
  const libraryCardWidth = compact ? width * 0.68 : width * 0.52;

  return (
    <LinearGradient
      colors={palette.isLight ? ["#F7F4EC", "#EFE7D2", "#FFFDF8"] : ["#050504", "#0B0A07", "#050504"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <AmbientBackground palette={palette} />
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: space.page,
            paddingBottom: hp("14%"),
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.gold}
              colors={[palette.gold]}
            />
          }
        >
          <Animated.View
            entering={FadeInDown.delay(40).duration(520)}
            style={{
              paddingTop: hp("2.8%"),
              paddingBottom: hp("2.4%"),
              flexDirection: "row",
              alignItems: "center",
              gap: wp("3%"),
            }}
          >
            <CopilotStep
              text="Profil dibuat ringkas agar tidak memakan ruang. Tekan area ini untuk melihat preview profil, ID customer, dan identitas akun."
              order={1}
              name="home-compact-profile"
            >
              <WalkthroughableTouchable
                onPress={() => router.push("/customer/profile-preview")}
                activeOpacity={0.9}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: wp("2.7%"),
                }}
              >
                <LinearGradient
                    colors={[
                      "#F3D978",
                      "#E8C75A",
                      "#D5B356",
                    ]}                  
                    style={{
                    width: wp("13.5%"),
                    height: wp("13.5%"),
                    maxWidth: 58,
                    maxHeight: 58,
                    borderRadius: 999,
                    padding: 2,
                  }}
                >
                  <Image
                    source={{ uri: avatarUri }}
                    style={{
                      width: "100%",
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: palette.surfaceAlt,
                    }}
                  />
                </LinearGradient>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: "rgba(255,255,255,0.65)",
                      fontSize: fs.body,
                      fontFamily: FONT.regular,
                    }}
                    numberOfLines={1}
                  >
                    Selamat datang,
                  </Text>

                  <Text
                    style={{
                      color: palette.text,
                      fontSize: clamp(width * 0.060, 20, 37),
                      fontFamily: FONT.bold,
                    }}
                    numberOfLines={1}
                  >
                    {firstName}!
                  </Text>
                </View>
              </WalkthroughableTouchable>
            </CopilotStep>

          

<CopilotStep
  text="Gunakan tombol panduan kapan saja. Copilot akan menyorot area penting dari pencarian, paket, kategori, hingga navigasi bawah."
  order={2}
  name="home-smart-guide"
>
  <WalkthroughableTouchable
    onPress={() => start()}
    activeOpacity={0.78}
    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
    style={{
      width: wp("10.2%"),
      height: wp("10.2%"),
      maxWidth: 44,
      maxHeight: 44,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.10)",
      backgroundColor: "rgba(28,27,25,0.38)",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    }}
  >
    <BlurView
      intensity={48}
      tint="dark"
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
      colors={[
        "rgba(255,255,255,0.11)",
        "rgba(218,205,164,0.018)",
        "rgba(0,0,0,0.12)",
      ]}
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

    <CopilotIcon
      width={wp("5.5%")}
      height={wp("5.5%")}
      color={palette.gold}
    />
  </WalkthroughableTouchable>
</CopilotStep>

<TouchableOpacity
  onPress={() => router.push("/customer/point")}
  activeOpacity={0.78}
  style={{
    height: wp("8.8%"),
    minWidth: wp("15.5%"),
    maxHeight: 38,
    borderRadius: 999,
    paddingHorizontal: wp("1.8%"),
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    backgroundColor: "rgba(28,27,25,0.38)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: wp("2%"),
    overflow: "hidden",
  }}
>
  <BlurView
    intensity={48}
    tint="dark"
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
    colors={[
      "rgba(255,255,255,0.11)",
      "rgba(218,205,164,0.018)",
      "rgba(0,0,0,0.12)",
    ]}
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

  <LinearGradient
    colors={[palette.champagne, palette.gold, palette.amber]}
    locations={[0, 0.52, 1]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={{
      width: wp("4%"),
      height: wp("4%"),
      maxWidth: 18,
      maxHeight: 18,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <Text
      style={{
        color: "#120C05",
        fontSize: fs.small,
        fontFamily: FONT.black,
        letterSpacing: -0.2,
      }}
    >
      C
    </Text>
  </LinearGradient>

  {loadingPoints ? (
    <SkeletonLoader
      width={wp("6%")}
      height={hp("1.5%")}
      borderRadius={999}
    />
  ) : (
    <Text
      style={{
        color: "rgba(255,255,255,0.86)",
        fontSize: fs.body,
        fontFamily: FONT.black,
        letterSpacing: -0.2,
      }}
      numberOfLines={1}
    >
      {points}
    </Text>
  )}
</TouchableOpacity>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(90).duration(560)}>
            <LinearGradient
              colors={
                palette.isLight
                  ? ["#17140B", "#332B12", "#0A0906"]
                  : ["#050504", "#211B0D", "#080704"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: wp("7%"),
                overflow: "hidden",
                minHeight: hp(compact ? "25%" : "23.5%"),
                borderWidth: 1,
                borderColor: palette.line,
              }}
            >
              <Image
                source={{ uri: HERO_IMAGE }}
                style={{
                  position: "absolute",
                  right: -wp("7%"),
                  top: 0,
                  bottom: 0,
                  width: "66%",
                  height: "100%",
                  opacity: 0.42,
                }}
                resizeMode="cover"
              />


              <LinearGradient
                colors={["rgba(0,0,0,0.02)", "rgba(0,0,0,0.62)", "rgba(0,0,0,0.96)"]}
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 0 }}
                style={{
                  padding: space.lg,
                  minHeight: hp(compact ? "23.5%" : "22%"),
                  justifyContent: "flex-start",   
                }}
              >
                <View>
                  <Text
                    style={{
                      color: "#FFFFFF",
                      fontSize: fs.hero,
                      lineHeight: fs.hero + hp("0.8%"),
                      letterSpacing: -0.7,
                      fontFamily: FONT.black,
                      marginTop: hp("0.5%"),
                      maxWidth: "88%",
                    }}
                  >
                    Build the body. Own the day.
                  </Text>

                  <Text
                    style={{
                      color: "rgba(255,255,255,0.74)",
                      fontSize: fs.body,
                      lineHeight: fs.body + hp("0.5%"),
                      marginTop: hp("0.95%"),
                      maxWidth: "84%",
                      fontFamily: FONT.medium,
                    }}
                  >
                    Jadwal, paket, trainer, dan target latihan kamu dalam satu aplikasi.
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: wp("2.4%"),
                    marginTop: hp("1.9%"),
                  }}
                >
                  <TouchableOpacity
                    onPress={() => router.push("/customer/gym" as any)}
                    activeOpacity={0.88}
                    style={{
  flex: 1,
  borderRadius: 999,
  overflow: "hidden",
  shadowColor: "#D5B356",
  shadowOpacity: 0.24,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 7 },
  elevation: 5,
}}
                  >
<View
  style={{
    backgroundColor: "#D5B356",
    paddingHorizontal: wp("3.8%"),
    paddingVertical: hp("1.18%"),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: wp("1.5%"),
  }}
>
  <PlayIcon
    size={wp("4%")}
    color="#1B180D"
  />

  <Text
    style={{
      color: "#15130C",
      fontFamily: FONT.bold,
      fontSize: fs.body,
    }}
    numberOfLines={1}
  >
    Mulai Latihan
  </Text>
</View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={openPackageSessions}
                    activeOpacity={0.88}
                    style={{
                      backgroundColor: "rgba(255,255,255,0.12)",
                      borderWidth: 1,
                      borderColor: palette.line,
                      borderRadius: wp("4.2%"),
                      paddingHorizontal: wp("3.8%"),
                      paddingVertical: hp("1.18%"),
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: wp("1.5%"),
                    }}
                  >
                    <PaketIcon
                      width={wp("4.2%")}
                      height={wp("4.2%")}
                      color={palette.gold}
                    />

                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontFamily: FONT.bold,
                        fontSize: fs.body,
                      }}
                      numberOfLines={1}
                    >
                      Paket Saya
                    </Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </LinearGradient>
          </Animated.View>



          <SessionStatusCard
            totalSessions={totalSessions}
            loading={loadingPackages}
            palette={palette}
            fs={fs}
            screenWidth={width}
            onPress={openPackageSessions}
          />

          {compact ? (
            <View style={{ marginTop: hp("1.1%") }}>
              <MiniMetric
                label="ID Saya"
                value={customerCode || "-"}
                accent={palette.bronze}
                palette={palette}
                fs={fs}
                loading={loadingCustomerCode}
                onPress={() => router.push("/customer/profile-preview")}
              />
            </View>
          ) : null}

          <CopilotStep
            text="Aksi cepat disusun untuk alur paling sering: buka Gym Hub, cari trainer, cek aktivitas, dan atur lokasi latihan."
            order={5}
            name="home-action-grid"
          >
            <WalkthroughableView style={{ marginTop: hp("3.5%") }}>
              <SectionHeader
                title="Akses Cepat"
                subtitle="Mulai booking, cari trainer, atau cek aktivitas."
                palette={palette}
                fs={fs}
              />
              <SearchCommand
                value={search}
                onChangeText={setSearch}
                onSubmit={handleSearchSubmit}
                palette={palette}
                fs={fs}
              />

              <View
                style={{
                  marginTop: hp("1.2%"),
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  rowGap: hp("1.2%"),
                }}
              >
                {quickActions.map((action) => (
                  <QuickActionTile
                    key={action.id}
                    action={action}
                    palette={palette}
                    fs={fs}
                    compact={compact}
                  />
                ))}
              </View>
            </WalkthroughableView>
          </CopilotStep>

          <View style={{ marginTop: hp("3.5%") }}>
            <SectionHeader
              title="Kategori Latihan"
              subtitle="Pilih kategori latihan yang paling cocok."
              palette={palette}
              fs={fs}
            />

<ScrollView
  horizontal
  showsHorizontalScrollIndicator={false}
  contentContainerStyle={{
    paddingRight: wp("4%"),
    gap: wp("2%"),
  }}
  style={{
    marginTop: -hp("0.5%"),
    marginBottom: hp("1.4%"),
  }}
>
  {groups.map((group) => {
    const selected = selectedMainCategory === group.id;

    return (
      <TouchableOpacity
        key={group.id}
        onPress={() => setSelectedMainCategory(group.id)}
        activeOpacity={0.82}
        style={{
          minHeight: hp("4.15%"),
          paddingHorizontal: wp("4.2%"),
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: selected
            ? "rgba(232,199,90,0.045)"
            : "rgba(255,255,255,0.135)",
          borderWidth: selected ? 1.2 : 0,
          borderColor: selected ? "rgba(255,255,255,0.52)" : "transparent",
        }}
      >
        <Text
          style={{
            color: selected ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.68)",
            fontSize: fs.small,
            fontFamily: FONT.semiBold,
            letterSpacing: -0.15,
          }}
          numberOfLines={1}
        >
          {group.name}
        </Text>
      </TouchableOpacity>
    );
  })}
</ScrollView>

            {loadingCategories ? (
              <View style={{ paddingVertical: hp("2%"), alignItems: "center" }}>
                <ActivityIndicator color={palette.gold} />
              </View>
            ) : featuredCategories.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  paddingRight: wp("4%"),
                  gap: wp("2.6%"),
                }}
              >
                {featuredCategories.map((cat, index) => (
                  <CategoryCard
                    key={cat.id}
                    item={cat}
                    selected={selectedCategory === cat.id}
                    palette={palette}
                    fs={fs}
                    accent={accentCycle[index % accentCycle.length]}
                    onPress={() => handleSelectCategory(cat.id, cat.name)}
                  />
                ))}
              </ScrollView>
            ) : (
              <FrostPanel palette={palette} style={{ padding: space.lg, alignItems: "center" }}>
                <Text style={{ color: palette.subtext, fontSize: fs.small }}>
                  Belum ada kategori pada grup ini.
                </Text>
              </FrostPanel>
            )}
          </View>

<View style={{ marginTop: hp("3%") }}>
  <SectionHeader
    title="Trainer Rekomendasi"
    subtitle="Pilihan terbaik minggu ini."
    actionLabel="Lihat semua"
    onAction={() => router.push("/customer/trainer" as any)}
    palette={palette}
    fs={fs}
  />

  {loadingTrainers ? (
    <SkeletonLoader
      width={wp("42%")}
      height={hp("24%")}
      borderRadius={wp("5.2%")}
    />
  ) : bestCoachOfWeek ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingRight: wp("4%"),
      }}
      decelerationRate="fast"
      snapToInterval={wp("61.2%")}
    >
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() =>
          router.push({
            pathname: "/customer/trainer/detail",
            params: { id: bestCoachOfWeek.id },
          })
        }
        style={{
          width: wp("58%"),
          marginRight: wp("3.2%"),
          borderRadius: wp("5.2%"),
          borderWidth: 1,
          borderColor: palette.isLight
            ? "rgba(21,18,6,0.10)"
            : "rgba(255,255,255,0.08)",
          backgroundColor: palette.isLight
            ? "rgba(244,241,232,0.30)"
            : "rgba(20,19,17,0.46)",
          shadowColor: "#000000",
          shadowOpacity: palette.isLight ? 0.06 : 0.18,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          elevation: 4,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: "100%",
            aspectRatio: 1,
            overflow: "hidden",
            backgroundColor: palette.isLight
              ? "rgba(21,18,6,0.06)"
              : "rgba(255,255,255,0.05)",
          }}
        >
          {bestCoachOfWeek.avatar_url ? (
            <Image
              source={{ uri: bestCoachOfWeek.avatar_url }}
              resizeMode="cover"
              style={{
                width: "100%",
                height: "100%",
              }}
            />
          ) : (
            <LinearGradient
              colors={
                [
                  "rgba(255,255,255,0.08)",
                  "rgba(232,199,90,0.045)",
                  "rgba(0,0,0,0.18)",
                ] as const
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: "100%",
                height: "100%",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: wp("18%"),
                  height: wp("18%"),
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: "#ffff",
                }}
              >
                <Text
                  style={{
                    color: "#ffff",
                    fontSize: fs.title,
                    fontFamily: FONT.bold,
                  }}
                >
                  {getInitials(bestCoachOfWeek.name)}
                </Text>
              </View>
            </LinearGradient>
          )}

          <LinearGradient
            pointerEvents="none"
            colors={
              [
                "rgba(0,0,0,0)",
                "rgba(0,0,0,0.06)",
                "rgba(0,0,0,0.46)",
              ] as const
            }
            locations={[0, 0.58, 1]}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
            }}
          />

          <LinearGradient
            colors={
              [
                "#E7CA66",
                "#D5B356",
                "#B88B37",
              ] as const
            }
            locations={[0, 0.5, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{
              position: "absolute",
              left: wp("3%"),
              top: wp("3%"),
              flexDirection: "row",
              alignItems: "center",
              gap: wp("0.8%"),
              borderRadius: 999,
              paddingHorizontal: wp("2%"),
              paddingVertical: hp("0.42%"),
              shadowColor: "#D5B356",
              shadowOpacity: 0.22,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
              elevation: 3,
            }}
          >
            <StarIcon
              size={wp("3.2%")}
              color="#1B180D"
            />

            <Text
              style={{
                color: "#1B180D",
                fontSize: fs.small,
                fontFamily: FONT.black,
                letterSpacing: -0.1,
              }}
            >
              {bestCoachOfWeek.rating.toFixed(1)}
            </Text>
          </LinearGradient>
        </View>

        <View
          style={{
            minHeight: hp("9.2%"),
            paddingHorizontal: wp("4%"),
            paddingTop: hp("1.1%"),
            paddingBottom: hp("1.5%"),
            backgroundColor: palette.isLight
              ? "rgba(238,234,222,0.96)"
              : "rgba(17,17,16,0.96)",
          }}
        >
          <Text
            style={{
              color: palette.text,
              fontSize: fs.title + 1,
              fontFamily: FONT.black,
              marginTop: hp("0.20%"),
            }}
            numberOfLines={1}
          >
            {bestCoachOfWeek.name}
          </Text>

          <Text
            style={{
              color: palette.subtext,
              fontSize: fs.small,
              fontFamily: FONT.regular,
              marginTop: hp("0.5%"),
            }}
            numberOfLines={1}
          >
            {bestCoachOfWeek.total_approved_services} layanan tersedia
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: hp("0.6%"),
            }}
          >
            <Text
              style={{
                color: "#ffff",
                fontSize: fs.body,
                fontFamily: FONT.black,
              }}
              numberOfLines={1}
            >
              Mulai {formatRupiahCompact(bestCoachOfWeek.min_price)}
            </Text>

            <Text
              style={{
                color: "#ffff",
                fontSize: fs.small,
                fontFamily: FONT.regular,
                marginLeft: wp("1%"),
                letterSpacing: 0.4,
              }}
              numberOfLines={1}
            >
              /sesi
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </ScrollView>
  ) : null}
</View>

          {activePackages.length > 0 ? (
            <View style={{ marginTop: hp("3.5%") }}>
              <SectionHeader
                title="Paket Saya"
                subtitle="Sisa paket yang bisa digunakan."
                actionLabel="Kelola"
                onAction={openPackageSessions}
                palette={palette}
                fs={fs}
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {activePackages.slice(0, 5).map((pkg, index) => {
                  const accent = accentCycle[index % accentCycle.length];

                  return (
                    <TouchableOpacity
                      key={pkg.id}
                      onPress={openPackageSessions}
                      activeOpacity={0.9}
                      style={{
                        width: compact ? width * 0.72 : width * 0.52,
                        marginRight: wp("3%"),
                        borderRadius: wp("5.4%"),
                        borderWidth: 1,
                        borderColor: palette.line,
                        backgroundColor: palette.glass,
                        padding: space.md,
                        overflow: "hidden",
                      }}
                    >

                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: wp("2.4%"),
                        }}
                      >
                        {pkg.coach.avatar_url ? (
                          <Image
                            source={{ uri: pkg.coach.avatar_url }}
                            style={{
                              width: wp("11.5%"),
                              height: wp("11.5%"),
                              maxWidth: 50,
                              maxHeight: 50,
                              borderRadius: wp("4%"),
                              backgroundColor: palette.surfaceAlt,
                              borderWidth: 1,
                              borderColor: palette.line,
                            }}
                          />
                        ) : (
                          <View
                            style={{
                              width: wp("11.5%"),
                              height: wp("11.5%"),
                              maxWidth: 50,
                              maxHeight: 50,
                              borderRadius: wp("4%"),
                              backgroundColor: `${accent}18`,
                              alignItems: "center",
                              justifyContent: "center",
                              borderWidth: 1,
                              borderColor: palette.line,
                            }}
                          >
                            <Text style={{ color: accent, fontSize: fs.small, fontFamily: FONT.black }}>
                              {getInitials(pkg.coach.name)}
                            </Text>
                          </View>
                        )}

                        <View style={{ flex: 1 }}>
                          <Text
                            style={{ color: palette.text, fontSize: fs.body, fontFamily: FONT.black }}
                            numberOfLines={1}
                          >
                            {pkg.training_name}
                          </Text>

                          <Text
                            style={{
                              color: palette.subtext,
                              fontSize: fs.tiny,
                              marginTop: hp("0.25%"),
                              fontFamily: FONT.medium,
                            }}
                            numberOfLines={1}
                          >
                            {pkg.coach.name} · {pkg.booking_type}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={{
                          height: hp("0.8%"),
                          borderRadius: hp("0.5%"),
                          backgroundColor: palette.isLight
                            ? "rgba(74,44,24,0.1)"
                            : "rgba(255,255,255,0.1)",
                          marginTop: hp("1.45%"),
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            height: "100%",
                            width: `${clamp((pkg.remaining / Math.max(pkg.sessions, 1)) * 100, 8, 100)}%`,
                            backgroundColor: accent,
                          }}
                        />
                      </View>

                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: wp("2%"),
                          marginTop: hp("0.85%"),
                        }}
                      >
                        <Text
                          style={{
                            color: accent,
                            fontSize: fs.small,
                            fontFamily: FONT.black,
                          }}
                        >
                          {pkg.remaining}/{pkg.sessions} sesi tersisa
                        </Text>

                        <FireIcon size={wp("4%")} color={accent} />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={{ marginTop: hp("3.5%") }}>
            <SectionHeader
              title="Video Latihan"
              subtitle="Video sederhana untuk latihan mandiri."
              actionLabel="Preview"
              onAction={() => setShowComingSoon(true)}
              palette={palette}
              fs={fs}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {TRAINING_LIBRARY.map((item, index) => (
                <LockedLibraryCard
                  key={item.id}
                  item={item}
                  width={libraryCardWidth}
                  palette={palette}
                  fs={fs}
                  accent={accentCycle[index % accentCycle.length]}
                  onPress={() => setShowComingSoon(true)}
                />
              ))}
            </ScrollView>
          </View>

          <SupportSection onOpenTNC={handleOpenTNC} />

          <TNCModal
  visible={showTNC}
  type={tncType}
  onClose={() => setShowTNC(false)}
/>
        </ScrollView>

        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: -hp("0.2%"),
          }}
        >
        </View>

        {showTutorial ? <TutorialOverlay onComplete={handleTutorialComplete} /> : null}

        <TNCModal visible={showTNC} type={tncType} onClose={() => setShowTNC(false)} />

        <ComingSoonModal
          visible={showComingSoon}
          palette={palette}
          fs={fs}
          onClose={() => setShowComingSoon(false)}
        />
      </SafeAreaView>
    </LinearGradient>
  );
}
 