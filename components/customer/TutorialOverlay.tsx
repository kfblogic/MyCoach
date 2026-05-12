import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  FadeIn,
  FadeOut,
  FadeInDown,
  SlideInRight,
} from "react-native-reanimated";
import {
  MagnifyingGlassIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  StarIcon,
  GiftIcon,
  ShieldCheckIcon,
} from "react-native-heroicons/solid";

const { width: SW, height: SH } = Dimensions.get("window");

interface TutorialStep {
  icon: React.ComponentType<any>;
  iconColor: string;
  iconBg: string;
  title: string;
  description: string;
  gradient: [string, string];
}

const steps: TutorialStep[] = [
  {
    icon: MagnifyingGlassIcon,
    iconColor: "#E7CA66",
    iconBg: "rgba(231,202,102,0.15)",
    title: "Cari Coach Terbaik",
    description:
      "Temukan coach profesional berdasarkan kategori, lokasi, dan rating. Filter pencarian memudahkan kamu menemukan pelatih yang sesuai kebutuhan.",
    gradient: ["#1a1500", "#0D0D0D"],
  },
  {
    icon: CalendarDaysIcon,
    iconColor: "#60A5FA",
    iconBg: "rgba(96,165,250,0.15)",
    title: "Booking Sesi Pelatihan",
    description:
      "Pilih jadwal, lokasi, dan jenis pelatihan (single/couple). Booking langsung dari aplikasi dengan konfirmasi instan.",
    gradient: ["#0a1528", "#0D0D0D"],
  },
  {
    icon: ChatBubbleLeftRightIcon,
    iconColor: "#34D399",
    iconBg: "rgba(52,211,153,0.15)",
    title: "Chat dengan Coach",
    description:
      "Komunikasikan kebutuhan latihanmu langsung dengan coach melalui fitur chat real-time. Diskusikan program dan target fitnesmu.",
    gradient: ["#071a14", "#0D0D0D"],
  },
  {
    icon: StarIcon,
    iconColor: "#F472B6",
    iconBg: "rgba(244,114,182,0.15)",
    title: "Pantau Progress & Rating",
    description:
      "Lihat histori pelatihan, progress sesi, dan berikan rating setelah sesi selesai. Semua tercatat di dashboard aktivitasmu.",
    gradient: ["#1a0a14", "#0D0D0D"],
  },
  {
    icon: GiftIcon,
    iconColor: "#FBBF24",
    iconBg: "rgba(251,191,36,0.15)",
    title: "Kumpulkan Points & Rewards",
    description:
      "Setiap sesi pelatihan menghasilkan poin. Tukarkan poinmu dengan reward eksklusif dan diskon spesial.",
    gradient: ["#1a1500", "#0D0D0D"],
  },
  {
    icon: ShieldCheckIcon,
    iconColor: "#818CF8",
    iconBg: "rgba(129,140,248,0.15)",
    title: "Aman & Terjamin",
    description:
      "Pembayaran aman, kebijakan pengembalian dana yang jelas, dan Terms & Conditions yang transparan untuk melindungi hak kamu.",
    gradient: ["#0e0e1a", "#0D0D0D"],
  },
];

interface Props {
  onComplete: () => void;
}

export default function TutorialOverlay({ onComplete }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isLast = activeIndex === steps.length - 1;

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      const next = activeIndex + 1;
      scrollRef.current?.scrollTo({ x: next * SW, animated: true });
      setActiveIndex(next);
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  const handleScrollEnd = (e: any) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SW);
    setActiveIndex(idx);
  };

  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      exiting={FadeOut.duration(300)}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        backgroundColor: "#000",
      }}
    >
      {/* Skip */}
      <TouchableOpacity
        onPress={handleSkip}
        style={{
          position: "absolute",
          top: Platform.OS === "ios" ? 60 : 40,
          right: 24,
          zIndex: 10,
          backgroundColor: "rgba(255,255,255,0.06)",
          paddingHorizontal: 16,
          paddingVertical: 8,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.1)",
        }}
      >
        <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, fontWeight: "600" }}>
          Skip
        </Text>
      </TouchableOpacity>

      {/* Slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        scrollEventThrottle={16}
      >
        {steps.map((step, idx) => {
          const IconComp = step.icon;
          return (
            <LinearGradient
              key={idx}
              colors={step.gradient}
              style={{
                width: SW,
                height: SH,
                justifyContent: "center",
                alignItems: "center",
                paddingHorizontal: 36,
              }}
            >
              {/* Icon */}
              <View
                style={{
                  width: 90,
                  height: 90,
                  borderRadius: 28,
                  backgroundColor: step.iconBg,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 32,
                  borderWidth: 1,
                  borderColor: `${step.iconColor}20`,
                  shadowColor: step.iconColor,
                  shadowOpacity: 0.3,
                  shadowRadius: 12,
                  elevation: 6,
                }}
              >
                <IconComp size={40} color={step.iconColor} />
              </View>

              {/* Step indicator */}
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.06)",
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  borderRadius: 12,
                  marginBottom: 16,
                }}
              >
                <Text
                  style={{
                    color: "rgba(255,255,255,0.4)",
                    fontSize: 11,
                    fontWeight: "700",
                    letterSpacing: 1,
                  }}
                >
                  LANGKAH {idx + 1} / {steps.length}
                </Text>
              </View>

              {/* Title */}
              <Text
                style={{
                  color: "#fff",
                  fontSize: 26,
                  fontWeight: "800",
                  textAlign: "center",
                  letterSpacing: 0.3,
                  marginBottom: 14,
                }}
              >
                {step.title}
              </Text>

              {/* Description */}
              <Text
                style={{
                  color: "rgba(255,255,255,0.55)",
                  fontSize: 15,
                  lineHeight: 24,
                  textAlign: "center",
                  maxWidth: 320,
                }}
              >
                {step.description}
              </Text>
            </LinearGradient>
          );
        })}
      </ScrollView>

      {/* Bottom: Dots + Button */}
      <View
        style={{
          position: "absolute",
          bottom: Platform.OS === "ios" ? 60 : 40,
          left: 0,
          right: 0,
          alignItems: "center",
          paddingHorizontal: 36,
        }}
      >
        {/* Dots */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            marginBottom: 24,
            gap: 6,
          }}
        >
          {steps.map((_, i) => (
            <View
              key={i}
              style={{
                width: activeIndex === i ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor:
                  activeIndex === i ? "#E7CA66" : "rgba(255,255,255,0.15)",
                ...(activeIndex === i && {
                  shadowColor: "#E7CA66",
                  shadowOpacity: 0.5,
                  shadowRadius: 6,
                }),
              }}
            />
          ))}
        </View>

        {/* CTA Button */}
        <TouchableOpacity
          onPress={handleNext}
          activeOpacity={0.9}
          style={{ width: "100%", borderRadius: 18, overflow: "hidden" }}
        >
          <LinearGradient
            colors={["#E7CA66", "#B8860B"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingVertical: 16,
              borderRadius: 18,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#000", fontSize: 16, fontWeight: "800" }}>
              {isLast ? "Mulai Sekarang" : "Lanjut"}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}
