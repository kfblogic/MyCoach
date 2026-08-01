// components/ui/CategoryLoader.tsx
// Loading bermerek yang memakai badge kategori pelatihan asli dari Figma
// (assets/icons/*.svg lewat lib/icons/categoryIcon). Badge-badge itu mengorbit
// mengelilingi arc gold, ripple menyebar dari pusat, dan satu kategori "aktif"
// bergantian menyala di tengah — jadi layar tunggu ikut memperkenalkan jenis
// latihan yang ada.
//
// Beda peran dengan AppLoader: AppLoader = splash boot bermerek logo.
// CategoryLoader = tunggu di dalam app; `CategoryLoaderScreen` = versi layar
// penuh yang dipakai saat masuk Home / sesudah login.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Animated, Easing, AccessibilityInfo, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import { CategoryIcon } from "@lib/icons/categoryIcon";
import { cw } from "@lib/responsive";
import { C, F } from "@components/auth/AuthTokens";

type Props = {
  /** Diameter lingkaran orbit. Badge, arc, dan ripple ikut skala dari sini. */
  size?: number;
  label?: string;
  /** Kategori yang diputar. Default = campuran yang mewakili 7 grup Figma. */
  categories?: string[];
};

const DEFAULT_CATEGORIES = [
  "Fitness",
  "Yoga",
  "Running",
  "Combat",
  "Cycling",
  "Bodybuilding",
  "Swimming",
  "Recovery Training",
];

const ORBIT_MS = 14000; // pelan — dekorasi, bukan indikator progres
const SWAP_MS = 1100;   // ganti kategori aktif
const RIPPLE_MS = 2200;

/**
 * Ikut setelan "Kurangi Gerakan" perangkat (iOS: Reduce Motion, Android:
 * Remove animations). Kalau aktif, loader berhenti berputar dan hanya
 * mengganti ikon kategori — tetap informatif tanpa memicu motion sickness.
 */
function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduce(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => setReduce(v));
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** Satu gelombang ripple. Dipisah supaya tiap gelombang punya delay sendiri. */
function Ripple({ size, delay, enabled }: { size: number; delay: number; enabled: boolean }) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!enabled) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, {
          toValue: 1, duration: RIPPLE_MS, easing: Easing.out(Easing.quad), useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay, enabled]);

  if (!enabled) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: size, height: size, borderRadius: size / 2,
        borderWidth: 1, borderColor: "#EFD36A",
        opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.35, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.25] }) }],
      }}
    />
  );
}

export function CategoryLoader({
  size,
  label = "Menyiapkan pengalaman terbaikmu...",
  categories = DEFAULT_CATEGORIES,
}: Props) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  // Skala ke sisi terpendek layar supaya proporsinya sama di HP kecil, HP
  // besar, dan tablet — dan tidak pernah melewati layar saat dirotasi.
  const dim = size ?? Math.max(150, Math.min(230, Math.min(width, height) * 0.5));
  const orbit = useRef(new Animated.Value(0)).current;
  const arc = useRef(new Animated.Value(0)).current;
  const arcInner = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const [active, setActive] = useState(0);

  useEffect(() => {
    const loops = [
      Animated.loop(
        Animated.timing(orbit, {
          toValue: 1, duration: ORBIT_MS, easing: Easing.linear, useNativeDriver: true,
        })
      ),
      Animated.loop(
        Animated.timing(arc, {
          toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: true,
        })
      ),
      Animated.loop(
        Animated.timing(arcInner, {
          toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true,
        })
      ),
    ];
    if (reduceMotion) return;
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [orbit, arc, arcInner, reduceMotion]);

  useEffect(() => {
    const id = setInterval(() => {
      // Kecilkan lalu besarkan lagi supaya pergantian terasa "pop", bukan
      // ganti gambar mendadak.
      if (!reduceMotion) {
        Animated.sequence([
          Animated.timing(pop, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.timing(pop, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
        ]).start();
      }
      setTimeout(() => setActive((i) => (i + 1) % categories.length), reduceMotion ? 0 : 180);
    }, SWAP_MS);
    return () => clearInterval(id);
  }, [categories.length, pop, reduceMotion]);

  const spin = orbit.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  // Badge dilawan-putar supaya glyph-nya tetap tegak selama mengorbit.
  const counterSpin = orbit.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-360deg"] });
  const arcSpin = arc.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  // Arah berlawanan — dua cincin yang berpapasan terbaca lebih hidup daripada
  // dua cincin yang berputar searah.
  const arcInnerSpin = arcInner.interpolate({ inputRange: [0, 1], outputRange: ["360deg", "0deg"] });

  const badge = Math.round(dim * 0.21);
  const radius = dim / 2 - badge / 2;
  const ring = Math.round(dim * 0.56);
  const innerRing = Math.round(dim * 0.4);
  const stroke = 3;
  const r = ring / 2 - stroke / 2;
  const circumference = 2 * Math.PI * r;
  const arcLen = circumference * 0.26;
  const rIn = innerRing / 2 - 1;
  const circIn = 2 * Math.PI * rIn;

  const seats = useMemo(
    () =>
      categories.map((name, i) => {
        const a = (i / categories.length) * Math.PI * 2;
        return { name, x: Math.cos(a) * radius, y: Math.sin(a) * radius };
      }),
    [categories, radius]
  );

  const glow = Math.round(dim * 1.05);

  return (
    <View
      style={{ alignItems: "center", justifyContent: "center" }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label || "Memuat"}
      // Pembaca layar mengumumkan pergantian kategori tanpa merebut fokus.
      accessibilityLiveRegion="polite"
    >
      <View style={{ width: dim, height: dim, alignItems: "center", justifyContent: "center" }}>
        {/* Cahaya lembut di belakang pusat — memisahkan loader dari background
            gelap tanpa perlu kartu/box. */}
        <Svg width={glow} height={glow} style={{ position: "absolute" }} pointerEvents="none">
          <Defs>
            <RadialGradient id="cl-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#EFD36A" stopOpacity="0.18" />
              <Stop offset="1" stopColor="#EFD36A" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width={glow} height={glow} fill="url(#cl-glow)" />
        </Svg>

        <Ripple size={dim} delay={0} enabled={!reduceMotion} />
        <Ripple size={dim} delay={RIPPLE_MS / 2} enabled={!reduceMotion} />

        {/* Orbit badge kategori */}
        <Animated.View
          style={{
            position: "absolute",
            width: dim, height: dim,
            alignItems: "center", justifyContent: "center",
            transform: [{ rotate: spin }],
          }}
        >
          {seats.map((s, i) => (
            <Animated.View
              key={s.name}
              style={{
                position: "absolute",
                transform: [{ translateX: s.x }, { translateY: s.y }, { rotate: counterSpin }],
                // Yang sedang aktif di tengah diredupkan di orbit supaya mata
                // tahu badge itu "sedang dipakai".
                opacity: i === active ? 0.25 : 0.85,
              }}
            >
              <CategoryIcon name={s.name} size={badge} />
            </Animated.View>
          ))}
        </Animated.View>

        {/* Track + arc gold */}
        <Svg width={ring} height={ring} style={{ position: "absolute" }}>
          <Circle cx={ring / 2} cy={ring / 2} r={r} stroke="rgba(239,211,106,0.14)" strokeWidth={stroke} fill="none" />
        </Svg>
        <Animated.View style={{ position: "absolute", transform: [{ rotate: arcSpin }] }}>
          <Svg width={ring} height={ring}>
            <Circle
              cx={ring / 2} cy={ring / 2} r={r}
              stroke="#EFD36A" strokeWidth={stroke} strokeLinecap="round"
              strokeDasharray={`${arcLen} ${circumference - arcLen}`}
              fill="none"
            />
          </Svg>
        </Animated.View>

        {/* Cincin dalam tipis, berlawanan arah */}
        <Animated.View style={{ position: "absolute", transform: [{ rotate: arcInnerSpin }] }}>
          <Svg width={innerRing} height={innerRing}>
            <Circle
              cx={innerRing / 2} cy={innerRing / 2} r={rIn}
              stroke="rgba(239,211,106,0.55)" strokeWidth={1.5} strokeLinecap="round"
              strokeDasharray={`${circIn * 0.12} ${circIn * 0.88}`}
              fill="none"
            />
          </Svg>
        </Animated.View>

        {/* Kategori aktif di tengah */}
        <Animated.View
          style={{
            transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            opacity: pop,
          }}
        >
          <CategoryIcon name={categories[active]} size={Math.round(dim * 0.3)} />
        </Animated.View>
      </View>

      <Animated.Text
        numberOfLines={1}
        style={{
          color: "#EFD36A",
          fontSize: cw(4),
          fontWeight: "700",
          letterSpacing: 0.6,
          marginTop: 14,
          opacity: pop,
        }}
      >
        {categories[active]}
      </Animated.Text>

      {!!label && (
        <Text style={{ color: "#9E9E9E", fontSize: cw(3.1), marginTop: 6, letterSpacing: 0.3 }}>
          {label}
        </Text>
      )}
    </View>
  );
}

/**
 * Versi layar penuh — dipakai saat masuk Home (termasuk tepat sesudah login),
 * bukan cuma sebagai spinner kecil di dalam kartu.
 */
export function CategoryLoaderScreen({
  categories,
  label,
  title = "MyCoach Indonesia",
}: {
  categories?: string[];
  label?: string;
  title?: string;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={["#141109", C.bg, C.bg]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text
            style={{
              fontFamily: F.heading,
              fontSize: cw(6.5),
              color: "#FFFFFF",
              letterSpacing: 1,
              marginBottom: cw(8),
            }}
          >
            {title}
          </Text>
          <CategoryLoader size={215} categories={categories} label={label} />
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

export default CategoryLoader;
