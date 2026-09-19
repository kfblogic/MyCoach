// lib/health/healthOptions.ts
// Pilihan chip + bentuk data Health Assessment (mengikuti Figma). Dipakai
// bareng oleh wizard trainer (components/trainer/session/CustomerHealthModal, 5 step)
// dan wizard customer (app/customer/health-assessment, 4 step tanpa Physical).
// Semua tersimpan di tabel customer_health_profiles.

export const GOAL_OPTIONS = [
  "Weight Loss", "Muscle Gain", "Improve Strength", "Improve Endurance",
  "Improve Flexibility", "General Fitness", "Body Recomposition", "Rehabilitation", "Other",
];
/**
 * Pilihan Primary Goal versi customer (Figma_Customer/Profile/Goals Setting-1.png).
 * Sengaja beda kalimat dari GOAL_OPTIONS di atas — GOAL_OPTIONS dipakai trainer saat
 * mengisi assessment (istilah klinis singkat), daftar ini yang dilihat customer.
 * Keduanya menulis ke kolom yang sama (goals_data.primaryGoal).
 */
// Ikon sengaja memakai glyph polos (bukan badge kategori seperti fitness/yoga yang
// sudah membawa lingkaran berwarna sendiri) supaya barisnya seragam seperti Figma.
export const PRIMARY_GOAL_OPTIONS = [
  { label: "Lose Weight", icon: "body-scale" },
  { label: "Build Muscle", icon: "training" },
  { label: "Improve Overall Health", icon: "health" },
  { label: "Increase Fitness & Endurance", icon: "run" },
  { label: "Improve Nutrition Habits", icon: "nutrition" },
  { label: "Reduce Stress & Improve Wellness", icon: "flash" },
] as const;

export const MEDICAL_CONDITIONS = ["Diabetes", "Hypertension", "Asthma", "Pain Management", "Heart Disease", "Other"];
export const PREVIOUS_INJURY = ["Knee Injury", "Back Injury", "Other"];
export const FITNESS_EXPERIENCE = ["Beginner", "Intermediate", "Advanced"];
export const ACTIVITY_LEVEL = [
  { label: "Sedentary", desc: "Little or no exercise" },
  { label: "Lightly Active", desc: "Light activity or exercise 1-2 days per week" },
  { label: "Moderately Active", desc: "Regular exercise 3-4 days per week" },
  { label: "Very Active", desc: "Intense exercise or physical activity 5+ days per week" },
];
export const EXERCISE_DURATION = ["<30 min", "30-60 min", "60-90 min", ">90 min"];
export const SLEEP_DURATION = ["<5 hrs", "5-6 hrs", "7-8 hrs", ">8 hrs"];
export const LOW_MED_HIGH = ["Low", "Moderate", "High"];
export const HABIT_FREQ = ["Never", "Occasionally", "Daily"];
export const WATER_INTAKE = ["<1 L/day", "1-2 L/day", ">3 L/day"];
export const POSTURE = [
  "Normal", "Rounded Shoulder", "Forward Head", "Kyphosis", "Lordosis",
  "Scoliosis", "Knee Valgus", "Knee Varus", "Flat Feet", "Others",
];
export const LEVEL_4 = ["Poor", "Fair", "Good", "Excellent"];

export interface GoalsData { primaryGoal: string; secondaryGoal: string; targetWeight: string }
export interface ParqData { medicalConditions: string[]; previousInjury: string[]; medication: boolean | null }
export interface LifestyleData {
  fitnessExperience: string; activityLevel: string; exerciseDuration: string; sleepDuration: string;
  stressLevel: string; smokingHabit: string; alcoholConsumption: string; waterIntake: string;
  dietaryPreference: boolean | null; dietaryPreferenceDetail: string;
}
export interface BodyMeasurementData { height: string; weight: string; bmi: string; waistCircumference: string; bodyFat: string }
export interface PhysicalData {
  posture: string[]; mobility: string; flexibility: string; balance: string; core: string; cardiovascular: string;
  movementLimitation: boolean | null; movementLimitationDetail: string; overallFitnessLevel: string;
}

export const emptyGoals: GoalsData = { primaryGoal: "", secondaryGoal: "", targetWeight: "" };
export const emptyParq: ParqData = { medicalConditions: [], previousInjury: [], medication: null };
export const emptyLifestyle: LifestyleData = {
  fitnessExperience: "", activityLevel: "", exerciseDuration: "", sleepDuration: "",
  stressLevel: "", smokingHabit: "", alcoholConsumption: "", waterIntake: "",
  dietaryPreference: null, dietaryPreferenceDetail: "",
};
export const emptyBody: BodyMeasurementData = { height: "", weight: "", bmi: "", waistCircumference: "", bodyFat: "" };
export const emptyPhysical: PhysicalData = {
  posture: [], mobility: "", flexibility: "", balance: "", core: "", cardiovascular: "",
  movementLimitation: null, movementLimitationDetail: "", overallFitnessLevel: "",
};

/** BMI dari tinggi (cm) & berat (kg); string kosong kalau input belum valid. */
export function computeBmi(height: string, weight: string): string {
  const h = parseFloat(height);
  const w = parseFloat(weight);
  if (!h || !w) return "";
  const m = h / 100;
  const v = w / (m * m);
  return Number.isFinite(v) ? v.toFixed(1) : "";
}
