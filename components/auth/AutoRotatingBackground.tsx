import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, ImageSourcePropType, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

// Foto stand-in tema "wanita berolahraga" (Unsplash, lisensi bebas komersial)
// karena aset asli Figma tidak bisa di-export user. Auto-rotate + crossfade
// supaya layar auth terasa hidup, bukan statis.
const IMAGES: ImageSourcePropType[] = [
  require("../../assets/auth/hero-sign-in.jpg"),
  require("../../assets/auth/onboarding-1.jpg"),
  require("../../assets/auth/onboarding-2.jpg"),
  require("../../assets/auth/onboarding-3.jpg"),
];

type Props = {
  intervalMs?: number;
};

// Foto sumbernya rasio potret tetap (3:4), layar device (HP/tablet/iPad)
// rasionya macam-macam. `cover` polos motong bagian foto yang gak muat
// container — foto jadi gak "full" keliatan. Solusinya: backdrop blur+zoom
// `cover` (isi seluruh layar, gak ada celah kosong) + foto asli `contain`
// di atasnya (utuh, gak kepotong). Backdrop di-zoom (scale 1.4) supaya detail
// foto aslinya gak kebaca lagi — jadi murni wash warna ambient, bukan versi
// "blur dari foto yang sama" yang keliatan jelas beda sama layer sharp di
// atasnya. Vignette 4 arah di paling atas nyamarkan sisa seam biar menyatu.
export function ImageLayer({ source }: { source: ImageSourcePropType }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image
        source={source}
        style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.4 }] }]}
        resizeMode="cover"
        blurRadius={40}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(10,10,10,0.5)" }]} />
      <Image source={source} style={StyleSheet.absoluteFill} resizeMode="contain" />

      {/* Vignette 4 arah — nyamarkan sisa transisi blur→tajam biar menyatu */}
      <LinearGradient
        colors={["rgba(10,10,10,0.85)", "transparent"]}
        style={[StyleSheet.absoluteFill, { height: "22%" }]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={["transparent", "rgba(10,10,10,0.9)"]}
        style={[StyleSheet.absoluteFill, { top: "78%" }]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={["rgba(10,10,10,0.55)", "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[StyleSheet.absoluteFill, { width: "16%" }]}
        pointerEvents="none"
      />
      <LinearGradient
        colors={["transparent", "rgba(10,10,10,0.55)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[StyleSheet.absoluteFill, { left: "84%" }]}
        pointerEvents="none"
      />
    </View>
  );
}

export default function AutoRotatingBackground({ intervalMs = 6000 }: Props) {
  const [index, setIndex] = useState(0);
  const [nextIndex, setNextIndex] = useState(1 % IMAGES.length);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timer = setInterval(() => {
      Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }).start(() => {
        setIndex(nextIndex);
        setNextIndex((nextIndex + 1) % IMAGES.length);
        fade.setValue(0);
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [fade, nextIndex, intervalMs]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <ImageLayer source={IMAGES[index]} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <ImageLayer source={IMAGES[nextIndex]} />
      </Animated.View>
    </View>
  );
}
