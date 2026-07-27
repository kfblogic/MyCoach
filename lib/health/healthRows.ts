// lib/health/healthRows.ts
// Shared row-builder helpers for customer_health_profiles (Fase 5 shape:
// goals_data/parq_data/lifestyle_data/body_measurement_data/physical_data).
// Dipakai app/customer/health-document/index.tsx (customer view) &
// app/trainer/customer-health/[customerId].tsx (trainer view) — sebelumnya
// duplikat & trainer view masih baca shape lama (array {question,answer}),
// jadi crash sejak Fase 5 (0 baris data lama saat migration).

export type HealthRow = { label: string; value: string; risk?: boolean };

export type GoalsData = { primaryGoal?: string; secondaryGoal?: string; targetWeight?: string };
export type ParqData = { medicalConditions?: string[]; previousInjury?: string[]; medication?: boolean | null };
export type LifestyleData = {
  fitnessExperience?: string; activityLevel?: string; exerciseDuration?: string; sleepDuration?: string;
  stressLevel?: string; smokingHabit?: string; alcoholConsumption?: string; waterIntake?: string;
  dietaryPreference?: boolean | null; dietaryPreferenceDetail?: string;
};
export type BodyMeasurementData = { height?: string; weight?: string; bmi?: string; waistCircumference?: string; bodyFat?: string };
export type PhysicalData = {
  posture?: string[]; mobility?: string; flexibility?: string; balance?: string; core?: string; cardiovascular?: string;
  movementLimitation?: boolean | null; movementLimitationDetail?: string; overallFitnessLevel?: string;
};
export type HealthProfile = {
  goals_data?: GoalsData | null;
  parq_data?: ParqData | null;
  lifestyle_data?: LifestyleData | null;
  body_measurement_data?: BodyMeasurementData | null;
  physical_data?: PhysicalData | null;
  filled_by_trainer_name?: string | null;
  updated_at?: string | null;
};

export const goalsRows = (d?: GoalsData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  if (d.primaryGoal) rows.push({ label: "Primary Goal", value: d.primaryGoal });
  if (d.secondaryGoal) rows.push({ label: "Secondary Goal", value: d.secondaryGoal });
  if (d.targetWeight) rows.push({ label: "Target Weight", value: `${d.targetWeight} kg` });
  return rows;
};

export const parqRows = (d?: ParqData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  if (d.medicalConditions?.length) rows.push({ label: "Medical Conditions", value: d.medicalConditions.join(", "), risk: true });
  if (d.previousInjury?.length) rows.push({ label: "Previous Injury", value: d.previousInjury.join(", "), risk: true });
  if (d.medication != null) rows.push({ label: "Medication", value: d.medication ? "Yes" : "No", risk: d.medication });
  return rows;
};

export const lifestyleRows = (d?: LifestyleData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  const map: [string, string | undefined][] = [
    ["Fitness Experience", d.fitnessExperience], ["Activity Level", d.activityLevel],
    ["Exercise Duration", d.exerciseDuration], ["Sleep Duration", d.sleepDuration],
    ["Stress Level", d.stressLevel], ["Smoking Habit", d.smokingHabit],
    ["Alcohol Consumption", d.alcoholConsumption], ["Water Intake", d.waterIntake],
  ];
  map.forEach(([label, value]) => { if (value) rows.push({ label, value }); });
  if (d.dietaryPreference != null) {
    rows.push({ label: "Dietary Preference", value: d.dietaryPreference ? (d.dietaryPreferenceDetail || "Yes") : "No" });
  }
  return rows;
};

export const bodyRows = (d?: BodyMeasurementData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  if (d.height) rows.push({ label: "Height", value: `${d.height} cm` });
  if (d.weight) rows.push({ label: "Weight", value: `${d.weight} kg` });
  if (d.bmi) rows.push({ label: "BMI", value: d.bmi });
  if (d.waistCircumference) rows.push({ label: "Waist Circumference", value: `${d.waistCircumference} cm` });
  if (d.bodyFat) rows.push({ label: "Body Fat", value: `${d.bodyFat}%` });
  return rows;
};

export const physicalRows = (d?: PhysicalData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  if (d.posture?.length) rows.push({ label: "Posture", value: d.posture.join(", ") });
  const map: [string, string | undefined][] = [
    ["Mobility", d.mobility], ["Flexibility", d.flexibility], ["Balance", d.balance],
    ["Core", d.core], ["Cardiovascular", d.cardiovascular], ["Overall Fitness Level", d.overallFitnessLevel],
  ];
  map.forEach(([label, value]) => { if (value) rows.push({ label, value }); });
  if (d.movementLimitation != null) {
    rows.push({ label: "Movement Limitation", value: d.movementLimitation ? (d.movementLimitationDetail || "Yes") : "No", risk: d.movementLimitation });
  }
  return rows;
};

export const formatHealthDate = (date?: string | null): string => {
  if (!date) return "-";
  try {
    return new Date(date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return date;
  }
};
