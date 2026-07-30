// app/customer/health-assessment/index.tsx
// Figma_Customer/Bookings/Health Assesment*.png — wizard 4 langkah
// (Goals -> PAR-Q -> Lifestyle -> Body Measurement). Step "Physical" sengaja
// tidak ada di sisi customer: itu penilaian yang diisi coach lewat
// app/trainer/schedule/CustomerHealthModal.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircleIcon, ClipboardDocumentListIcon } from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { showAppAlert } from "@ui/AppAlert";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import {
  GOAL_OPTIONS, MEDICAL_CONDITIONS, PREVIOUS_INJURY, FITNESS_EXPERIENCE, ACTIVITY_LEVEL,
  EXERCISE_DURATION, SLEEP_DURATION, LOW_MED_HIGH, HABIT_FREQ, WATER_INTAKE,
  emptyGoals, emptyParq, emptyLifestyle, emptyBody, computeBmi,
  type GoalsData, type ParqData, type LifestyleData, type BodyMeasurementData,
} from "@lib/health/healthOptions";

const TOTAL_STEPS = 4;

function Chip({
  label,
  desc,
  active,
  onPress,
}: {
  label: string;
  desc?: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        flexGrow: 1,
        minWidth: desc ? "46%" : undefined,
        borderWidth: 1,
        borderColor: active ? C.primary : "transparent",
        backgroundColor: active ? "transparent" : C.surfaceAlt,
        borderRadius: cw(2.4),
        paddingHorizontal: cw(3.4),
        paddingVertical: cw(2.8),
        marginRight: cw(2),
        marginBottom: cw(2),
      }}
    >
      <Text
        style={{
          fontFamily: F.body,
          fontSize: cw(3.2),
          color: active ? C.primary : C.textPrimary,
          textAlign: desc ? "left" : "center",
        }}
      >
        {label}
      </Text>
      {desc ? (
        <Text style={{ fontFamily: F.body, fontSize: cw(2.7), color: C.textSecondary, marginTop: cw(0.8) }}>
          {desc}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: hp("2%") }}>
      <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textPrimary, marginBottom: cw(2) }}>{label}</Text>
      {children}
    </View>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{children}</View>;
}

const inputStyle = {
  backgroundColor: C.surfaceAlt,
  borderRadius: cw(2.4),
  paddingHorizontal: cw(3.5),
  paddingVertical: cw(3),
  color: C.textPrimary,
  fontFamily: F.body,
  fontSize: cw(3.3),
} as const;

export default function CustomerHealthAssessment() {
  const insets = useSafeAreaInsets();
  const headerTop = useHeaderContentTop();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const [goals, setGoals] = useState<GoalsData>(emptyGoals);
  const [parq, setParq] = useState<ParqData>(emptyParq);
  const [lifestyle, setLifestyle] = useState<LifestyleData>(emptyLifestyle);
  const [body, setBody] = useState<BodyMeasurementData>(emptyBody);

  // Figma: "We've pre-filled this form with information from your profile."
  useEffect(() => {
    (async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        const uid = auth.user?.id;
        if (!uid) return;

        const [{ data: prof }, { data: row }] = await Promise.all([
          supabase.from("profiles").select("height, weight").eq("id", uid).maybeSingle(),
          supabase
            .from("customer_health_profiles")
            .select("goals_data, parq_data, lifestyle_data, body_measurement_data")
            .eq("customer_id", uid)
            .maybeSingle(),
        ]);

        if (row?.goals_data) setGoals({ ...emptyGoals, ...(row.goals_data as any) });
        if (row?.parq_data) setParq({ ...emptyParq, ...(row.parq_data as any) });
        if (row?.lifestyle_data) setLifestyle({ ...emptyLifestyle, ...(row.lifestyle_data as any) });

        const existingBody = (row?.body_measurement_data as any) ?? {};
        const height = existingBody.height || (prof?.height ? String(prof.height) : "");
        const weight = existingBody.weight || (prof?.weight ? String(prof.weight) : "");
        setBody({ ...emptyBody, ...existingBody, height, weight, bmi: computeBmi(height, weight) });
      } catch (e) {
        logErrorToServer({ error: e, tag: "CustomerHealthAssessment:load" });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const setBodyField = useCallback((patch: Partial<BodyMeasurementData>) => {
    setBody((prev) => {
      const next = { ...prev, ...patch };
      return { ...next, bmi: computeBmi(next.height, next.weight) };
    });
  }, []);

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const submit = useCallback(async () => {
    setSaving(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth.user?.id;
      if (!uid) throw new Error("No session");

      const { error } = await supabase.from("customer_health_profiles").upsert(
        {
          customer_id: uid,
          goals_data: goals,
          parq_data: parq,
          lifestyle_data: lifestyle,
          body_measurement_data: body,
        },
        { onConflict: "customer_id" }
      );
      if (error) throw error;
      setDone(true);
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "CustomerHealthAssessment:submit" });
      showAppAlert({ type: "error", title: "Gagal menyimpan", message: e?.message ?? "Coba lagi." });
    } finally {
      setSaving(false);
    }
  }, [goals, parq, lifestyle, body]);

  const stepTitle = useMemo(
    () => ["Goals", "Health Screening (PAR-Q)", "Lifestyle", "Body Measurement"][step - 1],
    [step]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={C.primary} />
      </View>
    );
  }

  if (done) {
    return (
      <View style={{ flex: 1 }}>
        <HeaderActions backTo="back" title="Health Assesment" hideChat />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: wp("7%") }}>
          <CheckCircleIcon size={cw(18)} color={C.primary} />
          <Text
            style={{
              fontFamily: F.heading,
              fontSize: cw(6.5),
              color: C.textPrimary,
              textAlign: "center",
              letterSpacing: 0.5,
              marginTop: hp("2%"),
            }}
          >
            HEALTH ASSESMENT COMPLETED
          </Text>
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.3),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: hp("1.2%"),
              lineHeight: cw(5),
            }}
          >
            Your coach will review these details with you and make updates if necessary during the assessment.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.back()}
            style={{
              alignSelf: "stretch",
              backgroundColor: C.primary,
              borderRadius: cw(3),
              paddingVertical: cw(3.8),
              alignItems: "center",
              marginTop: hp("4%"),
            }}
          >
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.bg }}>Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <HeaderActions backTo="back" title="Health Assesment" hideChat />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp("5%"),
          paddingTop: headerTop,
          paddingBottom: hp("16%"),
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: cw(3) }}>
          <ClipboardDocumentListIcon size={cw(9)} color={C.primary} />
          <Text style={{ fontFamily: F.heading, fontSize: cw(6.5), color: C.textPrimary, letterSpacing: 0.5 }}>
            HEALTH ASSESMENT
          </Text>
        </View>
        <Text
          style={{
            fontFamily: F.body,
            fontSize: cw(3.1),
            color: C.textSecondary,
            marginTop: cw(2),
            lineHeight: cw(4.8),
          }}
        >
          We&apos;ve pre-filled this form with information from your profile. Your coach will review the details with
          you and make updates if necessary during the assessment.
        </Text>

        <View style={{ flexDirection: "row", gap: cw(1.5), marginTop: hp("2.5%"), marginBottom: hp("2.5%") }}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i < step ? C.primary : C.stepInactive }}
            />
          ))}
        </View>

        <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.textPrimary, marginBottom: hp("2%") }}>
          {stepTitle}
        </Text>

        {step === 1 ? (
          <>
            <Field label="Primary Goal">
              <Row>
                {GOAL_OPTIONS.map((g) => (
                  <Chip
                    key={g}
                    label={g}
                    active={goals.primaryGoal === g}
                    onPress={() => setGoals((p) => ({ ...p, primaryGoal: g }))}
                  />
                ))}
              </Row>
            </Field>
            <Field label="Secondary Goal">
              <Row>
                {GOAL_OPTIONS.filter((g) => g !== goals.primaryGoal).map((g) => (
                  <Chip
                    key={g}
                    label={g}
                    active={goals.secondaryGoal === g}
                    onPress={() => setGoals((p) => ({ ...p, secondaryGoal: g }))}
                  />
                ))}
              </Row>
            </Field>
            <Field label="Target Weight (kg)">
              <TextInput
                value={goals.targetWeight}
                onChangeText={(v) => setGoals((p) => ({ ...p, targetWeight: v }))}
                keyboardType="numeric"
                placeholder="kg"
                placeholderTextColor={C.placeholder}
                style={inputStyle}
              />
            </Field>
          </>
        ) : step === 2 ? (
          <>
            <Field label="Medical Conditions">
              <Text style={{ fontFamily: F.body, fontSize: cw(2.8), color: C.textSecondary, marginBottom: cw(2) }}>
                Multiple selections allowed
              </Text>
              <Row>
                {MEDICAL_CONDITIONS.map((m) => (
                  <Chip
                    key={m}
                    label={m}
                    active={parq.medicalConditions.includes(m)}
                    onPress={() => setParq((p) => ({ ...p, medicalConditions: toggle(p.medicalConditions, m) }))}
                  />
                ))}
              </Row>
            </Field>
            <Field label="Previous Injury">
              <Row>
                {PREVIOUS_INJURY.map((m) => (
                  <Chip
                    key={m}
                    label={m}
                    active={parq.previousInjury.includes(m)}
                    onPress={() => setParq((p) => ({ ...p, previousInjury: toggle(p.previousInjury, m) }))}
                  />
                ))}
              </Row>
            </Field>
            <Field label="Medication">
              <Row>
                <Chip label="Yes" active={parq.medication === true} onPress={() => setParq((p) => ({ ...p, medication: true }))} />
                <Chip label="No" active={parq.medication === false} onPress={() => setParq((p) => ({ ...p, medication: false }))} />
              </Row>
            </Field>
          </>
        ) : step === 3 ? (
          <>
            <Field label="Fitness Experience">
              <Row>
                {FITNESS_EXPERIENCE.map((v) => (
                  <Chip key={v} label={v} active={lifestyle.fitnessExperience === v} onPress={() => setLifestyle((p) => ({ ...p, fitnessExperience: v }))} />
                ))}
              </Row>
            </Field>
            <Field label="Activity Level">
              <Row>
                {ACTIVITY_LEVEL.map((v) => (
                  <Chip key={v.label} label={v.label} desc={v.desc} active={lifestyle.activityLevel === v.label} onPress={() => setLifestyle((p) => ({ ...p, activityLevel: v.label }))} />
                ))}
              </Row>
            </Field>
            <Field label="Exercise Duration">
              <Row>
                {EXERCISE_DURATION.map((v) => (
                  <Chip key={v} label={v} active={lifestyle.exerciseDuration === v} onPress={() => setLifestyle((p) => ({ ...p, exerciseDuration: v }))} />
                ))}
              </Row>
            </Field>
            <Field label="Sleep Duration">
              <Row>
                {SLEEP_DURATION.map((v) => (
                  <Chip key={v} label={v} active={lifestyle.sleepDuration === v} onPress={() => setLifestyle((p) => ({ ...p, sleepDuration: v }))} />
                ))}
              </Row>
            </Field>
            <Field label="Stress Level">
              <Row>
                {LOW_MED_HIGH.map((v) => (
                  <Chip key={v} label={v} active={lifestyle.stressLevel === v} onPress={() => setLifestyle((p) => ({ ...p, stressLevel: v }))} />
                ))}
              </Row>
            </Field>
            <Field label="Smoking Habit">
              <Row>
                {HABIT_FREQ.map((v) => (
                  <Chip key={v} label={v} active={lifestyle.smokingHabit === v} onPress={() => setLifestyle((p) => ({ ...p, smokingHabit: v }))} />
                ))}
              </Row>
            </Field>
            <Field label="Alcohol Consumption">
              <Row>
                {HABIT_FREQ.map((v) => (
                  <Chip key={v} label={v} active={lifestyle.alcoholConsumption === v} onPress={() => setLifestyle((p) => ({ ...p, alcoholConsumption: v }))} />
                ))}
              </Row>
            </Field>
            <Field label="Water Intake">
              <Row>
                {WATER_INTAKE.map((v) => (
                  <Chip key={v} label={v} active={lifestyle.waterIntake === v} onPress={() => setLifestyle((p) => ({ ...p, waterIntake: v }))} />
                ))}
              </Row>
            </Field>
            <Field label="Dietary Preference">
              <Row>
                <Chip label="Yes" active={lifestyle.dietaryPreference === true} onPress={() => setLifestyle((p) => ({ ...p, dietaryPreference: true }))} />
                <Chip label="No" active={lifestyle.dietaryPreference === false} onPress={() => setLifestyle((p) => ({ ...p, dietaryPreference: false, dietaryPreferenceDetail: "" }))} />
              </Row>
              {lifestyle.dietaryPreference ? (
                <TextInput
                  value={lifestyle.dietaryPreferenceDetail}
                  onChangeText={(v) => setLifestyle((p) => ({ ...p, dietaryPreferenceDetail: v }))}
                  placeholder="e.g. Vegan"
                  placeholderTextColor={C.placeholder}
                  style={[inputStyle, { marginTop: cw(1) }]}
                />
              ) : null}
            </Field>
          </>
        ) : (
          <>
            <Field label="Height (cm)">
              <TextInput
                value={body.height}
                onChangeText={(v) => setBodyField({ height: v })}
                keyboardType="numeric"
                placeholder="cm"
                placeholderTextColor={C.placeholder}
                style={inputStyle}
              />
            </Field>
            <Field label="Weight (kg)">
              <TextInput
                value={body.weight}
                onChangeText={(v) => setBodyField({ weight: v })}
                keyboardType="numeric"
                placeholder="kg"
                placeholderTextColor={C.placeholder}
                style={inputStyle}
              />
            </Field>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: hp("2%") }}>
              <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.3), color: C.textPrimary }}>BMI</Text>
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(4), color: C.textPrimary }}>
                {body.bmi || "-"}
              </Text>
            </View>
            <Field label="Waist Circumference (cm)">
              <TextInput
                value={body.waistCircumference}
                onChangeText={(v) => setBody((p) => ({ ...p, waistCircumference: v }))}
                keyboardType="numeric"
                placeholder="cm"
                placeholderTextColor={C.placeholder}
                style={inputStyle}
              />
            </Field>
            <Field label="Body Fat (%)">
              <TextInput
                value={body.bodyFat}
                onChangeText={(v) => setBody((p) => ({ ...p, bodyFat: v }))}
                keyboardType="numeric"
                placeholder="%"
                placeholderTextColor={C.placeholder}
                style={inputStyle}
              />
            </Field>
          </>
        )}
      </ScrollView>

      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          flexDirection: "row",
          gap: wp("3%"),
          backgroundColor: C.bg,
          borderTopWidth: 1,
          borderTopColor: C.divider,
          paddingHorizontal: wp("5%"),
          paddingTop: hp("1.5%"),
          paddingBottom: hp("1.5%") + insets.bottom,
        }}
      >
        {step > 1 ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setStep((s) => s - 1)}
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: C.primary,
              borderRadius: cw(3),
              paddingVertical: cw(3.6),
              alignItems: "center",
            }}
          >
            <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.primary }}>Previous</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={saving}
          onPress={() => (step < TOTAL_STEPS ? setStep((s) => s + 1) : submit())}
          style={{
            flex: 1,
            backgroundColor: C.primary,
            borderRadius: cw(3),
            paddingVertical: cw(3.6),
            alignItems: "center",
            opacity: saving ? 0.6 : 1,
          }}
        >
          <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.bg }}>
            {saving ? "Saving..." : step < TOTAL_STEPS ? "Next" : "Submit"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
