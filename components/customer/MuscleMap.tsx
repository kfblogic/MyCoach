// components/customer/MuscleMap.tsx
// Peta otot tampak depan+belakang sederhana: kelompok yang dilatih menyala,
// sisanya redup. Tujuannya menjawab "gerakan ini melatih apa" tanpa harus
// membaca daftar teks.
import React from "react";
import { View } from "react-native";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import type { MuscleId } from "@lib/workouts/exercises";

const BASE = "rgba(239,211,106,0.14)";
const PRIMARY = "#E56D61";
const SECONDARY = "#E0974D";

type Props = {
  primary: MuscleId[];
  secondary: MuscleId[];
  size?: number;
};

/** Bentuk tiap kelompok otot pada siluet 120x160. Depan di kiri, belakang di kanan. */
const SHAPES: Record<MuscleId, { x: number; y: number; rx: number; ry: number }[]> = {
  chest: [
    { x: 26, y: 47, rx: 7, ry: 5 },
    { x: 40, y: 47, rx: 7, ry: 5 },
  ],
  shoulders: [
    { x: 17, y: 40, rx: 5, ry: 5 },
    { x: 49, y: 40, rx: 5, ry: 5 },
    { x: 79, y: 40, rx: 5, ry: 5 },
    { x: 111, y: 40, rx: 5, ry: 5 },
  ],
  biceps: [
    { x: 15, y: 55, rx: 4, ry: 7 },
    { x: 51, y: 55, rx: 4, ry: 7 },
  ],
  triceps: [
    { x: 77, y: 55, rx: 4, ry: 7 },
    { x: 113, y: 55, rx: 4, ry: 7 },
  ],
  abs: [{ x: 33, y: 66, rx: 7, ry: 11 }],
  obliques: [
    { x: 23, y: 66, rx: 3.5, ry: 10 },
    { x: 43, y: 66, rx: 3.5, ry: 10 },
  ],
  back: [{ x: 95, y: 58, rx: 12, ry: 13 }],
  glutes: [{ x: 95, y: 84, rx: 11, ry: 7 }],
  quads: [
    { x: 27, y: 104, rx: 6, ry: 15 },
    { x: 39, y: 104, rx: 6, ry: 15 },
  ],
  hamstrings: [
    { x: 89, y: 104, rx: 6, ry: 15 },
    { x: 101, y: 104, rx: 6, ry: 15 },
  ],
  calves: [
    { x: 28, y: 133, rx: 4.5, ry: 10 },
    { x: 38, y: 133, rx: 4.5, ry: 10 },
    { x: 90, y: 133, rx: 4.5, ry: 10 },
    { x: 100, y: 133, rx: 4.5, ry: 10 },
  ],
};

const ALL = Object.keys(SHAPES) as MuscleId[];

/**
 * Siluet tubuh: bahu melebar, pinggang menyempit, paha mengecil ke betis —
 * bentuk manusia, bukan tumpukan kotak. Batas koordinatnya sengaja dijaga sama
 * dengan versi sebelumnya supaya letak sorotan otot di SHAPES tetap pas.
 */
function Silhouette({ cx }: { cx: number }) {
  const torso =
    `M ${cx - 15} 41` +
    ` C ${cx - 16} 53, ${cx - 11} 59, ${cx - 10} 68` +
    ` C ${cx - 9} 76, ${cx - 13} 79, ${cx - 13} 84` +
    ` L ${cx + 13} 84` +
    ` C ${cx + 13} 79, ${cx + 9} 76, ${cx + 10} 68` +
    ` C ${cx + 11} 59, ${cx + 16} 53, ${cx + 15} 41 Z`;
  const limb = (x1: number, y1: number, x2: number, y2: number, w: number) => (
    <Path d={`M ${x1} ${y1} L ${x2} ${y2}`} fill="none" stroke={BASE} strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <>
      <Circle cx={cx} cy={25} r="9" fill={BASE} />
      {limb(cx, 32, cx, 40, 8)}
      <Circle cx={cx - 15} cy={43} r="6" fill={BASE} />
      <Circle cx={cx + 15} cy={43} r="6" fill={BASE} />
      <Path d={torso} fill={BASE} />
      {limb(cx - 17, 45, cx - 20, 76, 7)}
      {limb(cx + 17, 45, cx + 20, 76, 7)}
      {limb(cx - 7, 84, cx - 7, 116, 11)}
      {limb(cx + 7, 84, cx + 7, 116, 11)}
      {limb(cx - 7, 116, cx - 8, 143, 8)}
      {limb(cx + 7, 116, cx + 8, 143, 8)}
      <Ellipse cx={cx - 8} cy={147} rx="5.5" ry="3.5" fill={BASE} />
      <Ellipse cx={cx + 8} cy={147} rx="5.5" ry="3.5" fill={BASE} />
    </>
  );
}

export default function MuscleMap({ primary, secondary, size = 150 }: Props) {
  const color = (m: MuscleId) =>
    primary.includes(m) ? PRIMARY : secondary.includes(m) ? SECONDARY : null;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Muscle map">
      <Svg width={size * 1.5} height={size} viewBox="0 0 120 160">
        <Silhouette cx={33} />
        <Silhouette cx={95} />
        {ALL.map((m) => {
          const c = color(m);
          if (!c) return null;
          return SHAPES[m].map((sh, i) => (
            <Ellipse
              key={`${m}-${i}`}
              cx={sh.x}
              cy={sh.y}
              rx={sh.rx}
              ry={sh.ry}
              fill={c}
              fillOpacity={primary.includes(m) ? 0.85 : 0.45}
            />
          ));
        })}
      </Svg>
    </View>
  );
}
