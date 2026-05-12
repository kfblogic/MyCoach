import React, { useRef, useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const BANNER_WIDTH = SCREEN_WIDTH - 40; // px-5 = 20 each side
const BANNER_HEIGHT = Platform.OS === "ios" ? 170 : 160;
const AUTO_SCROLL_INTERVAL = 4000;

interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  gradientColors: [string, string];
  badge?: string;
}

const banners: BannerItem[] = [
  {
    id: "1",
    title: "Find Your Perfect Coach",
    subtitle: "Browse 100+ certified trainers near you",
    image:
      "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=800&q=80",
    gradientColors: ["rgba(0,0,0,0.1)", "rgba(0,0,0,0.85)"],
    badge: "🔥 Popular",
  },
  {
    id: "2",
    title: "Exclusive Packages",
    subtitle: "Save up to 30% with bundle sessions",
    image:
      "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80",
    gradientColors: ["rgba(0,0,0,0.05)", "rgba(0,0,0,0.88)"],
    badge: "💰 Promo",
  },
  {
    id: "3",
    title: "Train Anywhere",
    subtitle: "Home, gym, or outdoor — your choice",
    image:
      "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80",
    gradientColors: ["rgba(0,0,0,0.05)", "rgba(0,0,0,0.85)"],
    badge: "🏋️ Flexible",
  },
  {
    id: "4",
    title: "Earn Points & Rewards",
    subtitle: "Every session counts — redeem exclusive perks",
    image:
      "https://images.unsplash.com/photo-1549060279-7e168fcee0c2?auto=format&fit=crop&w=800&q=80",
    gradientColors: ["rgba(0,0,0,0.1)", "rgba(0,0,0,0.9)"],
    badge: "🎁 Rewards",
  },
];

const BannerSlider = () => {
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startAutoScroll = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % banners.length;
        scrollRef.current?.scrollTo({
          x: next * BANNER_WIDTH,
          animated: true,
        });
        return next;
      });
    }, AUTO_SCROLL_INTERVAL);
  }, []);

  useEffect(() => {
    startAutoScroll();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startAutoScroll]);

  const handleScrollEnd = (e: any) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / BANNER_WIDTH);
    setActiveIndex(idx);
    // restart auto-scroll after manual swipe
    startAutoScroll();
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(100).duration(600)}
      style={{ marginTop: 12 }}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        decelerationRate="fast"
        snapToInterval={BANNER_WIDTH}
        snapToAlignment="start"
        contentContainerStyle={{ paddingRight: 0 }}
      >
        {banners.map((banner) => (
          <View
            key={banner.id}
            style={{
              width: BANNER_WIDTH,
              height: BANNER_HEIGHT,
              borderRadius: 20,
              overflow: "hidden",
              marginRight: 0,
            }}
          >
            <Image
              source={{ uri: banner.image }}
              style={{
                width: "100%",
                height: "100%",
                position: "absolute",
              }}
              resizeMode="cover"
            />
            <LinearGradient
              colors={banner.gradientColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{
                flex: 1,
                justifyContent: "flex-end",
                padding: 18,
              }}
            >
              {banner.badge && (
                <View
                  style={{
                    position: "absolute",
                    top: 14,
                    right: 14,
                    backgroundColor: "rgba(231,202,102,0.2)",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: "rgba(231,202,102,0.3)",
                  }}
                >
                  <Text
                    style={{
                      color: "#E7CA66",
                      fontSize: 11,
                      fontWeight: "700",
                    }}
                  >
                    {banner.badge}
                  </Text>
                </View>
              )}
              <Text
                style={{
                  color: "#fff",
                  fontSize: 20,
                  fontWeight: "800",
                  letterSpacing: 0.3,
                  textShadowColor: "rgba(0,0,0,0.5)",
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 4,
                }}
              >
                {banner.title}
              </Text>
              <Text
                style={{
                  color: "rgba(255,255,255,0.8)",
                  fontSize: 13,
                  marginTop: 4,
                  fontWeight: "500",
                }}
              >
                {banner.subtitle}
              </Text>
            </LinearGradient>
          </View>
        ))}
      </ScrollView>

      {/* Dot indicators */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
          marginTop: 12,
          gap: 6,
        }}
      >
        {banners.map((_, i) => (
          <TouchableOpacity
            key={i}
            onPress={() => {
              scrollRef.current?.scrollTo({
                x: i * BANNER_WIDTH,
                animated: true,
              });
              setActiveIndex(i);
              startAutoScroll();
            }}
          >
            <View
              style={{
                width: activeIndex === i ? 22 : 7,
                height: 7,
                borderRadius: 4,
                backgroundColor:
                  activeIndex === i ? "#E7CA66" : "rgba(255,255,255,0.2)",
                ...(activeIndex === i && {
                  shadowColor: "#E7CA66",
                  shadowOpacity: 0.5,
                  shadowRadius: 4,
                  elevation: 3,
                }),
              }}
            />
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>
  );
};

export default BannerSlider;
