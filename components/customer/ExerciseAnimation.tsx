// components/customer/ExerciseAnimation.tsx
// Figur atlet bervolume yang benar-benar melakukan gerakannya — bukan garis
// tongkat dan bukan file video. Pose dihitung dari `exercise.pose(t)` lalu
// dirender sebagai SVG berlapis (kulit bergradasi, pakaian latihan, sepatu,
// bayangan lantai), jadi tajam di resolusi apa pun dan nol byte unduhan.
//
// Kenapa digambar, bukan diputar: tidak ada aset animasi manusia berlisensi di
// repo ini. Selama aset itu belum ada, karakter vektor inilah bentuk paling
// profesional yang bisa dikirim tanpa menambah dependency atau file besar.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, AccessibilityInfo } from "react-native";
import LottieView from "lottie-react-native";
import { getWorkoutLottie } from "@lib/workouts/media";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import type { Exercise, Joint, MuscleId, Pose } from "@lib/workouts/exercises";

const VIEW_W = 100;
const VIEW_H = 160;

// Palet figur — kulit hangat + pakaian latihan warna brand supaya sosoknya
// terbaca sebagai atlet di atas kartu gelap, bukan siluet abstrak.
const SKIN = "#E7B189";
const SKIN_SHADE = "#C2865E";
const SKIN_EDGE = "#8F5B39";
const HAIR = "#241A14";
const TANK = "#EFD36A";
const TANK_EDGE = "#B99A3F";
const SHORTS = "#3A4150";
const SHORTS_EDGE = "#232936";
const SHOE = "#F2F2F2";
const SHOE_SOLE = "#EFD36A";
const SHOE_EDGE = "#9A9A9A";

const PRIMARY_GLOW = "#E56D61";
const SECONDARY_GLOW = "#E0974D";

/** Opasitas sisi tubuh yang jauh dari kamera — sumber kesan kedalaman. */
const FAR = 0.58;

type Props = {
  exercise: Exercise;
  /** Ukuran sisi kanvas (persegi). */
  size?: number;
  playing?: boolean;
  /** Sorot otot yang bekerja; dimatikan untuk thumbnail kecil. */
  showMuscles?: boolean;
};

// ── vektor ───────────────────────────────────────────────────────────────────
type V = { x: number; y: number };
const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y });
const addv = (a: V, v: V, s = 1): V => ({ x: a.x + v.x * s, y: a.y + v.y * s });
const vlen = (v: V) => Math.hypot(v.x, v.y) || 1;
const norm = (v: V): V => {
  const l = vlen(v);
  return { x: v.x / l, y: v.y / l };
};
const perp = (v: V): V => ({ x: -v.y, y: v.x });
const mid = (a: V, b: V): V => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const lerpV = (a: V, b: V, t: number): V => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const angleOf = (v: V) => (Math.atan2(v.y, v.x) * 180) / Math.PI;
const r2 = (n: number) => Math.round(n * 100) / 100;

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

// ── potongan tubuh ───────────────────────────────────────────────────────────
/**
 * Ruas anggota badan: garis tebal berujung bulat = kapsul berisi, dengan garis
 * tepi lebih gelap di belakangnya supaya bentuknya punya kontur, bukan sekadar
 * batang datar.
 */
function Limb({
  a,
  b,
  w,
  fill = SKIN,
  edge = SKIN_EDGE,
}: {
  a: V;
  b: V;
  w: number;
  fill?: string;
  edge?: string;
}) {
  return (
    <>
      <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={edge} strokeWidth={w + 1.5} strokeLinecap="round" />
      <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={fill} strokeWidth={w} strokeLinecap="round" />
    </>
  );
}

/** Sepatu lari: bentuk lonjong berpinggang dengan sol emas, mengikuti arah tulang kering. */
function Shoe({ ankle, knee }: { ankle: V; knee: V }) {
  const dir = norm(sub(ankle, knee));
  const rot = angleOf(dir) - 90;
  const c = addv(ankle, dir, 1.4);
  return (
    <G transform={`translate(${r2(c.x)} ${r2(c.y)}) rotate(${r2(rot)})`}>
      <Path
        d="M -5.6 -0.4 C -5.6 -3.1 -2.6 -3.4 0.4 -3.2 C 3.6 -3 6.4 -1.8 6.4 0.2 C 6.4 2.4 3.4 3.2 0 3.2 C -3.2 3.2 -5.6 2.3 -5.6 -0.4 Z"
        fill={SHOE}
        stroke={SHOE_EDGE}
        strokeWidth={0.6}
      />
      <Path
        d="M -5.5 1.1 C -3.9 3.1 -2.9 3.2 0 3.2 C 3.4 3.2 6.4 2.4 6.4 0.2 C 6.4 1.9 3.4 2.1 0 2.1 C -2.7 2.1 -4.3 1.9 -5.5 1.1 Z"
        fill={SHOE_SOLE}
      />
    </G>
  );
}

/** Telapak tangan — bulat sedikit lonjong, cukup untuk mengakhiri lengan. */
function Hand({ at }: { at: V }) {
  return <Circle cx={at.x} cy={at.y} r={3.1} fill={SKIN} stroke={SKIN_EDGE} strokeWidth={0.7} />;
}

export default function ExerciseAnimation({
  exercise,
  size = 220,
  playing = true,
  showMuscles = true,
}: Props) {
  // 0.5 = fase paling informatif (titik terdalam gerakan). Dipakai sebagai pose
  // diam untuk thumbnail dan saat Reduce Motion aktif.
  const [t, setT] = useState(playing ? 0 : 0.5);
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
      setT(0.5);
      return;
    }
    const step = 40; // 25 fps
    const start = Date.now();
    raf.current = setInterval(() => {
      const elapsed = (Date.now() - start) % exercise.tempoMs;
      setT(elapsed / exercise.tempoMs);
    }, step);
    return () => {
      if (raf.current) clearInterval(raf.current);
    };
  }, [playing, reduceMotion, exercise.tempoMs, exercise.id]);

  // Gerakan yang sudah punya animasi 3D memakai Lottie; sisanya jatuh ke figur
  // vektor di bawah. Lihat lib/workouts/media.ts untuk cara memasang file.
  const lottie = getWorkoutLottie(exercise.id);

  const s = useMemo(() => exercise.pose(t), [exercise, t]);

  // Denyut sorotan otot mengikuti fase gerakan: paling terang saat otot
  // bekerja paling keras (tengah repetisi).
  const intensity = 0.45 + (0.55 * (1 - Math.cos(t * Math.PI * 2))) / 2;

  // ── geometri badan yang diturunkan dari pose ───────────────────────────────
  const body = useMemo(() => {
    const mSh = mid(s.shoulderL, s.shoulderR);
    const mHip = mid(s.hipL, s.hipR);
    const spine = norm(sub(mHip, mSh));
    const side = perp(spine);

    // Lebar badan diukur tegak lurus tulang belakang, BUKAN dari jarak bahu
    // kiri-kanan. Pada pose tampak samping (push-up, plank, crunch, mountain
    // climber) kedua bahu hampir menumpuk, sehingga rumus lama menghasilkan
    // badan setipis garis. Batas bawah di sini = tebal dada dilihat dari samping.
    const shHalf = Math.max(vlen(sub(s.shoulderR, s.shoulderL)) / 2 + 1.2, 7);
    const hipHalf = Math.max(vlen(sub(s.hipR, s.hipL)) / 2 + 1.6, 6.5);
    const waistHalf = Math.max(5, Math.min(shHalf, hipHalf) * 0.78);

    const shL = addv(mSh, side, shHalf);
    const shR = addv(mSh, side, -shHalf);
    const hpL = addv(mHip, side, hipHalf);
    const hpR = addv(mHip, side, -hipHalf);

    const waistC = lerpV(mSh, mHip, 0.6);
    const waistL = addv(waistC, side, waistHalf);
    const waistR = addv(waistC, side, -waistHalf);

    const torso =
      `M ${r2(shL.x)} ${r2(shL.y)}` +
      ` Q ${r2(waistL.x)} ${r2(waistL.y)} ${r2(hpL.x)} ${r2(hpL.y)}` +
      ` L ${r2(hpR.x)} ${r2(hpR.y)}` +
      ` Q ${r2(waistR.x)} ${r2(waistR.y)} ${r2(shR.x)} ${r2(shR.y)} Z`;

    // Singlet berhenti sedikit di atas pinggul; sisanya kulit perut.
    const hem = lerpV(mSh, mHip, 0.66);
    const hemHalf = waistHalf * 1.04;
    const hemL = addv(hem, side, hemHalf);
    const hemR = addv(hem, side, -hemHalf);
    const tank =
      `M ${r2(shL.x)} ${r2(shL.y)}` +
      ` Q ${r2(waistL.x)} ${r2(waistL.y)} ${r2(hemL.x)} ${r2(hemL.y)}` +
      ` L ${r2(hemR.x)} ${r2(hemR.y)}` +
      ` Q ${r2(waistR.x)} ${r2(waistR.y)} ${r2(shR.x)} ${r2(shR.y)} Z`;

    // Celana pendek: blok panggul (dari sedikit di atas pinggul sampai garis
    // pinggul) + tumpang tindih ke paha atas yang digambar per kaki.
    const shortsTop = lerpV(mSh, mHip, 0.8);
    const stHalf = waistHalf * 1.06;
    const stL = addv(shortsTop, side, stHalf);
    const stR = addv(shortsTop, side, -stHalf);
    const shorts =
      `M ${r2(stL.x)} ${r2(stL.y)}` +
      ` L ${r2(stR.x)} ${r2(stR.y)}` +
      ` L ${r2(hpR.x)} ${r2(hpR.y)}` +
      ` L ${r2(hpL.x)} ${r2(hpL.y)} Z`;

    const headDir = norm(sub(s.head, s.neck));
    const headRot = angleOf(headDir) + 90;

    const stance = Math.abs(s.footL.x - s.footR.x);

    return { torso, tank, shorts, headRot, stance, shL, shR };
  }, [s]);

  const leg = (hip: V, knee: V, foot: V, near: boolean) => (
    <>
      <Limb
        a={hip}
        b={knee}
        w={near ? 9.6 : 8.8}
        fill={near ? SKIN : SKIN_SHADE}
        edge={near ? SKIN_EDGE : SHORTS_EDGE}
      />
      {/* pipa celana menutup paha atas */}
      <Line
        x1={hip.x}
        y1={hip.y}
        x2={lerpV(hip, knee, 0.46).x}
        y2={lerpV(hip, knee, 0.46).y}
        stroke={near ? SHORTS : SHORTS_EDGE}
        strokeWidth={near ? 11.6 : 10.6}
        strokeLinecap="round"
      />
      <Limb
        a={knee}
        b={foot}
        w={near ? 7 : 6.4}
        fill={near ? SKIN : SKIN_SHADE}
        edge={near ? SKIN_EDGE : SHORTS_EDGE}
      />
      <Shoe ankle={foot} knee={knee} />
    </>
  );

  const arm = (shoulder: V, elbow: V, hand: V, near: boolean) => (
    <>
      {/* Bahu bulat menyatukan lengan dengan badan — tanpa ini lengan terlihat
          menempel begitu saja di tepi torso. */}
      <Circle
        cx={shoulder.x}
        cy={shoulder.y}
        r={near ? 4.4 : 4}
        fill={near ? SKIN : SKIN_SHADE}
        stroke={near ? SKIN_EDGE : SHORTS_EDGE}
        strokeWidth={0.7}
      />
      <Limb
        a={shoulder}
        b={elbow}
        w={near ? 6.6 : 6}
        fill={near ? SKIN : SKIN_SHADE}
        edge={near ? SKIN_EDGE : SHORTS_EDGE}
      />
      <Limb
        a={elbow}
        b={hand}
        w={near ? 5.4 : 5}
        fill={near ? SKIN : SKIN_SHADE}
        edge={near ? SKIN_EDGE : SHORTS_EDGE}
      />
      <Hand at={hand} />
    </>
  );

  if (lottie) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={exercise.name.en}
        style={{ width: size, height: size }}
      >
        <LottieView
          source={lottie}
          autoPlay={playing && !reduceMotion}
          loop={playing && !reduceMotion}
          // Reduce Motion aktif: frame diam, informasi gerakan tetap tersampaikan.
          progress={playing && !reduceMotion ? undefined : 0.5}
          resizeMode="contain"
          style={{ width: size, height: size }}
        />
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={exercise.name.en}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
        <Defs>
          <LinearGradient id="torsoSkin" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={SKIN} />
            <Stop offset="1" stopColor={SKIN_SHADE} />
          </LinearGradient>
          <LinearGradient id="tankFill" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={TANK} />
            <Stop offset="1" stopColor={TANK_EDGE} />
          </LinearGradient>
          <LinearGradient id="floorFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#EFD36A" stopOpacity="0.10" />
            <Stop offset="1" stopColor="#EFD36A" stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="dropShadow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#000000" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Lantai + bayangan jatuh: acuan tinggi supaya naik-turun gerakan terbaca. */}
        <Line x1="6" y1="150" x2="94" y2="150" stroke="#EFD36A" strokeOpacity="0.22" strokeWidth="0.8" />
        <Ellipse
          cx={mid(s.footL, s.footR).x}
          cy={151}
          rx={Math.max(16, body.stance * 0.7 + 14)}
          ry={4.4}
          fill="url(#dropShadow)"
        />

        {/* Sisi jauh — lebih redup & lebih gelap supaya tubuh terasa punya tebal. */}
        <G opacity={FAR}>
          {leg(s.hipL, s.kneeL, s.footL, false)}
          {arm(s.shoulderL, s.elbowL, s.handL, false)}
        </G>

        {/* Batang tubuh */}
        <Path d={body.torso} fill="url(#torsoSkin)" stroke={SKIN_EDGE} strokeWidth={0.8} strokeLinejoin="round" />
        <Path d={body.tank} fill="url(#tankFill)" stroke={TANK_EDGE} strokeWidth={0.6} strokeLinejoin="round" />
        <Path d={body.shorts} fill={SHORTS} stroke={SHORTS_EDGE} strokeWidth={0.6} strokeLinejoin="round" />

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
                fillOpacity={0.16 * intensity}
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
                fillOpacity={0.34 * intensity}
              />
            );
          })}

        {/* Sisi dekat */}
        {leg(s.hipR, s.kneeR, s.footR, true)}

        {/* Leher, kepala, rambut */}
        <Limb a={s.neck} b={mid(s.shoulderL, s.shoulderR)} w={6} />
        <G transform={`translate(${r2(s.head.x)} ${r2(s.head.y)}) rotate(${r2(body.headRot)})`}>
          <Ellipse cx={0} cy={0} rx={7} ry={8.2} fill={SKIN} stroke={SKIN_EDGE} strokeWidth={0.8} />
          <Circle cx={6.3} cy={1.6} r={1.5} fill={SKIN_SHADE} />
          <Path
            d="M -7 -0.6 C -7.6 -8.6 -3.2 -11.2 0 -11.2 C 3.6 -11.2 7.6 -8.4 7 -0.6 C 5.8 -5.6 4 -6.8 0.4 -6.8 C -3.4 -6.8 -5.7 -5.2 -7 -0.6 Z"
            fill={HAIR}
          />
        </G>

        {/* Lengan dekat digambar paling depan supaya melintas di atas dada. */}
        {arm(s.shoulderR, s.elbowR, s.handR, true)}
      </Svg>
    </View>
  );
}
