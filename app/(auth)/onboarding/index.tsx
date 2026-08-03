import React, { useRef, useState } from "react";
import { View, Text, TouchableOpacity, StatusBar, ScrollView, useWindowDimensions, NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { C, F } from "@components/auth/AuthTokens";
import { ImageLayer } from "@components/auth/AutoRotatingBackground";
import { useTranslation } from "@lib/i18n/useTranslation";

const HAS_SEEN_ONBOARDING_KEY = "has_seen_onboarding_v1";

const SLIDES = [
  { image: require("../../../assets/auth/onboarding-1.jpg"), title: "onboard1Title", body: "onboard1Body" },
  { image: require("../../../assets/auth/onboarding-2.jpg"), title: "onboard2Title", body: "onboard2Body" },
  { image: require("../../../assets/auth/onboarding-3.jpg"), title: "onboard3Title", body: "onboard3Body" },
] as const;

export default function Onboarding() {
  const { width, height } = useWindowDimensions();
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const isLast = index === SLIDES.length - 1;

  const finish = async () => {
    await AsyncStorage.setItem(HAS_SEEN_ONBOARDING_KEY, "1");
    router.replace("/sign-in");
  };

  const goNext = () => {
    if (isLast) {
      finish();
      return;
    }
    const next = index + 1;
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
    setIndex(next);
  };

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(next);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
      >
        {SLIDES.map((item, i) => (
          // Tinggi harus eksplisit: `height:"100%"` di dalam ScrollView horizontal
          // tidak terikat ke tinggi layar sehingga foto ter-scale jauh lebih besar
          // dari viewport dan hanya bagian atasnya yang terlihat.
          <View key={i} style={{ width, height }}>
            {/* Foto Figma dikirim 9:16 = memang untuk full-bleed satu layar.
                Menaruhnya di band 62% dulu membuatnya ter-crop parah (subjek
                terpotong). Sekarang foto mengisi penuh, lalu gradient bawah
                yang membentuk area hitam tempat teks — sama seperti Sign In. */}
            <ImageLayer source={item.image} />
            <LinearGradient
              colors={["transparent", "rgba(10,10,10,0.85)", C.bg]}
              locations={[0, 0.55, 0.72]}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "70%" }}
            />
          </View>
        ))}
      </ScrollView>

      <SafeAreaView style={{ position: "absolute", left: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
        <View style={{ paddingHorizontal: wp("7%") }}>
          <View style={{ flexDirection: "row", gap: 6, marginBottom: hp("2.5%") }}>
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 3,
                  borderRadius: 4,
                  backgroundColor: i <= index ? C.stepActive : C.stepInactive,
                }}
              />
            ))}
          </View>

          <Text style={{ fontFamily: F.heading, fontSize: RFValue(26), color: C.textPrimary, letterSpacing: 0.5 }}>
            {t("cAuth", SLIDES[index].title)}
          </Text>
          <Text
            style={{
              fontFamily: F.body,
              fontSize: RFValue(13),
              color: C.textSecondary,
              marginTop: 8,
              lineHeight: RFValue(13) * 1.5,
            }}
          >
            {t("cAuth", SLIDES[index].body)}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={goNext}
            style={{
              backgroundColor: "transparent",
              borderWidth: 1,
              borderColor: C.primary,
              borderRadius: 12,
              paddingVertical: hp("1.8%"),
              alignItems: "center",
              justifyContent: "center",
              marginTop: hp("3%"),
              marginBottom: hp("3%"),
            }}
          >
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(14), color: C.primary, letterSpacing: 0.5 }}>
              {t("common", "startNow")}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}
