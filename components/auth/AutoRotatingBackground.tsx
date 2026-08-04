import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, ImageSourcePropType, StyleSheet, useWindowDimensions, View } from "react-native";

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

// Fullsize: foto isi penuh layar (`cover`, edge-to-edge, tanpa letterbox) —
// dark tint tipis di atasnya supaya teks tetap kontras.
//
// PENTING: ukuran Image di-set eksplisit dari useWindowDimensions(), BUKAN
// StyleSheet.absoluteFill. Dengan absoluteFill, `cover` di RN Fabric tidak
// terikat ke kotak layar dan foto ter-render jauh lebih besar dari viewport —
// hasilnya gambar tampak ter-zoom ~3x dan subjeknya terpotong. Layer ini memang
// selalu dipakai sebagai background satu layar penuh, jadi dimensi layar adalah
// ukuran yang benar.
export function ImageLayer({ source }: { source: ImageSourcePropType }) {
  const { width, height } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image source={source} style={{ width, height }} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(10,10,10,0.3)" }]} />
    </View>
  );
}

export default function AutoRotatingBackground({ intervalMs = 6000 }: Props) {
  const [index, setIndex] = useState(0);
  const [nextIndex, setNextIndex] = useState(1 % IMAGES.length);
  const fade = useRef(new Animated.Value(0)).current;
  // ponytail: baca index lewat ref (bukan closure state) supaya effect di
  // bawah tidak perlu depend on nextIndex — dulu tiap tick bikin clearInterval
  // + setInterval baru, timer restart tiap siklus dan crossfade jadi patah.
  const nextIndexRef = useRef(nextIndex);
  nextIndexRef.current = nextIndex;

  useEffect(() => {
    const timer = setInterval(() => {
      Animated.timing(fade, { toValue: 1, duration: 700, useNativeDriver: true }).start(() => {
        // ponytail: cuma update `index` di sini. Reset opacity & siapkan
        // `nextIndex` berikutnya DIPINDAH ke effect terpisah di bawah (keyed
        // on `index`) supaya urutannya dijamin oleh React: source layer
        // bawah harus commit dulu (masih ketutup layer atas opacity 1, jadi
        // tidak kelihatan) baru effect jalan buka opacity-nya. Dua setState
        // + fade.setValue dalam satu callback (versi sebelumnya) tidak
        // dijamin urutan commit-nya vs native driver — kadang malah balik
        // kelihatan gambar SEBELUMNYA sekilas (index lama belum ke-commit
        // pas opacity keburu direset), kadang kelihatan gambar
        // NEXT-NEXT (source atas ganti sebelum opacity direset).
        setIndex(nextIndexRef.current);
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [fade, intervalMs]);

  useEffect(() => {
    fade.setValue(0);
    setNextIndex((index + 1) % IMAGES.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <ImageLayer source={IMAGES[index]} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <ImageLayer source={IMAGES[nextIndex]} />
      </Animated.View>
    </View>
  );
}
