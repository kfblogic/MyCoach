import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, ImageSourcePropType, StyleSheet, View } from "react-native";

// Foto stand-in tema "wanita berolahraga" (Unsplash, lisensi bebas komersial,
// crop portrait fokus wajah/subjek) karena aset asli Figma tidak bisa
// di-export user. Auto-rotate + crossfade supaya layar auth terasa hidup.
const IMAGES: ImageSourcePropType[] = [
  require("../../assets/auth/hero-sign-in.jpg"),
  require("../../assets/auth/onboarding-1.jpg"),
  require("../../assets/auth/onboarding-2.jpg"),
  require("../../assets/auth/onboarding-3.jpg"),
];

type Props = {
  intervalMs?: number;
};

// Fullsize: foto isi penuh container (`cover`, edge-to-edge, tanpa letterbox/
// blur padding) — dark tint tipis di atasnya supaya teks tetap kontras.
export function ImageLayer({ source }: { source: ImageSourcePropType }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image source={source} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(10,10,10,0.3)" }]} />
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
