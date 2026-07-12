import React, { useRef, useState } from "react";
import { View, Text, TouchableOpacity, StatusBar, FlatList, useWindowDimensions, NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { RFValue } from "react-native-responsive-fontsize";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { C, F } from "@components/auth/AuthTokens";
import { ImageLayer } from "@components/auth/AutoRotatingBackground";

const HAS_SEEN_ONBOARDING_KEY = "has_seen_onboarding_v1";

const SLIDES = [
  {
    image: require("../../../assets/auth/onboarding-1.jpg"),
    title: "LATIHAN BERSAMA COACH TERBAIK",
    subtitle: "Temukan personal trainer yang cocok dengan tujuan dan gaya latihanmu.",
  },
  {
    image: require("../../../assets/auth/onboarding-2.jpg"),
    title: "JADWAL FLEKSIBEL, DI MANA SAJA",
    subtitle: "Booking sesi latihan sesuai waktu luangmu, langsung dari aplikasi.",
  },
  {
    image: require("../../../assets/auth/onboarding-3.jpg"),
    title: "PANTAU PERKEMBANGANMU",
    subtitle: "Lihat progres latihan dan laporan sesi dari coach setiap saat.",
  },
];

export default function Onboarding() {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList>(null);
  const isLast = index === SLIDES.length - 1;

  const finish = async () => {
    await AsyncStorage.setItem(HAS_SEEN_ONBOARDING_KEY, "1");
    router.replace("/welcome");
  };

  const goNext = () => {
    if (isLast) {
      finish();
      return;
    }
    listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(next);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(_, i) => String(i)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        renderItem={({ item }) => (
          <View style={{ width, height: "100%" }}>
            {/* Rasio foto (3:4) beda-beda dari rasio band ini di tiap device
                (HP/tablet/iPad) — ImageLayer sama yang dipakai AutoRotatingBackground:
                blur+zoom cover isi penuh band + foto asli contain di atasnya
                + vignette 4 arah biar nyatu, foto selalu utuh terlihat. */}
            <View style={{ width: "100%", height: "62%", overflow: "hidden" }}>
              <ImageLayer source={item.image} />
            </View>
            <LinearGradient
              colors={["transparent", C.bg]}
              style={{ position: "absolute", left: 0, right: 0, top: "40%", height: "30%" }}
            />
          </View>
        )}
      />

      <SafeAreaView style={{ position: "absolute", left: 0, right: 0, top: 0 }} pointerEvents="box-none">
        <View style={{ flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: wp("6%"), paddingTop: hp("1%") }}>
          <TouchableOpacity activeOpacity={0.8} onPress={finish} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: RFValue(13), color: C.textPrimary }}>Skip</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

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
            {SLIDES[index].title}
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
            {SLIDES[index].subtitle}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={goNext}
            style={{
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
              {isLast ? "Start Now" : "Next"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}
