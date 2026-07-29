// CustomerHealthModal.tsx
// Trainer isi Health Assessment customer (Goals, PAR-Q, Lifestyle, Body
// Measurement, Physical) sebelum sesi pertama. Rebuild total mengikuti
// Figma_Trainer/Bookings/Health Assesment.png s/d -5 + Succesful.png
// (5-step wizard chip-based, BUKAN lagi 2-step free-text lama).
// Data disimpan ke tabel customer_health_profiles (goals_data,
// parq_data, lifestyle_data, body_measurement_data, physical_data —
// lihat supabase/migrations/health_assessment_extra_columns.sql).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  ViewfinderCircleIcon,
  HeartIcon,
  BoltIcon,
  IdentificationIcon,
  UserIcon,
  ClipboardDocumentCheckIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { showAppAlert } from "@components/ui/AppAlert";

// ─── Constants ────────────────────────────────────────────────────────────────
const GOLD = "#C79B44";
const GOLD_LIGHT = "#E7CA66";
const BG = "#0D0D0D";
const CARD = "#1A1812";
const CARD2 = "#1F1E1A";
const TEXT = "#F3E8C9";
const TEXT_SUB = "#A89060";
const BORDER = "#2E2A1E";

const STEPS_TOTAL = 5;

// ─── Option lists (Figma) ──────────────────────────────────────────────────────
const GOAL_OPTIONS = [
  "Weight Loss", "Muscle Gain", "Improve Strength", "Improve Endurance",
  "Improve Flexibility", "General Fitness", "Body Recomposition", "Rehabilitation", "Other",
];
const MEDICAL_CONDITIONS = ["Diabetes", "Hypertension", "Asthma", "Pain Management", "Heart Disease", "Other"];
const PREVIOUS_INJURY = ["Knee Injury", "Back Injury", "Other"];
const FITNESS_EXPERIENCE = ["Beginner", "Intermediate", "Advanced"];
const ACTIVITY_LEVEL = [
  { label: "Sedentary", desc: "Little or no exercise" },
  { label: "Lightly Active", desc: "Light activity or exercise 1-2 days per week" },
  { label: "Moderately Active", desc: "Regular exercise 3-4 days per week" },
  { label: "Very Active", desc: "Intense exercise or physical activity 5+ days per week" },
];
const EXERCISE_DURATION = ["<30 min", "30-60 min", "60-90 min", ">90 min"];
const SLEEP_DURATION = ["<5 hrs", "5-6 hrs", "7-8 hrs", ">8 hrs"];
const LOW_MED_HIGH = ["Low", "Moderate", "High"];
const HABIT_FREQ = ["Never", "Occasionally", "Daily"];
const WATER_INTAKE = ["<1 L/day", "1-2 L/day", ">3 L/day"];
const POSTURE = [
  "Normal", "Rounded Shoulder", "Forward Head", "Kyphosis", "Lordosis",
  "Scoliosis", "Knee Valgus", "Knee Varus", "Flat Feet", "Others",
];
const LEVEL_4 = ["Poor", "Fair", "Good", "Excellent"];

// ─── Types ────────────────────────────────────────────────────────────────────
interface GoalsData { primaryGoal: string; secondaryGoal: string; targetWeight: string }
interface ParqData { medicalConditions: string[]; previousInjury: string[]; medication: boolean | null }
interface LifestyleData {
  fitnessExperience: string; activityLevel: string; exerciseDuration: string; sleepDuration: string;
  stressLevel: string; smokingHabit: string; alcoholConsumption: string; waterIntake: string;
  dietaryPreference: boolean | null; dietaryPreferenceDetail: string;
}
interface BodyMeasurementData { height: string; weight: string; bmi: string; waistCircumference: string; bodyFat: string }
interface PhysicalData {
  posture: string[]; mobility: string; flexibility: string; balance: string; core: string; cardiovascular: string;
  movementLimitation: boolean | null; movementLimitationDetail: string; overallFitnessLevel: string;
}

const emptyGoals: GoalsData = { primaryGoal: "", secondaryGoal: "", targetWeight: "" };
const emptyParq: ParqData = { medicalConditions: [], previousInjury: [], medication: null };
const emptyLifestyle: LifestyleData = {
  fitnessExperience: "", activityLevel: "", exerciseDuration: "", sleepDuration: "",
  stressLevel: "", smokingHabit: "", alcoholConsumption: "", waterIntake: "",
  dietaryPreference: null, dietaryPreferenceDetail: "",
};
const emptyBody: BodyMeasurementData = { height: "", weight: "", bmi: "", waistCircumference: "", bodyFat: "" };
const emptyPhysical: PhysicalData = {
  posture: [], mobility: "", flexibility: "", balance: "", core: "", cardiovascular: "",
  movementLimitation: null, movementLimitationDetail: "", overallFitnessLevel: "",
};

interface ProfileRow {
  goals_data?: Partial<GoalsData> | null;
  parq_data?: Partial<ParqData> | null;
  lifestyle_data?: Partial<LifestyleData> | null;
  body_measurement_data?: Partial<BodyMeasurementData> | null;
  physical_data?: Partial<PhysicalData> | null;
  filled_by_trainer_name?: string | null;
  created_at?: string | null;
}

// ─── Small shared UI ────────────────────────────────────────────────────────────
function FieldLabel({ text, multi }: { text: string; multi?: boolean }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={{ color: TEXT, fontSize: 13, fontWeight: "600" }}>{text}</Text>
      {multi && <Text style={{ color: TEXT_SUB, fontSize: 10, marginTop: 2 }}>Multiple selections allowed</Text>}
    </View>
  );
}

function Chip({
  label, subtitle, active, onPress, basis,
}: { label: string; subtitle?: string; active: boolean; onPress: () => void; basis: string }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{
        width: basis as any, borderRadius: 12, borderWidth: 1.5,
        borderColor: active ? GOLD_LIGHT : BORDER,
        backgroundColor: CARD2,
        paddingVertical: subtitle ? 10 : 11, paddingHorizontal: 10,
        alignItems: subtitle ? "flex-start" : "center",
      }}
    >
      <Text style={{ color: active ? GOLD_LIGHT : TEXT_SUB, fontWeight: active ? "700" : "500", fontSize: 12.5 }}>
        {label}
      </Text>
      {subtitle && (
        <Text style={{ color: TEXT_SUB, fontSize: 10, marginTop: 3, lineHeight: 14 }}>{subtitle}</Text>
      )}
    </TouchableOpacity>
  );
}

function ChipGrid({
  options, selected, onToggle, columns = 2,
}: { options: string[] | { label: string; desc: string }[]; selected: string[]; onToggle: (v: string) => void; columns?: number }) {
  const gapPct = 2.5;
  const basis = `${100 / columns - gapPct}%`;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: `${gapPct}%` as any, rowGap: 10 }}>
      {options.map((opt) => {
        const label = typeof opt === "string" ? opt : opt.label;
        const subtitle = typeof opt === "string" ? undefined : opt.desc;
        return (
          <Chip
            key={label}
            label={label}
            subtitle={subtitle}
            active={selected.includes(label)}
            onPress={() => onToggle(label)}
            basis={basis}
          />
        );
      })}
    </View>
  );
}

function SingleChoice({
  options, value, onChange, columns = 2,
}: { options: string[] | { label: string; desc: string }[]; value: string; onChange: (v: string) => void; columns?: number }) {
  return <ChipGrid options={options} selected={value ? [value] : []} onToggle={onChange} columns={columns} />;
}

function MultiChoice({
  options, values, onChange, columns = 2,
}: { options: string[]; values: string[]; onChange: (v: string[]) => void; columns?: number }) {
  const toggle = (v: string) => onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  return <ChipGrid options={options} selected={values} onToggle={toggle} columns={columns} />;
}

function YesNo({ value, onChange }: { value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {(["Yes", "No"] as const).map((label) => {
        const val = label === "Yes";
        const active = value === val;
        return (
          <TouchableOpacity
            key={label}
            onPress={() => onChange(val)}
            style={{
              flex: 1, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5,
              borderColor: active ? GOLD_LIGHT : BORDER, backgroundColor: CARD2, alignItems: "center",
            }}
          >
            <Text style={{ color: active ? GOLD_LIGHT : TEXT_SUB, fontWeight: active ? "700" : "500", fontSize: 12.5 }}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function DetailInput({ value, onChangeText, placeholder }: { value: string; onChangeText: (v: string) => void; placeholder: string }) {
  return (
    <TextInput
      value={value} onChangeText={onChangeText}
      placeholder={placeholder} placeholderTextColor="#5A4E30"
      style={{
        marginTop: 8, backgroundColor: CARD2, borderWidth: 1, borderColor: BORDER, borderRadius: 10,
        padding: 11, color: TEXT, fontSize: 13,
      }}
    />
  );
}

function NumberField({ value, onChangeText, suffix }: { value: string; onChangeText: (v: string) => void; suffix: string }) {
  return (
    <View style={{
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      backgroundColor: CARD2, borderWidth: 1, borderColor: value ? GOLD + "60" : BORDER, borderRadius: 10,
      paddingHorizontal: 12, paddingVertical: 4,
    }}>
      <TextInput
        value={value} onChangeText={onChangeText} keyboardType="decimal-pad"
        placeholder="0" placeholderTextColor="#5A4E30"
        style={{ flex: 1, color: TEXT, fontSize: 14, paddingVertical: 10 }}
      />
      <Text style={{ color: TEXT_SUB, fontSize: 12 }}>{suffix}</Text>
    </View>
  );
}

function DropdownField({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <TouchableOpacity
        onPress={() => setOpen((o) => !o)}
        style={{
          flexDirection: "row", alignItems: "center", justifyContent: "space-between",
          backgroundColor: CARD2, borderWidth: 1, borderColor: value ? GOLD + "60" : BORDER,
          borderRadius: 10, paddingHorizontal: 12, paddingVertical: 13,
        }}
      >
        <Text style={{ color: value ? TEXT : "#5A4E30", fontSize: 13 }}>{value || "Select..."}</Text>
        <ChevronDownIcon size={16} color={GOLD} />
      </TouchableOpacity>
      {open && (
        <View style={{ backgroundColor: CARD2, borderWidth: 1, borderColor: BORDER, borderRadius: 10, marginTop: 4 }}>
          {options.map((opt, i) => (
            <TouchableOpacity
              key={opt}
              onPress={() => { onChange(opt); setOpen(false); }}
              style={{ padding: 12, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: BORDER }}
            >
              <Text style={{ color: opt === value ? GOLD_LIGHT : TEXT, fontSize: 13 }}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
      {icon}
      <Text style={{ color: TEXT, fontWeight: "700", fontSize: 15 }}>{title}</Text>
    </View>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
export interface CustomerHealthModalProps {
  visible: boolean;
  customerId: string;
  customerName: string;
  trainerId: string;
  trainerName: string;
  onClose: () => void;
  onHealthChecked: (hasProfile: boolean) => void;
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function CustomerHealthModal({
  visible, customerId, customerName, trainerId, trainerName, onClose, onHealthChecked,
}: CustomerHealthModalProps) {
  const [checking, setChecking] = useState(false);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [goals, setGoals] = useState<GoalsData>(emptyGoals);
  const [parq, setParq] = useState<ParqData>(emptyParq);
  const [lifestyle, setLifestyle] = useState<LifestyleData>(emptyLifestyle);
  const [body, setBody] = useState<BodyMeasurementData>(emptyBody);
  const [physical, setPhysical] = useState<PhysicalData>(emptyPhysical);
  const [submitting, setSubmitting] = useState(false);

  const bmi = useMemo(() => {
    const h = parseFloat(body.height), w = parseFloat(body.weight);
    if (!h || !w) return "";
    return (w / ((h / 100) ** 2)).toFixed(1);
  }, [body.height, body.weight]);

  useEffect(() => { setBody((p) => ({ ...p, bmi })); }, [bmi]);

  const checkProfile = useCallback(async () => {
    if (!customerId) return;
    setChecking(true);
    try {
      const { data, error } = await supabase
        .from("customer_health_profiles")
        .select("goals_data, parq_data, lifestyle_data, body_measurement_data, physical_data, filled_by_trainer_name, created_at")
        .eq("customer_id", customerId)
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        setHasProfile(false);
        setStep(1);
        return;
      }

      if (data) {
        setProfile(data as ProfileRow);
        setHasProfile(true);
      } else {
        setHasProfile(false);
        setStep(1);
      }
    } finally {
      setChecking(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (visible && hasProfile === null) checkProfile();
    if (!visible) {
      setHasProfile(null);
      setProfile(null);
      setStep(1);
      setGoals(emptyGoals);
      setParq(emptyParq);
      setLifestyle(emptyLifestyle);
      setBody(emptyBody);
      setPhysical(emptyPhysical);
    }
  }, [visible]);

  const alertIncomplete = (msg: string) => showAppAlert({ type: "warning", title: "Belum Lengkap", message: msg });

  const canProceed = (s: number): boolean => {
    if (s === 1) {
      if (!goals.primaryGoal) { alertIncomplete("Pilih Primary Goal dulu."); return false; }
      return true;
    }
    if (s === 2) {
      if (parq.medication == null) { alertIncomplete("Jawab pertanyaan Medication."); return false; }
      return true;
    }
    if (s === 3) {
      const required: (keyof LifestyleData)[] = [
        "fitnessExperience", "activityLevel", "exerciseDuration", "sleepDuration",
        "stressLevel", "smokingHabit", "alcoholConsumption", "waterIntake",
      ];
      for (const k of required) {
        if (!lifestyle[k]) { alertIncomplete("Lengkapi semua pertanyaan Lifestyle."); return false; }
      }
      if (lifestyle.dietaryPreference == null) { alertIncomplete("Jawab pertanyaan Dietary Preference."); return false; }
      return true;
    }
    if (s === 4) {
      if (!body.height || !body.weight) { alertIncomplete("Isi Height & Weight dulu."); return false; }
      return true;
    }
    if (s === 5) {
      const required: (keyof PhysicalData)[] = ["mobility", "flexibility", "balance", "core", "cardiovascular", "overallFitnessLevel"];
      for (const k of required) {
        if (!physical[k]) { alertIncomplete("Lengkapi semua penilaian Physical."); return false; }
      }
      if (physical.movementLimitation == null) { alertIncomplete("Jawab pertanyaan Movement Limitation."); return false; }
      return true;
    }
    return true;
  };

  const goNext = () => {
    if (!canProceed(step)) return;
    if (step === 5) { handleSubmit(); return; }
    setStep((s) => (Math.min(s + 1, 5) as typeof step));
  };
  const goPrev = () => setStep((s) => (Math.max(s - 1, 1) as typeof step));

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const { error } = await supabase.from("customer_health_profiles").upsert({
        customer_id: customerId,
        goals_data: goals,
        parq_data: parq,
        lifestyle_data: lifestyle,
        body_measurement_data: body,
        physical_data: physical,
        filled_by_trainer_id: trainerId,
        filled_by_trainer_name: trainerName,
        updated_at: new Date().toISOString(),
      }, { onConflict: "customer_id" });

      if (error) { showAppAlert({ type: "error", title: "Gagal Menyimpan", message: error.message }); return; }
      setStep(6);
    } catch {
      showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan data health assessment customer." });
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  const NextButton = ({ label }: { label: string }) => (
    <TouchableOpacity onPress={goNext} disabled={submitting} style={{ flex: step === 1 ? 1 : 2 }}>
      <LinearGradient
        colors={submitting ? ["#3A3324", "#2E2820"] : ["#E7CA66", "#C79B44", "#B8860B"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ paddingVertical: 14, borderRadius: 30, alignItems: "center" }}
      >
        <Text style={{ color: "#fff", fontWeight: "bold", fontSize: 14 }}>{submitting ? "MENYIMPAN..." : label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );

  const NavRow = ({ nextLabel }: { nextLabel: string }) => (
    <View style={{ flexDirection: "row", gap: 10, marginTop: 24 }}>
      {step > 1 && (
        <TouchableOpacity
          onPress={goPrev}
          style={{ flex: 1, paddingVertical: 14, borderRadius: 30, alignItems: "center", borderWidth: 1.5, borderColor: GOLD }}
        >
          <Text style={{ color: GOLD_LIGHT, fontWeight: "bold", fontSize: 14 }}>Previous</Text>
        </TouchableOpacity>
      )}
      <NextButton label={nextLabel} />
    </View>
  );

  const formatDate = (d?: string | null) => {
    if (!d) return "-";
    try { return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); }
    catch { return "-"; }
  };
  const validUntil = (d?: string | null) => {
    if (!d) return "-";
    try {
      const dt = new Date(d);
      dt.setMonth(dt.getMonth() + 2);
      return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    } catch { return "-"; }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* Header */}
        <View style={{
          flexDirection: "row", alignItems: "center",
          paddingHorizontal: wp("5%"), paddingTop: hp("5%"), paddingBottom: hp("1.5%"),
          borderBottomWidth: 1, borderBottomColor: BORDER,
        }}>
          <TouchableOpacity
            onPress={step === 6 ? onClose : (hasProfile ? onClose : (step > 1 ? goPrev : onClose))}
            style={{ padding: 8, borderRadius: 999, backgroundColor: CARD, borderWidth: 1, borderColor: BORDER }}
          >
            <ArrowLeftIcon size={wp("5%")} color="#D6B24E" />
          </TouchableOpacity>
          <Text style={{ color: TEXT, fontWeight: "bold", fontSize: 17, marginLeft: 14 }}>Health Assessment</Text>
        </View>

        {checking ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <ActivityIndicator color={GOLD_LIGHT} size="large" />
            <Text style={{ color: TEXT_SUB, marginTop: 12, fontSize: 14 }}>Mengecek profil kesehatan customer...</Text>
          </View>
        ) : hasProfile ? (
          // ── Summary view (Health Assesment.png) ──
          <ScrollView contentContainerStyle={{ padding: wp("5%"), paddingBottom: hp("4%") }} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, marginBottom: 18 }}>
              <View style={{ width: "45%" }}>
                <Text style={{ color: TEXT_SUB, fontSize: 11 }}>Valid Until</Text>
                <Text style={{ color: TEXT, fontSize: 13, fontWeight: "600", marginTop: 2 }}>{validUntil(profile?.created_at)}</Text>
              </View>
              <View style={{ width: "45%" }}>
                <Text style={{ color: TEXT_SUB, fontSize: 11 }}>Completed in</Text>
                <Text style={{ color: TEXT, fontSize: 13, fontWeight: "600", marginTop: 2 }}>{formatDate(profile?.created_at)}</Text>
              </View>
              <View style={{ width: "45%" }}>
                <Text style={{ color: TEXT_SUB, fontSize: 11 }}>Assessment for</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: "#2A2110", alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ color: GOLD_LIGHT, fontSize: 10, fontWeight: "700" }}>{customerName[0]?.toUpperCase()}</Text>
                  </View>
                  <Text style={{ color: TEXT, fontSize: 13, fontWeight: "600" }}>{customerName}</Text>
                </View>
              </View>
              <View style={{ width: "45%" }}>
                <Text style={{ color: TEXT_SUB, fontSize: 11 }}>Assessed by</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <UserIcon size={16} color={GOLD} />
                  <Text style={{ color: TEXT, fontSize: 13, fontWeight: "600" }}>{profile?.filled_by_trainer_name || trainerName}</Text>
                </View>
              </View>
            </View>

            {/* Goals */}
            <View style={{ backgroundColor: CARD, borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <SectionHeader icon={<ViewfinderCircleIcon size={17} color={GOLD} />} title="Goals" />
              <SummaryGrid rows={[
                ["Primary Goal", profile?.goals_data?.primaryGoal], ["Secondary Goal", profile?.goals_data?.secondaryGoal],
                ["Target Weight", profile?.goals_data?.targetWeight ? `${profile.goals_data.targetWeight} kg` : undefined],
              ]} />
            </View>

            {/* PAR-Q */}
            <View style={{ backgroundColor: CARD, borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <SectionHeader icon={<HeartIcon size={17} color={GOLD} />} title="Health Screening (PAR-Q)" />
              <SummaryGrid rows={[
                ["Medical Conditions", profile?.parq_data?.medicalConditions?.join(", ")],
                ["Previous Injury", profile?.parq_data?.previousInjury?.join(", ")],
                ["Medication", profile?.parq_data?.medication == null ? undefined : (profile.parq_data.medication ? "Yes" : "No")],
              ]} />
            </View>

            {/* Lifestyle */}
            <View style={{ backgroundColor: CARD, borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <SectionHeader icon={<BoltIcon size={17} color={GOLD} />} title="Lifestyle" />
              <SummaryGrid rows={[
                ["Fitness Experience", profile?.lifestyle_data?.fitnessExperience],
                ["Activity Level", profile?.lifestyle_data?.activityLevel],
                ["Exercise Duration", profile?.lifestyle_data?.exerciseDuration],
                ["Sleep Duration", profile?.lifestyle_data?.sleepDuration],
                ["Stress Level", profile?.lifestyle_data?.stressLevel],
                ["Smoking Habit", profile?.lifestyle_data?.smokingHabit],
                ["Alcohol Consumption", profile?.lifestyle_data?.alcoholConsumption],
                ["Water Intake", profile?.lifestyle_data?.waterIntake],
                ["Dietary Preference", profile?.lifestyle_data?.dietaryPreference
                  ? (profile?.lifestyle_data?.dietaryPreferenceDetail || "Yes") : (profile?.lifestyle_data?.dietaryPreference == null ? undefined : "No")],
              ]} />
            </View>

            {/* Body Measurement */}
            <View style={{ backgroundColor: CARD, borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <SectionHeader icon={<IdentificationIcon size={17} color={GOLD} />} title="Body Measurement" />
              <SummaryGrid rows={[
                ["Height", profile?.body_measurement_data?.height ? `${profile.body_measurement_data.height} cm` : undefined],
                ["Weight", profile?.body_measurement_data?.weight ? `${profile.body_measurement_data.weight} kg` : undefined],
                ["BMI", profile?.body_measurement_data?.bmi],
                ["Waist Circumference", profile?.body_measurement_data?.waistCircumference ? `${profile.body_measurement_data.waistCircumference} cm` : undefined],
                ["Body Fat", profile?.body_measurement_data?.bodyFat ? `${profile.body_measurement_data.bodyFat}%` : undefined],
              ]} />
            </View>

            {/* Physical */}
            <View style={{ backgroundColor: CARD, borderRadius: 14, padding: 14, marginBottom: 20 }}>
              <SectionHeader icon={<UserIcon size={17} color={GOLD} />} title="Physical" />
              <SummaryGrid rows={[
                ["Posture", profile?.physical_data?.posture?.join(", ")],
                ["Mobility", profile?.physical_data?.mobility], ["Flexibility", profile?.physical_data?.flexibility],
                ["Balance", profile?.physical_data?.balance], ["Core", profile?.physical_data?.core],
                ["Cardiovascular", profile?.physical_data?.cardiovascular],
                ["Movement Limitation", profile?.physical_data?.movementLimitation
                  ? (profile?.physical_data?.movementLimitationDetail || "Yes") : (profile?.physical_data?.movementLimitation == null ? undefined : "No")],
                ["Overall Fitness Level", profile?.physical_data?.overallFitnessLevel],
              ]} />
            </View>

            <TouchableOpacity onPress={() => onHealthChecked(true)}>
              <LinearGradient
                colors={["#E7CA66", "#C79B44", "#B8860B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ paddingVertical: 14, borderRadius: 30, alignItems: "center" }}
              >
                <Text style={{ color: "#fff", fontWeight: "bold", fontSize: 14 }}>LANJUTKAN START PELATIHAN</Text>
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        ) : step === 6 ? (
          // ── Success screen ──
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 32 }}>
            <View style={{
              width: 72, height: 72, borderRadius: 18, backgroundColor: "#2A2110",
              alignItems: "center", justifyContent: "center", marginBottom: 20,
            }}>
              <ClipboardDocumentCheckIcon size={34} color={GOLD_LIGHT} />
            </View>
            <Text style={{ color: TEXT, fontSize: 18, fontWeight: "bold", textAlign: "center", letterSpacing: 0.5 }}>
              HEALTH ASSESSMENT COMPLETED
            </Text>
            <Text style={{ color: TEXT_SUB, textAlign: "center", marginTop: 10, fontSize: 13, lineHeight: 20 }}>
              All assessment information has been saved successfully. You can now continue with the training session.
            </Text>
            <TouchableOpacity onPress={() => onHealthChecked(true)} style={{ marginTop: 28, alignSelf: "stretch" }}>
              <LinearGradient
                colors={["#E7CA66", "#C79B44", "#B8860B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ paddingVertical: 14, borderRadius: 30, alignItems: "center" }}
              >
                <Text style={{ color: "#fff", fontWeight: "bold", fontSize: 14 }}>Continue</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          // ── Wizard steps 1-5 ──
          <ScrollView contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingBottom: hp("4%"), paddingTop: 8 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Intro banner */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 }}>
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: GOLD_LIGHT, alignItems: "center", justifyContent: "center" }}>
                <ClipboardDocumentCheckIcon size={22} color="#1A1400" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: TEXT, fontWeight: "800", fontSize: 15, letterSpacing: 0.5 }}>HEALTH ASSESSMENT</Text>
                <Text style={{ color: TEXT_SUB, fontSize: 11, lineHeight: 15, marginTop: 2 }}>
                  Some information has been pre-filled from the member's profile. Please review the details with the member and update them if necessary.
                </Text>
              </View>
            </View>

            {/* Progress bar */}
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 22 }}>
              {Array.from({ length: STEPS_TOTAL }, (_, i) => i + 1).map((s) => (
                <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: s <= step ? GOLD_LIGHT : BORDER }} />
              ))}
            </View>

            {/* Step 1: Goals */}
            {step === 1 && (
              <>
                <SectionHeader icon={<ViewfinderCircleIcon size={17} color={TEXT_SUB} />} title="Goals" />
                <View style={{ gap: 18 }}>
                  <View><FieldLabel text="Primary Goal" /><DropdownField value={goals.primaryGoal} onChange={(v) => setGoals((p) => ({ ...p, primaryGoal: v }))} options={GOAL_OPTIONS} /></View>
                  <View><FieldLabel text="Secondary Goal" /><DropdownField value={goals.secondaryGoal} onChange={(v) => setGoals((p) => ({ ...p, secondaryGoal: v }))} options={GOAL_OPTIONS} /></View>
                  <View><FieldLabel text="Target Weight" /><NumberField value={goals.targetWeight} onChangeText={(v) => setGoals((p) => ({ ...p, targetWeight: v }))} suffix="kg" /></View>
                </View>
                <NavRow nextLabel="Next" />
              </>
            )}

            {/* Step 2: PAR-Q */}
            {step === 2 && (
              <>
                <SectionHeader icon={<HeartIcon size={17} color={TEXT_SUB} />} title="Health Screening (PAR-Q)" />
                <View style={{ gap: 20 }}>
                  <View><FieldLabel text="Medical Conditions" multi /><MultiChoice options={MEDICAL_CONDITIONS} values={parq.medicalConditions} onChange={(v) => setParq((p) => ({ ...p, medicalConditions: v }))} /></View>
                  <View><FieldLabel text="Previous Injury" multi /><MultiChoice options={PREVIOUS_INJURY} values={parq.previousInjury} onChange={(v) => setParq((p) => ({ ...p, previousInjury: v }))} /></View>
                  <View><FieldLabel text="Medication" /><YesNo value={parq.medication} onChange={(v) => setParq((p) => ({ ...p, medication: v }))} /></View>
                </View>
                <NavRow nextLabel="Next" />
              </>
            )}

            {/* Step 3: Lifestyle */}
            {step === 3 && (
              <>
                <SectionHeader icon={<BoltIcon size={17} color={TEXT_SUB} />} title="Lifestyle" />
                <View style={{ gap: 20 }}>
                  <View><FieldLabel text="Fitness Experience" /><SingleChoice options={FITNESS_EXPERIENCE} value={lifestyle.fitnessExperience} onChange={(v) => setLifestyle((p) => ({ ...p, fitnessExperience: v }))} columns={3} /></View>
                  <View><FieldLabel text="Activity Level" /><SingleChoice options={ACTIVITY_LEVEL} value={lifestyle.activityLevel} onChange={(v) => setLifestyle((p) => ({ ...p, activityLevel: v }))} columns={2} /></View>
                  <View><FieldLabel text="Exercise Duration" /><SingleChoice options={EXERCISE_DURATION} value={lifestyle.exerciseDuration} onChange={(v) => setLifestyle((p) => ({ ...p, exerciseDuration: v }))} columns={4} /></View>
                  <View><FieldLabel text="Sleep Duration" /><SingleChoice options={SLEEP_DURATION} value={lifestyle.sleepDuration} onChange={(v) => setLifestyle((p) => ({ ...p, sleepDuration: v }))} columns={4} /></View>
                  <View><FieldLabel text="Stress Level" /><SingleChoice options={LOW_MED_HIGH} value={lifestyle.stressLevel} onChange={(v) => setLifestyle((p) => ({ ...p, stressLevel: v }))} columns={3} /></View>
                  <View><FieldLabel text="Smoking Habit" /><SingleChoice options={HABIT_FREQ} value={lifestyle.smokingHabit} onChange={(v) => setLifestyle((p) => ({ ...p, smokingHabit: v }))} columns={3} /></View>
                  <View><FieldLabel text="Alcohol Consumption" /><SingleChoice options={HABIT_FREQ} value={lifestyle.alcoholConsumption} onChange={(v) => setLifestyle((p) => ({ ...p, alcoholConsumption: v }))} columns={3} /></View>
                  <View><FieldLabel text="Water Intake" /><SingleChoice options={WATER_INTAKE} value={lifestyle.waterIntake} onChange={(v) => setLifestyle((p) => ({ ...p, waterIntake: v }))} columns={3} /></View>
                  <View>
                    <FieldLabel text="Dietary Preference" />
                    <YesNo value={lifestyle.dietaryPreference} onChange={(v) => setLifestyle((p) => ({ ...p, dietaryPreference: v }))} />
                    {lifestyle.dietaryPreference === true && (
                      <DetailInput value={lifestyle.dietaryPreferenceDetail} onChangeText={(v) => setLifestyle((p) => ({ ...p, dietaryPreferenceDetail: v }))} placeholder="Contoh: Vegan, Keto..." />
                    )}
                  </View>
                </View>
                <NavRow nextLabel="Next" />
              </>
            )}

            {/* Step 4: Body Measurement */}
            {step === 4 && (
              <>
                <SectionHeader icon={<IdentificationIcon size={17} color={TEXT_SUB} />} title="Body Measurement" />
                <View style={{ gap: 18 }}>
                  <View><FieldLabel text="Height" /><NumberField value={body.height} onChangeText={(v) => setBody((p) => ({ ...p, height: v }))} suffix="cm" /></View>
                  <View><FieldLabel text="Weight" /><NumberField value={body.weight} onChangeText={(v) => setBody((p) => ({ ...p, weight: v }))} suffix="kg" /></View>
                  <View>
                    <Text style={{ color: TEXT_SUB, fontSize: 11 }}>BMI</Text>
                    <Text style={{ color: GOLD_LIGHT, fontSize: 22, fontWeight: "800", marginTop: 4 }}>{bmi || "-"}</Text>
                  </View>
                  <View><FieldLabel text="Waist Circumference" /><NumberField value={body.waistCircumference} onChangeText={(v) => setBody((p) => ({ ...p, waistCircumference: v }))} suffix="cm" /></View>
                  <View><FieldLabel text="Body Fat" /><NumberField value={body.bodyFat} onChangeText={(v) => setBody((p) => ({ ...p, bodyFat: v }))} suffix="%" /></View>
                </View>
                <NavRow nextLabel="Next" />
              </>
            )}

            {/* Step 5: Physical */}
            {step === 5 && (
              <>
                <SectionHeader icon={<UserIcon size={17} color={TEXT_SUB} />} title="Physical" />
                <View style={{ gap: 20 }}>
                  <View><FieldLabel text="Posture" multi /><MultiChoice options={POSTURE} values={physical.posture} onChange={(v) => setPhysical((p) => ({ ...p, posture: v }))} /></View>
                  <View><FieldLabel text="Mobility" /><SingleChoice options={LEVEL_4} value={physical.mobility} onChange={(v) => setPhysical((p) => ({ ...p, mobility: v }))} columns={4} /></View>
                  <View><FieldLabel text="Flexibility" /><SingleChoice options={LEVEL_4} value={physical.flexibility} onChange={(v) => setPhysical((p) => ({ ...p, flexibility: v }))} columns={4} /></View>
                  <View><FieldLabel text="Balance" /><SingleChoice options={LEVEL_4} value={physical.balance} onChange={(v) => setPhysical((p) => ({ ...p, balance: v }))} columns={4} /></View>
                  <View><FieldLabel text="Core" /><SingleChoice options={LEVEL_4} value={physical.core} onChange={(v) => setPhysical((p) => ({ ...p, core: v }))} columns={4} /></View>
                  <View><FieldLabel text="Cardiovascular" /><SingleChoice options={LEVEL_4} value={physical.cardiovascular} onChange={(v) => setPhysical((p) => ({ ...p, cardiovascular: v }))} columns={4} /></View>
                  <View>
                    <FieldLabel text="Movement Limitation" />
                    <YesNo value={physical.movementLimitation} onChange={(v) => setPhysical((p) => ({ ...p, movementLimitation: v }))} />
                    {physical.movementLimitation === true && (
                      <DetailInput value={physical.movementLimitationDetail} onChangeText={(v) => setPhysical((p) => ({ ...p, movementLimitationDetail: v }))} placeholder="Contoh: Shoulder, Back, Hip, Knee" />
                    )}
                  </View>
                  <View><FieldLabel text="Overall Fitness Level" /><SingleChoice options={FITNESS_EXPERIENCE} value={physical.overallFitnessLevel} onChange={(v) => setPhysical((p) => ({ ...p, overallFitnessLevel: v }))} columns={3} /></View>
                </View>
                <NavRow nextLabel={submitting ? "MENYIMPAN..." : "Submit"} />
              </>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

function SummaryGrid({ rows }: { rows: [string, string | undefined][] }) {
  const filled = rows.filter(([, v]) => !!v);
  if (!filled.length) return <Text style={{ color: TEXT_SUB, fontSize: 12 }}>Tidak ada data.</Text>;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
      {filled.map(([label, value]) => (
        <View key={label} style={{ width: "45%" }}>
          <Text style={{ color: TEXT_SUB, fontSize: 10 }}>{label}</Text>
          <Text style={{ color: TEXT, fontSize: 12.5, fontWeight: "600", marginTop: 2 }}>{value}</Text>
        </View>
      ))}
    </View>
  );
}
