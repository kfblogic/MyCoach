// lib/workouts/exercises.ts
// Pustaka latihan rumahan yang digambar & digerakkan sendiri oleh aplikasi —
// bukan file video yang diunggah. Tiap gerakan dinyatakan sebagai fungsi pose:
// diberi fase t (0..1) menghasilkan posisi sendi, sehingga animasinya mulus di
// resolusi apa pun, ukurannya nol byte, dan tidak perlu jaringan.
//
// Sistem koordinat: 100x160 satuan, sumbu y ke bawah, pinggul di sekitar (50,84).

export type Joint = { x: number; y: number };

export type Pose = {
  head: Joint;
  neck: Joint;
  shoulderL: Joint;
  shoulderR: Joint;
  elbowL: Joint;
  elbowR: Joint;
  handL: Joint;
  handR: Joint;
  hip: Joint;
  hipL: Joint;
  hipR: Joint;
  kneeL: Joint;
  kneeR: Joint;
  footL: Joint;
  footR: Joint;
};

/** Kelompok otot yang bisa disorot di peta tubuh. */
export type MuscleId =
  | "chest"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "abs"
  | "obliques"
  | "back"
  | "glutes"
  | "quads"
  | "hamstrings"
  | "calves";

export const MUSCLE_LABEL: Record<MuscleId, { en: string; id: string }> = {
  chest: { en: "Chest", id: "Dada" },
  shoulders: { en: "Shoulders", id: "Bahu" },
  biceps: { en: "Biceps", id: "Bisep" },
  triceps: { en: "Triceps", id: "Trisep" },
  abs: { en: "Abs", id: "Perut" },
  obliques: { en: "Obliques", id: "Perut Samping" },
  back: { en: "Back", id: "Punggung" },
  glutes: { en: "Glutes", id: "Bokong" },
  quads: { en: "Quads", id: "Paha Depan" },
  hamstrings: { en: "Hamstrings", id: "Paha Belakang" },
  calves: { en: "Calves", id: "Betis" },
};

export type Exercise = {
  id: string;
  name: { en: string; id: string };
  /** Otot utama (disorot penuh) dan pendukung (disorot redup). */
  primary: MuscleId[];
  secondary: MuscleId[];
  level: "beginner" | "intermediate" | "advanced";
  /** Detik per repetisi — dipakai untuk kecepatan animasi & estimasi durasi. */
  tempoMs: number;
  reps: number;
  /** Instruksi singkat, ditampilkan berurutan di bawah animasi. */
  steps: { en: string; id: string }[];
  /** Kesalahan umum, supaya latihan mandiri tetap aman. */
  tips: { en: string; id: string }[];
  pose: (t: number) => Pose;
};

// ── helper ───────────────────────────────────────────────────────────────────
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0→1→0 halus; dipakai supaya gerak turun-naik tidak patah di titik balik. */
const wave = (t: number) => (1 - Math.cos(t * Math.PI * 2)) / 2;
const p = (x: number, y: number): Joint => ({ x, y });

/**
 * Pose berdiri netral. Tiap latihan memodifikasi bagian yang bergerak saja,
 * jadi proporsi tubuhnya tetap konsisten antar gerakan.
 */
function standing(): Pose {
  return {
    head: p(50, 18),
    neck: p(50, 30),
    shoulderL: p(36, 36),
    shoulderR: p(64, 36),
    elbowL: p(31, 56),
    elbowR: p(69, 56),
    handL: p(29, 74),
    handR: p(71, 74),
    hip: p(50, 82),
    hipL: p(42, 84),
    hipR: p(58, 84),
    kneeL: p(43, 112),
    kneeR: p(57, 112),
    footL: p(42, 140),
    footR: p(58, 140),
  };
}

function shift(pose: Pose, dx: number, dy: number): Pose {
  const out = {} as Pose;
  (Object.keys(pose) as (keyof Pose)[]).forEach((k) => {
    out[k] = p(pose[k].x + dx, pose[k].y + dy);
  });
  return out;
}

// ── gerakan ──────────────────────────────────────────────────────────────────

/** Squat: pinggul turun-naik, lutut maju, lengan lurus ke depan sebagai penyeimbang. */
function squatPose(t: number): Pose {
  const d = wave(t); // 0 = berdiri, 1 = paling bawah
  const drop = 26 * d;
  const b = standing();
  return {
    ...b,
    head: p(50, b.head.y + drop * 0.9),
    neck: p(50, b.neck.y + drop * 0.9),
    shoulderL: p(lerp(38, 39, d), b.shoulderL.y + drop * 0.9),
    shoulderR: p(lerp(62, 61, d), b.shoulderR.y + drop * 0.9),
    elbowL: p(lerp(33, 44, d), lerp(56, 50, d) + drop * 0.8),
    elbowR: p(lerp(67, 56, d), lerp(56, 50, d) + drop * 0.8),
    handL: p(lerp(31, 56, d), lerp(76, 48, d) + drop * 0.7),
    handR: p(lerp(69, 44, d), lerp(76, 48, d) + drop * 0.7),
    hip: p(50, b.hip.y + drop),
    hipL: p(lerp(43, 41, d), b.hipL.y + drop),
    hipR: p(lerp(57, 59, d), b.hipR.y + drop),
    kneeL: p(lerp(42, 36, d), lerp(116, 112, d)),
    kneeR: p(lerp(58, 64, d), lerp(116, 112, d)),
  };
}

/** Push-up: tubuh horizontal, siku menekuk, dada turun mendekati lantai. */
function pushUpPose(t: number): Pose {
  const d = wave(t);
  const drop = 12 * d;
  // Tubuh diputar 90 derajat: kepala di kiri, kaki di kanan.
  return {
    head: p(20, 74 + drop),
    neck: p(30, 78 + drop),
    shoulderL: p(36, 80 + drop),
    shoulderR: p(36, 84 + drop),
    elbowL: p(lerp(36, 28, d), lerp(102, 96, d)),
    elbowR: p(lerp(38, 30, d), lerp(104, 98, d)),
    handL: p(36, 122),
    handR: p(38, 124),
    hip: p(64, 86 + drop * 0.5),
    hipL: p(64, 84 + drop * 0.5),
    hipR: p(64, 90 + drop * 0.5),
    kneeL: p(80, 90),
    kneeR: p(80, 96),
    footL: p(94, 96),
    footR: p(94, 102),
  };
}

/** Jumping jack: lengan naik-turun membuka, kaki melebar bersamaan. */
function jumpingJackPose(t: number): Pose {
  const d = wave(t);
  const b = standing();
  const lift = -4 * d;
  return {
    ...shift(b, 0, lift),
    elbowL: p(lerp(33, 24, d), lerp(56, 26, d) + lift),
    elbowR: p(lerp(67, 76, d), lerp(56, 26, d) + lift),
    handL: p(lerp(31, 30, d), lerp(76, 8, d) + lift),
    handR: p(lerp(69, 70, d), lerp(76, 8, d) + lift),
    kneeL: p(lerp(42, 32, d), 116 + lift),
    kneeR: p(lerp(58, 68, d), 116 + lift),
    footL: p(lerp(41, 22, d), 148),
    footR: p(lerp(59, 78, d), 148),
  };
}

/** Plank: tahan posisi lurus, hanya naik-turun halus mengikuti napas. */
function plankPose(t: number): Pose {
  const breathe = Math.sin(t * Math.PI * 2) * 1.2;
  return {
    head: p(20, 78 + breathe),
    neck: p(30, 82 + breathe),
    shoulderL: p(36, 84 + breathe),
    shoulderR: p(36, 88 + breathe),
    elbowL: p(34, 108),
    elbowR: p(36, 110),
    handL: p(24, 118),
    handR: p(26, 120),
    hip: p(64, 88 + breathe * 0.6),
    hipL: p(64, 86 + breathe * 0.6),
    hipR: p(64, 92 + breathe * 0.6),
    kneeL: p(80, 92),
    kneeR: p(80, 98),
    footL: p(94, 98),
    footR: p(94, 104),
  };
}

/** Lunge: satu kaki melangkah maju, lutut belakang turun. */
function lungePose(t: number): Pose {
  const d = wave(t);
  const b = standing();
  const drop = 18 * d;
  return {
    ...b,
    head: p(50, b.head.y + drop * 0.8),
    neck: p(50, b.neck.y + drop * 0.8),
    shoulderL: p(38, b.shoulderL.y + drop * 0.8),
    shoulderR: p(62, b.shoulderR.y + drop * 0.8),
    elbowL: p(34, 56 + drop * 0.8),
    elbowR: p(66, 56 + drop * 0.8),
    handL: p(33, 76 + drop * 0.8),
    handR: p(67, 76 + drop * 0.8),
    hip: p(50, b.hip.y + drop),
    hipL: p(45, b.hipL.y + drop),
    hipR: p(55, b.hipR.y + drop),
    kneeL: p(lerp(42, 28, d), lerp(116, 112, d)),
    kneeR: p(lerp(58, 66, d), lerp(116, 124, d)),
    footL: p(lerp(41, 22, d), 148),
    footR: p(lerp(59, 70, d), 148),
  };
}

/** Crunch: berbaring, bahu terangkat menggulung ke arah lutut. */
function crunchPose(t: number): Pose {
  const d = wave(t);
  return {
    head: p(lerp(24, 34, d), lerp(112, 100, d)),
    neck: p(lerp(32, 40, d), lerp(114, 104, d)),
    shoulderL: p(lerp(38, 44, d), lerp(114, 106, d)),
    shoulderR: p(lerp(38, 44, d), lerp(120, 112, d)),
    elbowL: p(lerp(34, 40, d), lerp(104, 96, d)),
    elbowR: p(lerp(34, 40, d), lerp(126, 118, d)),
    handL: p(lerp(28, 38, d), lerp(100, 94, d)),
    handR: p(lerp(28, 38, d), lerp(130, 122, d)),
    hip: p(62, 120),
    hipL: p(62, 116),
    hipR: p(62, 124),
    kneeL: p(80, 104),
    kneeR: p(80, 112),
    footL: p(92, 124),
    footR: p(92, 132),
  };
}

/** Glute bridge: berbaring, pinggul terangkat membentuk garis lurus. */
function glueBridgePose(t: number): Pose {
  const d = wave(t);
  const lift = 14 * d;
  return {
    head: p(22, 122),
    neck: p(32, 122),
    shoulderL: p(38, 118),
    shoulderR: p(38, 126),
    elbowL: p(34, 132),
    elbowR: p(34, 138),
    handL: p(30, 140),
    handR: p(30, 144),
    hip: p(62, 120 - lift),
    hipL: p(62, 116 - lift),
    hipR: p(62, 124 - lift),
    kneeL: p(84, 104),
    kneeR: p(84, 112),
    footL: p(88, 138),
    footR: p(88, 144),
  };
}

/** High knees: lari di tempat, lutut naik bergantian. */
function highKneesPose(t: number): Pose {
  const b = standing();
  const s = Math.sin(t * Math.PI * 2);
  const up = Math.max(0, s);
  const down = Math.max(0, -s);
  return {
    ...b,
    elbowL: p(lerp(33, 36, down), lerp(56, 46, down)),
    elbowR: p(lerp(67, 64, up), lerp(56, 46, up)),
    handL: p(lerp(31, 42, down), lerp(76, 40, down)),
    handR: p(lerp(69, 58, up), lerp(76, 40, up)),
    kneeL: p(lerp(42, 46, up), lerp(116, 92, up)),
    kneeR: p(lerp(58, 54, down), lerp(116, 92, down)),
    footL: p(lerp(41, 40, up), lerp(148, 108, up)),
    footR: p(lerp(59, 60, down), lerp(148, 108, down)),
  };
}

/** Mountain climber: posisi plank, lutut ditarik bergantian ke dada. */
function mountainClimberPose(t: number): Pose {
  const s = Math.sin(t * Math.PI * 2);
  const inL = Math.max(0, s);
  const inR = Math.max(0, -s);
  return {
    head: p(20, 76),
    neck: p(30, 80),
    shoulderL: p(36, 82),
    shoulderR: p(36, 86),
    elbowL: p(36, 102),
    elbowR: p(38, 104),
    handL: p(36, 122),
    handR: p(38, 124),
    hip: p(64, 88),
    hipL: p(64, 86),
    hipR: p(64, 92),
    kneeL: p(lerp(80, 52, inL), lerp(90, 88, inL)),
    kneeR: p(lerp(80, 52, inR), lerp(96, 94, inR)),
    footL: p(lerp(94, 66, inL), lerp(96, 104, inL)),
    footR: p(lerp(94, 66, inR), lerp(102, 110, inR)),
  };
}

export const EXERCISES: Exercise[] = [
  {
    id: "squat",
    name: { en: "Bodyweight Squat", id: "Squat Tanpa Beban" },
    primary: ["quads", "glutes"],
    secondary: ["hamstrings", "abs", "calves"],
    level: "beginner",
    tempoMs: 2600,
    reps: 12,
    steps: [
      { en: "Stand with feet shoulder-width apart.", id: "Berdiri dengan kaki selebar bahu." },
      { en: "Push your hips back and bend your knees.", id: "Dorong pinggul ke belakang, tekuk lutut." },
      { en: "Lower until thighs are parallel to the floor.", id: "Turun sampai paha sejajar lantai." },
      { en: "Drive through your heels to stand back up.", id: "Dorong lewat tumit untuk kembali berdiri." },
    ],
    tips: [
      { en: "Keep your knees tracking over your toes.", id: "Jaga lutut segaris dengan ujung kaki." },
      { en: "Keep your chest up, back neutral.", id: "Dada tetap tegak, punggung netral." },
    ],
    pose: squatPose,
  },
  {
    id: "push-up",
    name: { en: "Push-Up", id: "Push-Up" },
    primary: ["chest", "triceps"],
    secondary: ["shoulders", "abs"],
    level: "intermediate",
    tempoMs: 2600,
    reps: 10,
    steps: [
      { en: "Start in a high plank, hands under shoulders.", id: "Mulai posisi plank tinggi, tangan di bawah bahu." },
      { en: "Lower your chest, elbows about 45°.", id: "Turunkan dada, siku sekitar 45°." },
      { en: "Stop just above the floor.", id: "Berhenti tepat di atas lantai." },
      { en: "Press back up without dropping your hips.", id: "Dorong naik tanpa menjatuhkan pinggul." },
    ],
    tips: [
      { en: "Keep a straight line head to heels.", id: "Jaga garis lurus dari kepala sampai tumit." },
      { en: "Knees down is a valid regression.", id: "Lutut menempel lantai boleh sebagai versi ringan." },
    ],
    pose: pushUpPose,
  },
  {
    id: "jumping-jack",
    name: { en: "Jumping Jack", id: "Jumping Jack" },
    primary: ["calves", "shoulders"],
    secondary: ["quads", "abs"],
    level: "beginner",
    tempoMs: 1400,
    reps: 30,
    steps: [
      { en: "Start standing, arms at your sides.", id: "Mulai berdiri, tangan di sisi badan." },
      { en: "Jump feet out while raising arms overhead.", id: "Lompat buka kaki sambil angkat tangan ke atas." },
      { en: "Jump back to the start position.", id: "Lompat kembali ke posisi awal." },
    ],
    tips: [
      { en: "Land softly on the balls of your feet.", id: "Mendarat lembut dengan ujung telapak kaki." },
    ],
    pose: jumpingJackPose,
  },
  {
    id: "plank",
    name: { en: "Forearm Plank", id: "Plank Siku" },
    primary: ["abs", "obliques"],
    secondary: ["shoulders", "back", "glutes"],
    level: "beginner",
    tempoMs: 4000,
    reps: 3,
    steps: [
      { en: "Rest on forearms, elbows under shoulders.", id: "Bertumpu pada lengan bawah, siku di bawah bahu." },
      { en: "Squeeze glutes and brace your abs.", id: "Kencangkan bokong dan perut." },
      { en: "Hold, breathing steadily.", id: "Tahan sambil bernapas teratur." },
    ],
    tips: [
      { en: "Don't let your hips sag or pike up.", id: "Jangan biarkan pinggul melorot atau terlalu naik." },
    ],
    pose: plankPose,
  },
  {
    id: "lunge",
    name: { en: "Forward Lunge", id: "Lunge ke Depan" },
    primary: ["quads", "glutes"],
    secondary: ["hamstrings", "calves", "abs"],
    level: "intermediate",
    tempoMs: 3000,
    reps: 10,
    steps: [
      { en: "Step one foot forward.", id: "Langkahkan satu kaki ke depan." },
      { en: "Lower until both knees are near 90°.", id: "Turun sampai kedua lutut mendekati 90°." },
      { en: "Push back to standing, then switch legs.", id: "Dorong kembali berdiri, lalu ganti kaki." },
    ],
    tips: [
      { en: "Keep your torso upright.", id: "Jaga badan tetap tegak." },
      { en: "Front knee stays behind your toes.", id: "Lutut depan tetap di belakang ujung kaki." },
    ],
    pose: lungePose,
  },
  {
    id: "crunch",
    name: { en: "Crunch", id: "Crunch" },
    primary: ["abs"],
    secondary: ["obliques"],
    level: "beginner",
    tempoMs: 2400,
    reps: 15,
    steps: [
      { en: "Lie on your back, knees bent.", id: "Berbaring telentang, lutut ditekuk." },
      { en: "Curl your shoulders off the floor.", id: "Gulung bahu terangkat dari lantai." },
      { en: "Lower back down with control.", id: "Turun kembali perlahan terkontrol." },
    ],
    tips: [
      { en: "Don't pull on your neck.", id: "Jangan menarik leher dengan tangan." },
    ],
    pose: crunchPose,
  },
  {
    id: "glute-bridge",
    name: { en: "Glute Bridge", id: "Glute Bridge" },
    primary: ["glutes", "hamstrings"],
    secondary: ["abs", "back"],
    level: "beginner",
    tempoMs: 2800,
    reps: 15,
    steps: [
      { en: "Lie down, knees bent, feet flat.", id: "Berbaring, lutut ditekuk, telapak kaki menapak." },
      { en: "Drive hips up until body is a straight line.", id: "Angkat pinggul sampai badan lurus." },
      { en: "Squeeze at the top, then lower slowly.", id: "Kencangkan di puncak, lalu turun perlahan." },
    ],
    tips: [
      { en: "Push through your heels, not your toes.", id: "Dorong lewat tumit, bukan ujung kaki." },
    ],
    pose: glueBridgePose,
  },
  {
    id: "high-knees",
    name: { en: "High Knees", id: "High Knees" },
    primary: ["quads", "calves"],
    secondary: ["abs", "glutes"],
    level: "intermediate",
    tempoMs: 1200,
    reps: 40,
    steps: [
      { en: "Run in place, driving knees to hip height.", id: "Lari di tempat, angkat lutut setinggi pinggul." },
      { en: "Pump your arms in rhythm.", id: "Ayunkan lengan mengikuti irama." },
    ],
    tips: [
      { en: "Stay on the balls of your feet.", id: "Tetap bertumpu pada ujung telapak kaki." },
    ],
    pose: highKneesPose,
  },
  {
    id: "mountain-climber",
    name: { en: "Mountain Climber", id: "Mountain Climber" },
    primary: ["abs", "shoulders"],
    secondary: ["quads", "chest", "obliques"],
    level: "advanced",
    tempoMs: 1200,
    reps: 30,
    steps: [
      { en: "Start in a high plank.", id: "Mulai dari posisi plank tinggi." },
      { en: "Drive one knee toward your chest.", id: "Tarik satu lutut ke arah dada." },
      { en: "Switch legs quickly, hips low.", id: "Ganti kaki cepat, pinggul tetap rendah." },
    ],
    tips: [
      { en: "Keep shoulders stacked over your wrists.", id: "Bahu tetap di atas pergelangan tangan." },
    ],
    pose: mountainClimberPose,
  },
];

export function getExercise(id?: string | null): Exercise | undefined {
  return EXERCISES.find((e) => e.id === id);
}
