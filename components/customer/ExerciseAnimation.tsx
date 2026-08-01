// components/customer/ExerciseAnimation.tsx
// Menggambar figur manusia yang benar-benar melakukan gerakannya, bukan memutar
// file video. Pose dihitung dari `exercise.pose(t)` lalu dirender sebagai SVG,
// jadi tajam di layar apa pun dan tidak memakan bandwidth.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, AccessibilityInfo } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import type { Exercise, Joint, MuscleId, Pose } from "@lib/workouts/exercises";

const VIEW_W = 100;
const VIEW_H = 160;

const SKIN = "#EFD36A";
const SKIN_DIM = "rgba(239,211,106,0.35)";
const PRIMARY_GLOW = "#E56D61";
const SECONDARY_GLOW = "#E0974D";

type Props = {
  exercise: Exercise;
  /** Ukuran sisi kanvas (persegi). */
  size?: number;
  playing?: boolean;
  /** Sorot otot yang bekerja; dimatikan untuk thumbnail kecil. */
  showMuscles?: boolean;
};

/** Titik tengah dua sendi — dipakai menaruh sorotan otot pada segmen. */
function mid(a: Joint, b: Joint): Joint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Letak tiap kelompok otot dihitung dari pose saat itu, jadi sorotannya ikut
 * bergerak bersama tubuh alih-alih menempel di koordinat tetap.
 */
function musclePoint(m: MuscleId, s: Pose): { c: Joint; rx: number; ry: number } {
  const torsoTop = mid(s.shoulderL, s.shoulderR);
  const torsoMid = mid(torsoTop, s.hip);
  switch (m) {
    case "chest":
      return { c: { x: torsoTop.x, y: lerpY(torsoTop, s.hip, 0.25) }, rx: 9, ry: 6 };
    case "shoulders":
      return { c: torsoTop, rx: 13, ry: 4.5 };
    case "abs":
      return { c: { x: torsoMid.x, y: lerpY(torsoTop, s.hip, 0.68) }, rx: 6.5, ry: 8 };
    case "obliques":
      return { c: { x: torsoMid.x, y: lerpY(torsoTop, s.hip, 0.62) }, rx: 11, ry: 6 };
    case "back":
      return { c: { x: torsoMid.x, y: lerpY(torsoTop, s.hip, 0.45) }, rx: 10, ry: 8 };
    case "biceps":
      return { c: mid(s.shoulderR, s.elbowR), rx: 4, ry: 6 };
    case "triceps":
      return { c: mid(s.shoulderL, s.elbowL), rx: 4, ry: 6 };
    case "glutes":
      return { c: { x: s.hip.x, y: s.hip.y + 3 }, rx: 9, ry: 5 };
    case "quads":
      return { c: mid(s.hipR, s.kneeR), rx: 5, ry: 9 };
    case "hamstrings":
      return { c: mid(s.hipL, s.kneeL), rx: 5, ry: 9 };
    case "calves":
      return { c: mid(s.kneeR, s.footR), rx: 4, ry: 8 };
  }
}

function lerpY(a: Joint, b: Joint, t: number) {
  return a.y + (b.y - a.y) * t;
}

export default function ExerciseAnimation({
  exercise,
  size = 220,
  playing = true,
  showMuscles = true,
}: Props) {
  const [t, setT] = useState(0);
  const raf = useRef<ReturnType<typeof setInterval> | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduceMotion(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!playing || reduceMotion) {
      if (raf.current) clearInterval(raf.current);
      // Saat gerakan dimatikan, tahan di titik paling informatif (fase bawah)
      // supaya bentuk gerakannya tetap terbaca.
      if (reduceMotion) setT(0.5);
      return;
    }
    const step = 40; // 25 fps — cukup halus untuk figur sesederhana ini
    const start = Date.now();
    raf.current = setInterval(() => {
      const elapsed = (Date.now() - start) % exercise.tempoMs;
      setT(elapsed / exercise.tempoMs);
    }, step);
    return () => {
      if (raf.current) clearInterval(raf.current);
    };
  }, [playing, reduceMotion, exercise.tempoMs, exercise.id]);

  const s = useMemo(() => exercise.pose(t), [exercise, t]);

  // Denyut sorotan otot mengikuti fase gerakan: paling terang saat otot
  // bekerja paling keras (tengah repetisi).
  const intensity = 0.45 + 0.55 * (1 - Math.cos(t * Math.PI * 2)) / 2;

  const limb = (a: Joint, b: Joint, w: number, color = SKIN) => (
    <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={w} strokeLinecap="round" />
  );

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={exercise.name.en}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
        <Defs>
          <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#EFD36A" stopOpacity="0.10" />
            <Stop offset="1" stopColor="#EFD36A" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* Lantai — memberi acuan tinggi supaya gerakan naik-turun terbaca. */}
        <Rect x="0" y="146" width={VIEW_W} height="14" fill="url(#floor)" />
        <Line x1="6" y1="150" x2="94" y2="150" stroke="#EFD36A" strokeOpacity="0.25" strokeWidth="0.8" />

        {/* Sisi jauh digambar lebih redup supaya kedalamannya terbaca. */}
        {limb(s.hipL, s.kneeL, 6, SKIN_DIM)}
        {limb(s.kneeL, s.footL, 5, SKIN_DIM)}
        {limb(s.shoulderL, s.elbowL, 4.5, SKIN_DIM)}
        {limb(s.elbowL, s.handL, 4, SKIN_DIM)}

        {/* Torso */}
        <Path
          d={`M ${s.shoulderL.x} ${s.shoulderL.y} L ${s.shoulderR.x} ${s.shoulderR.y} L ${s.hipR.x} ${s.hipR.y} L ${s.hipL.x} ${s.hipL.y} Z`}
          fill={SKIN}
          fillOpacity={0.9}
        />

        {/* Sorotan otot menempel pada tubuh yang bergerak */}
        {showMuscles &&
          exercise.secondary.map((m) => {
            const { c, rx, ry } = musclePoint(m, s);
            return (
              <Ellipse
                key={`sec-${m}`}
                cx={c.x}
                cy={c.y}
                rx={rx}
                ry={ry}
                fill={SECONDARY_GLOW}
                fillOpacity={0.18 * intensity}
              />
            );
          })}
        {showMuscles &&
          exercise.primary.map((m) => {
            const { c, rx, ry } = musclePoint(m, s);
            return (
              <Ellipse
                key={`pri-${m}`}
                cx={c.x}
                cy={c.y}
                rx={rx}
                ry={ry}
                fill={PRIMARY_GLOW}
                fillOpacity={0.42 * intensity}
              />
            );
          })}

        {/* Sisi dekat */}
        {limb(s.hipR, s.kneeR, 6.5)}
        {limb(s.kneeR, s.footR, 5.5)}
        {limb(s.shoulderR, s.elbowR, 5)}
        {limb(s.elbowR, s.handR, 4.5)}

        {/* Leher & kepala */}
        {limb(s.neck, mid(s.shoulderL, s.shoulderR), 5)}
        <Circle cx={s.head.x} cy={s.head.y} r="8" fill={SKIN} />
      </Svg>
    </View>
  );
}
