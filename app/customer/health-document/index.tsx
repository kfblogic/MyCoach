// app/customer/health-document/index.tsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import { useFocusEffect } from "expo-router";
import {
  HeartIcon, ClipboardDocumentListIcon, ExclamationTriangleIcon, CheckCircleIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";

type HealthRow = { label: string; value: string; risk?: boolean };
type GoalsData = { primaryGoal?: string; secondaryGoal?: string; targetWeight?: string };
type ParqData = { medicalConditions?: string[]; previousInjury?: string[]; medication?: boolean | null };
type LifestyleData = {
  fitnessExperience?: string; activityLevel?: string; exerciseDuration?: string; sleepDuration?: string;
  stressLevel?: string; smokingHabit?: string; alcoholConsumption?: string; waterIntake?: string;
  dietaryPreference?: boolean | null; dietaryPreferenceDetail?: string;
};
type BodyMeasurementData = { height?: string; weight?: string; bmi?: string; waistCircumference?: string; bodyFat?: string };
type PhysicalData = {
  posture?: string[]; mobility?: string; flexibility?: string; balance?: string; core?: string; cardiovascular?: string;
  movementLimitation?: boolean | null; movementLimitationDetail?: string; overallFitnessLevel?: string;
};
type HealthProfile = {
  goals_data?: GoalsData | null;
  parq_data?: ParqData | null;
  lifestyle_data?: LifestyleData | null;
  body_measurement_data?: BodyMeasurementData | null;
  physical_data?: PhysicalData | null;
  filled_by_trainer_name?: string | null;
  updated_at?: string | null;
};

const goalsRows = (d?: GoalsData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  if (d.primaryGoal) rows.push({ label: "Primary Goal", value: d.primaryGoal });
  if (d.secondaryGoal) rows.push({ label: "Secondary Goal", value: d.secondaryGoal });
  if (d.targetWeight) rows.push({ label: "Target Weight", value: `${d.targetWeight} kg` });
  return rows;
};

const parqRows = (d?: ParqData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  if (d.medicalConditions?.length) rows.push({ label: "Medical Conditions", value: d.medicalConditions.join(", "), risk: true });
  if (d.previousInjury?.length) rows.push({ label: "Previous Injury", value: d.previousInjury.join(", "), risk: true });
  if (d.medication != null) rows.push({ label: "Medication", value: d.medication ? "Yes" : "No", risk: d.medication });
  return rows;
};

const lifestyleRows = (d?: LifestyleData | null): HealthRow[] => {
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

const bodyRows = (d?: BodyMeasurementData | null): HealthRow[] => {
  if (!d) return [];
  const rows: HealthRow[] = [];
  if (d.height) rows.push({ label: "Height", value: `${d.height} cm` });
  if (d.weight) rows.push({ label: "Weight", value: `${d.weight} kg` });
  if (d.bmi) rows.push({ label: "BMI", value: d.bmi });
  if (d.waistCircumference) rows.push({ label: "Waist Circumference", value: `${d.waistCircumference} cm` });
  if (d.bodyFat) rows.push({ label: "Body Fat", value: `${d.bodyFat}%` });
  return rows;
};

const physicalRows = (d?: PhysicalData | null): HealthRow[] => {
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

const formatUpdated = (date?: string | null): string => {
  if (!date) return "-";
  try {
    return new Date(date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return date;
  }
};

// Defined outside component — prevents new ref on every parent re-render
const SectionTitle = ({
  icon, title, count, textColor,
}: {
  icon: React.ReactNode; title: string; count: number; textColor: string;
}) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6, marginBottom: 10 }}>
    {icon}
    <Text style={{ color: textColor, fontWeight: "800", fontSize: wp("4%") }}>{title}</Text>
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: "#E7CA6620" }}>
      <Text style={{ color: "#C79B44", fontSize: 11, fontWeight: "700" }}>{count}</Text>
    </View>
  </View>
);

export default function CustomerHealthDocument() {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const [health, setHealth] = useState<HealthProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => { return () => { mountedRef.current = false; }; }, []);

  const load = useCallback(async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) {
        if (mountedRef.current) setHealth(null);
        return;
      }
      const { data, error } = await supabase
        .from("customer_health_profiles")
        .select("goals_data, parq_data, lifestyle_data, body_measurement_data, physical_data, filled_by_trainer_name, updated_at")
        .eq("customer_id", uid)
        .maybeSingle();
      if (error) {
        logErrorToServer({ error, tag: "CustomerHealthDocument:load" });
        return;
      }
      if (mountedRef.current) setHealth((data ?? null) as HealthProfile | null);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const gRows = goalsRows(health?.goals_data);
  const pqRows = parqRows(health?.parq_data);
  const lsRows = lifestyleRows(health?.lifestyle_data);
  const bmRows = bodyRows(health?.body_measurement_data);
  const phRows = physicalRows(health?.physical_data);
  const riskRows = [...pqRows, ...phRows].filter((r) => r.risk);
  const hasData = gRows.length > 0 || pqRows.length > 0 || lsRows.length > 0 || bmRows.length > 0 || phRows.length > 0;

  const cardStyle = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  } as const;

  return (
    <GradientPage>
      <BackHeader title="Dokumen Kesehatan" backTo="back" />

      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color="#E7CA66" />
          <Text style={{ color: colors.subtext, marginTop: 10, fontSize: 12 }}>Memuat dokumen kesehatan...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp("5%"), paddingBottom: hp("5%") }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" />}
        >
          {/* Info meta */}
          <View style={{ marginTop: 6, marginBottom: 14 }}>
            <Text style={{ color: colors.subtext, fontSize: 12, lineHeight: 18 }}>
              Ringkasan Health Assessment Anda (Goals, PAR-Q, Lifestyle, Body Measurement, Physical). Dokumen ini tetap tersedia selama pelatihan berjalan maupun setelah selesai.
            </Text>
            {health?.updated_at && (
              <Text style={{ color: colors.placeholder, fontSize: 11, marginTop: 6 }}>
                Diperbarui: {formatUpdated(health.updated_at)}
                {health?.filled_by_trainer_name ? ` • oleh ${health.filled_by_trainer_name}` : ""}
              </Text>
            )}
          </View>

          {!hasData ? (
            <View style={{ alignItems: "center", padding: 28, borderRadius: 20, borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, backgroundColor: colors.surface }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: isLight ? "#F3F4F6" : "#1A1A1A", borderWidth: 1, borderColor: "#E7CA6640", marginBottom: 12 }}>
                <HeartIcon size={28} color="#E7CA66" />
              </View>
              <Text style={{ color: colors.subtext, fontWeight: "700", fontSize: 14 }}>Belum Ada Dokumen</Text>
              <Text style={{ color: colors.placeholder, fontSize: 12, textAlign: "center", marginTop: 6, lineHeight: 18 }}>
                Dokumen Health Assessment akan muncul setelah Anda atau trainer mengisinya saat sesi pertama.
              </Text>
            </View>
          ) : (
            <>
              {/* Risiko */}
              {riskRows.length > 0 && (
                <View style={{ ...cardStyle, backgroundColor: "#F59E0B12", borderColor: "#F59E0B40" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <ExclamationTriangleIcon size={16} color="#F59E0B" />
                    <Text style={{ color: "#F59E0B", fontWeight: "800", fontSize: 13 }}>Perlu Perhatian ({riskRows.length})</Text>
                  </View>
                  {riskRows.map((r, i) => (
                    <Text key={i} style={{ color: isLight ? "#92400E" : "#FDE68A", fontSize: 12, lineHeight: 17, marginBottom: 4 }}>
                      • {r.label}: {r.value}
                    </Text>
                  ))}
                </View>
              )}

              {/* Goals */}
              {gRows.length > 0 && (
                <>
                  <SectionTitle icon={<HeartIcon size={18} color="#E7CA66" />} title="Goals" count={gRows.length} textColor={colors.text} />
                  {gRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}

              {/* PAR-Q */}
              {pqRows.length > 0 && (
                <>
                  <SectionTitle icon={<HeartIcon size={18} color="#E7CA66" />} title="Health Screening (PAR-Q)" count={pqRows.length} textColor={colors.text} />
                  {pqRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.text, fontSize: 12, lineHeight: 18, marginBottom: 8 }}>{r.label}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: (r.risk ? "#F59E0B" : "#22c55e") + "18", borderWidth: 1, borderColor: (r.risk ? "#F59E0B" : "#22c55e") + "50" }}>
                        {r.risk ? <ExclamationTriangleIcon size={12} color="#F59E0B" /> : <CheckCircleIcon size={12} color="#22c55e" />}
                        <Text style={{ color: r.risk ? "#F59E0B" : "#22c55e", fontSize: 11, fontWeight: "700" }}>{r.value}</Text>
                      </View>
                    </View>
                  ))}
                </>
              )}

              {/* Lifestyle */}
              {lsRows.length > 0 && (
                <>
                  <SectionTitle icon={<ClipboardDocumentListIcon size={18} color="#E7CA66" />} title="Lifestyle" count={lsRows.length} textColor={colors.text} />
                  {lsRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}

              {/* Body Measurement */}
              {bmRows.length > 0 && (
                <>
                  <SectionTitle icon={<ClipboardDocumentListIcon size={18} color="#E7CA66" />} title="Body Measurement" count={bmRows.length} textColor={colors.text} />
                  {bmRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}

              {/* Physical */}
              {phRows.length > 0 && (
                <>
                  <SectionTitle icon={<ClipboardDocumentListIcon size={18} color="#E7CA66" />} title="Physical" count={phRows.length} textColor={colors.text} />
                  {phRows.map((r, i) => (
                    <View key={i} style={cardStyle}>
                      <Text style={{ color: colors.subtext, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>{r.label}</Text>
                      <Text style={{ color: r.risk ? "#F59E0B" : colors.text, fontSize: 13, fontWeight: "600" }}>{r.value}</Text>
                    </View>
                  ))}
                </>
              )}
            </>
          )}
        </ScrollView>
      )}
    </GradientPage>
  );
}
