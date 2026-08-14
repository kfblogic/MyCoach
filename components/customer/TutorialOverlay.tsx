import React, { useRef, useState } from "react";
import {
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import {
  FlashIcon as BoltIcon,
  CalendarIcon as CalendarDaysIcon,
  ChatIcon as ChatBubbleLeftRightIcon,
  GiftIcon,
  SearchIcon as MagnifyingGlassIcon,
  VerifiedIcon as ShieldCheckIcon,
} from "@lib/icons";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { useTheme } from "@hooks/useTheme";

interface TutorialStep {
  icon: React.ComponentType<{ size?: number; color?: string }>;
  title: string;
  description: string;
  accent: string;
}

interface Props {
  onComplete: () => void;
}

const steps: TutorialStep[] = [
  {
    icon: BoltIcon,
    title: "Mulai Dari Gym Hub",
    description:
      "Pantau upcoming, ongoing, latihan yang sedang berlangsung, profil kesehatan, dan riwayat trainer dari satu layar.",
    accent: "#E7CA66",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Cari Trainer Lebih Cepat",
    description:
      "Gunakan command search dan kategori untuk menemukan trainer sesuai lokasi latihan, rating, dan jenis program.",
    accent: "#C79B44",
  },
  {
    icon: CalendarDaysIcon,
    title: "Kelola Paket Sesi",
    description:
      "Lihat sisa sesi aktif, pilih jadwal, dan lanjutkan booking tanpa mengulang proses dari awal.",
    accent: "#E7CA66",
  },
  {
    icon: ChatBubbleLeftRightIcon,
    title: "Tetap Terhubung",
    description:
      "Chat dengan trainer, cek notifikasi, dan ikuti pembaruan komunitas MyCoach langsung dari home.",
    accent: "#C79B44",
  },
  {
    icon: GiftIcon,
    title: "Gunakan Rewards",
    description:
      "Kumpulkan points dari aktivitas latihan dan buka halaman rewards untuk melihat benefit yang tersedia.",
    accent: "#E7CA66",
  },
  {
    icon: ShieldCheckIcon,
    title: "Aman dan Transparan",
    description:
      "Support center dan TNC menjelaskan aturan training, pembayaran, refund, serta keamanan layanan.",
    accent: "#C79B44",
  },
];

export default function TutorialOverlay({ onComplete }: Props): React.ReactNode {
  const { width, height } = useWindowDimensions();
  const { theme, colors } = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const isLast = activeIndex === steps.length - 1;

  const handleNext = (): void => {
    if (isLast) {
      onComplete();
      return;
    }
    const next = activeIndex + 1;
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
    setActiveIndex(next);
  };

  const handleScrollEnd = (event: any): void => {
    const idx = Math.round(event.nativeEvent.contentOffset.x / width);
    setActiveIndex(idx);
  };

  return (
    <Animated.View
      entering={FadeIn.duration(280)}
      exiting={FadeOut.duration(220)}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        backgroundColor: colors.bg,
      }}
    >
      <TouchableOpacity
        onPress={onComplete}
        activeOpacity={0.85}
        style={{
          position: "absolute",
          top: Platform.OS === "ios" ? hp("6.5%") : hp("4.6%"),
          right: wp("5%"),
          zIndex: 10,
          borderRadius: wp("7%"),
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.iconSurface,
          paddingHorizontal: wp("4%"),
          paddingVertical: hp("0.85%"),
        }}
      >
        <Text
          style={{
            color: colors.subtext,
            fontSize: wp("3.1%"),
            fontWeight: "900",
          }}
        >
          Lewati
        </Text>
      </TouchableOpacity>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        scrollEventThrottle={16}
      >
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <LinearGradient
              key={step.title}
              colors={
                theme === "light"
                  ? ["#FFFFFF", "#F7F7F7", "#EFEFEF"]
                  : ["#000000", "#141414", "#0D0D0D"]
              }
              style={{
                width,
                height,
                justifyContent: "center",
                alignItems: "center",
                paddingHorizontal: wp("8%"),
              }}
            >
              <View
                style={{
                  width: wp("23%"),
                  height: wp("23%"),
                  maxWidth: 102,
                  maxHeight: 102,
                  borderRadius: wp("7%"),
                  backgroundColor: `${step.accent}16`,
                  borderWidth: 1,
                  borderColor: `${step.accent}35`,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: hp("3.2%"),
                }}
              >
                <Icon size={wp("10%")} color={step.accent} />
              </View>

              <View
                style={{
                  borderRadius: wp("7%"),
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  paddingHorizontal: wp("3.2%"),
                  paddingVertical: hp("0.65%"),
                  marginBottom: hp("1.6%"),
                }}
              >
                <Text
                  style={{
                    color: colors.subtext,
                    fontSize: wp("2.8%"),
                    fontWeight: "900",
                    letterSpacing: 0,
                  }}
                >
                  PANDUAN {index + 1} / {steps.length}
                </Text>
              </View>

              <Text
                style={{
                  color: colors.text,
                  fontSize: wp("6.6%"),
                  lineHeight: hp("4.2%"),
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                {step.title}
              </Text>

              <Text
                style={{
                  color: colors.subtext,
                  fontSize: wp("3.7%"),
                  lineHeight: hp("2.9%"),
                  textAlign: "center",
                  marginTop: hp("1.2%"),
                  maxWidth: wp("82%"),
                }}
              >
                {step.description}
              </Text>
            </LinearGradient>
          );
        })}
      </ScrollView>

      <View
        style={{
          position: "absolute",
          left: wp("8%"),
          right: wp("8%"),
          bottom: Platform.OS === "ios" ? hp("6.5%") : hp("4.8%"),
          alignItems: "center",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            gap: wp("1.4%"),
            marginBottom: hp("2.3%"),
          }}
        >
          {steps.map((step, index) => (
            <View
              key={step.title}
              style={{
                width: activeIndex === index ? wp("6.4%") : wp("2%"),
                height: hp("0.85%"),
                borderRadius: hp("0.5%"),
                backgroundColor:
                  activeIndex === index ? step.accent : colors.border,
              }}
            />
          ))}
        </View>

        <TouchableOpacity
          onPress={handleNext}
          activeOpacity={0.9}
          style={{ width: "100%", borderRadius: wp("4.5%"), overflow: "hidden" }}
        >
          <LinearGradient
            colors={["#E7CA66", "#C79B44"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingVertical: hp("1.65%"),
              alignItems: "center",
            }}
          >
            <Text
              style={{
                color: "#000000",
                fontSize: wp("3.8%"),
                fontWeight: "900",
              }}
            >
              {isLast ? "Masuk ke Home" : "Lanjut"}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}
