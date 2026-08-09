// app/customer/goals/index.tsx
// Figma_Customer/Profile/Goals Setting(.png/-1.png/-2.png) + Lifestyle.png
// (gambar bernama "Lifestyle.png" isinya sheet Health Screening (PAR-Q) —
// penamaan file Figma di folder ini memang sering tidak match isinya).
//
// Semua bagian menulis ke sumber yang sudah ada, tidak ada tabel baru:
//  - Primary Goal / PAR-Q / Lifestyle -> customer_health_profiles (upsert customer_id)
//  - Activities Preference            -> customer.fitness_interests (text[])
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { showAppAlert } from "@ui/AppAlert";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import { getGroupIcon } from "@lib/icons/categoryIcon";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import {
  PRIMARY_GOAL_OPTIONS,
  MEDICAL_CONDITIONS,
  PREVIOUS_INJURY,
  FITNESS_EXPERIENCE,
  ACTIVITY_LEVEL,
  EXERCISE_DURATION,
  SLEEP_DURATION,
  LOW_MED_HIGH,
  HABIT_FREQ,
  WATER_INTAKE,
  emptyGoals,
  emptyParq,
  emptyLifestyle,
  type GoalsData,
  type ParqData,
  type LifestyleData,
} from "@lib/health/healthOptions";

import BackSvg from "@icons/back.svg";
import CrossSvg from "@icons/cross.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";
import BodyScaleSvg from "@icons/body-scale.svg";
import BodybuildingSvg from "@icons/bodybuilding.svg";
import HealthSvg from "@icons/health.svg";
import FitnessSvg from "@icons/fitness.svg";
import NutritionSvg from "@icons/nutrition.svg";
import YogaSvg from "@icons/yoga.svg";

const BackIcon = svgIcon(BackSvg);
const CloseIcon = svgIcon(CrossSvg);
const ChevronIcon = svgIcon(ChevronRightSvg);

// Badge kategori (fitness/yoga/…) sudah membawa lingkaran + warnanya sendiri, jadi
// dipakai apa adanya lewat komponen SVG; glyph goal di bawah ini yang di-tint.
const GOAL_ICONS: Record<string, React.FC<any>> = {
  "body-scale": svgIcon(BodyScaleSvg),
  bodybuilding: svgIcon(BodybuildingSvg),
  health: svgIcon(HealthSvg),
  fitness: svgIcon(FitnessSvg),
  nutrition: svgIcon(NutritionSvg),
  yoga: svgIcon(YogaSvg),
};

const H_PAD = cw(4.3);
type Sheet = "goal" | "parq" | "lifestyle" | "activities";

export default function CustomerGoalsSetting() {
  const headerTop = useHeaderContentTop();
  const { groups } = useCategoriesRealtime();

  const [uid, setUid] = useState<string | null>(null);
  const [goals, setGoals] = useState<GoalsData>(emptyGoals);
  const [parq, setParq] = useState<ParqData>(emptyParq);
  const [lifestyle, setLifestyle] = useState<LifestyleData>(emptyLifestyle);
  const [interests, setInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);

  const load = useCallback(async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      const id = auth.user?.id ?? null;
      setUid(id);
      if (!id) return;

      const [{ data: health }, { data: cust }] = await Promise.all([
        supabase
          .from("customer_health_profiles")
          .select("goals_data, parq_data, lifestyle_data")
          .eq("customer_id", id)
          .maybeSingle(),
        supabase.from("customer").select("fitness_interests").eq("id", id).maybeSingle(),
      ]);

      setGoals({ ...emptyGoals, ...(health?.goals_data ?? {}) });
      setParq({ ...emptyParq, ...(health?.parq_data ?? {}) });
      setLifestyle({ ...emptyLifestyle, ...(health?.lifestyle_data ?? {}) });
      setInterests(Array.isArray(cust?.fitness_interests) ? cust.fitness_interests : []);
    } catch (e) {
      logErrorToServer({ error: e, tag: "CustomerGoals:load" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const saveHealth = async (patch: Record<string, any>) => {
    if (!uid) return false;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("customer_health_profiles")
        .upsert({ customer_id: uid, ...patch, updated_at: new Date().toISOString() }, { onConflict: "customer_id" });
      if (error) throw error;
      return true;
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "CustomerGoals:saveHealth" });
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan." });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveInterests = async (next: string[]) => {
    if (!uid) return false;
    setSaving(true);
    try {
      const { error } = await supabase.from("customer").update({ fitness_interests: next }).eq("id", uid);
      if (error) throw error;
      return true;
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "CustomerGoals:saveInterests" });
      showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan." });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const GoalIcon = useMemo(() => {
    const found = PRIMARY_GOAL_OPTIONS.find((o) => o.label === goals.primaryGoal);
    return found ? GOAL_ICONS[found.icon] : null;
  }, [goals.primaryGoal]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <HeaderActions backTo="back" title="Goals Setting" hideChat forceDark />
        <ActivityIndicator color={C.primary} style={{ marginTop: hp("20%") }} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Goals Setting" hideChat forceDark />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        {/* Primary Goal */}
        <Card title="Primary Goal" onPress={() => setSheet("goal")}>
          {goals.primaryGoal ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: cw(2.4), marginTop: cw(2.6) }}>
              {GoalIcon ? <GoalIcon size={cw(5)} color={C.textPrimary} /> : null}
              <Text style={{ fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}>{goals.primaryGoal}</Text>
            </View>
          ) : (
            <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.placeholder, marginTop: cw(2.6) }}>
              Belum dipilih
            </Text>
          )}
        </Card>

        <Card title="Health Screening (PAR-Q)" onPress={() => setSheet("parq")} />
        <Card title="Lifestyle" onPress={() => setSheet("lifestyle")} />

        {/* Activities Preference */}
        <Card title="Activities Preference" onPress={() => setSheet("activities")}>
          {interests.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: cw(2.4), marginTop: cw(2.6) }}>
              {interests.map((name) => {
                const Icon = getGroupIcon(name);
                return (
                  <View
                    key={name}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: cw(1.8),
                      backgroundColor: C.surfaceAlt,
                      borderRadius: cw(2.2),
                      paddingRight: cw(3),
                      paddingLeft: cw(1.6),
                      paddingVertical: cw(1.6),
                    }}
                  >
                    <Icon width={cw(6.4)} height={cw(6.4)} />
                    <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary }}>{name}</Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={{ fontFamily: F.body, fontSize: cw(3.5), color: C.placeholder, marginTop: cw(2.6) }}>
              Belum dipilih
            </Text>
          )}
        </Card>
      </ScrollView>

      <PrimaryGoalSheet
        visible={sheet === "goal"}
        value={goals.primaryGoal}
        saving={saving}
        onClose={() => setSheet(null)}
        onSave={async (v) => {
          const next = { ...goals, primaryGoal: v };
          if (await saveHealth({ goals_data: next })) setGoals(next);
          setSheet(null);
        }}
      />

      <ParqSheet
        visible={sheet === "parq"}
        value={parq}
        saving={saving}
        onClose={() => setSheet(null)}
        onSave={async (v) => {
          if (await saveHealth({ parq_data: v })) setParq(v);
          setSheet(null);
        }}
      />

      <LifestyleSheet
        visible={sheet === "lifestyle"}
        value={lifestyle}
        saving={saving}
        onClose={() => setSheet(null)}
        onSave={async (v) => {
          if (await saveHealth({ lifestyle_data: v })) setLifestyle(v);
          setSheet(null);
        }}
      />

      <ActivitiesSheet
        visible={sheet === "activities"}
        groups={groups.map((g) => g.name)}
        value={interests}
        saving={saving}
        onClose={() => setSheet(null)}
        onSave={async (v) => {
          if (await saveInterests(v)) setInterests(v);
          setSheet(null);
        }}
      />
    </View>
  );
}

function Card({
  title,
  onPress,
  children,
}: {
  title: string;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        backgroundColor: C.surface,
        borderRadius: cw(3.2),
        padding: cw(4),
        marginBottom: hp("1.4%"),
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: cw(2) }}>
        <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.6), color: C.textSecondary }}>{title}</Text>
        <ChevronIcon size={cw(4.2)} color={C.textSecondary} />
      </View>
      {children}
    </TouchableOpacity>
  );
}

// ── Sheets ───────────────────────────────────────────────────────────────────

function SheetShell({
  visible,
  title,
  hint,
  saving,
  onClose,
  onSave,
  children,
}: {
  visible: boolean;
  title: string;
  hint?: string;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
        <View
          style={{
            backgroundColor: C.bg,
            borderTopLeftRadius: cw(6),
            borderTopRightRadius: cw(6),
            paddingHorizontal: H_PAD,
            paddingTop: cw(5),
            paddingBottom: insets.bottom + cw(3),
            maxHeight: hp("82%"),
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: cw(3), marginBottom: cw(2) }}>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <BackIcon size={cw(5)} color={C.textPrimary} />
            </TouchableOpacity>
            <Text style={{ flex: 1, fontFamily: F.bodySemiBold, fontSize: cw(4.6), color: C.textPrimary }}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <CloseIcon size={cw(4.6)} color={C.textPrimary} />
            </TouchableOpacity>
          </View>
          {hint ? (
            <Text style={{ fontFamily: F.body, fontSize: cw(3.1), color: C.textMuted, marginBottom: cw(3) }}>{hint}</Text>
          ) : (
            <View style={{ height: cw(2) }} />
          )}

          <ScrollView showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>

          <View style={{ flexDirection: "row", gap: cw(2.6), marginTop: cw(4) }}>
            <TouchableOpacity
              onPress={onClose}
              style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: cw(3), paddingVertical: cw(3.6), alignItems: "center" }}
            >
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.primary }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSave}
              disabled={saving}
              style={{
                flex: 1,
                backgroundColor: C.primary,
                borderRadius: cw(3),
                paddingVertical: cw(3.6),
                alignItems: "center",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? (
                <ActivityIndicator color={C.bg} />
              ) : (
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.8), color: C.bg }}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Baris pilihan full-width; aktif = border + teks gold (pola Figma). */
function OptionRow({
  label,
  active,
  onPress,
  left,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  left?: React.ReactNode;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: cw(2.6),
        backgroundColor: C.surface,
        borderWidth: 1,
        borderColor: active ? C.primary : "transparent",
        borderRadius: cw(2.6),
        paddingHorizontal: cw(3.6),
        paddingVertical: cw(3.2),
        marginBottom: cw(2.4),
      }}
    >
      {left}
      <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.6), color: active ? C.primary : C.textPrimary }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Chip setengah lebar (grid 2 kolom) — dipakai PAR-Q & Lifestyle. */
function ChipGrid({
  options,
  selected,
  onToggle,
}: {
  options: readonly string[];
  selected: string[];
  onToggle: (v: string) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <TouchableOpacity
            key={opt}
            activeOpacity={0.85}
            onPress={() => onToggle(opt)}
            style={{
              width: "48.5%",
              alignItems: "center",
              backgroundColor: C.surface,
              borderWidth: 1,
              borderColor: active ? C.primary : "transparent",
              borderRadius: cw(2.6),
              paddingVertical: cw(3.4),
              marginBottom: cw(2.4),
            }}
          >
            <Text
              numberOfLines={1}
              style={{ fontFamily: F.body, fontSize: cw(3.5), color: active ? C.primary : C.textPrimary }}
            >
              {opt}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function SectionLabel({ text, hint }: { text: string; hint?: string }) {
  return (
    <View style={{ marginBottom: cw(2.4) }}>
      <Text style={{ fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary }}>{text}</Text>
      {hint ? (
        <Text style={{ fontFamily: F.body, fontSize: cw(3), color: C.textMuted, marginTop: cw(0.8) }}>{hint}</Text>
      ) : null}
    </View>
  );
}

function PrimaryGoalSheet({
  visible,
  value,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  value: string;
  saving: boolean;
  onClose: () => void;
  onSave: (v: string) => void;
}) {
  const [selected, setSelected] = useState(value);
  useEffect(() => {
    if (visible) setSelected(value);
  }, [visible, value]);

  return (
    <SheetShell visible={visible} title="Primary Goal" saving={saving} onClose={onClose} onSave={() => onSave(selected)}>
      {PRIMARY_GOAL_OPTIONS.map((opt) => {
        const Icon = GOAL_ICONS[opt.icon];
        const active = selected === opt.label;
        return (
          <OptionRow
            key={opt.label}
            label={opt.label}
            active={active}
            onPress={() => setSelected(opt.label)}
            left={<Icon size={cw(5)} color={active ? C.primary : C.textPrimary} />}
          />
        );
      })}
    </SheetShell>
  );
}

function ParqSheet({
  visible,
  value,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  value: ParqData;
  saving: boolean;
  onClose: () => void;
  onSave: (v: ParqData) => void;
}) {
  const [draft, setDraft] = useState<ParqData>(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const toggle = (key: "medicalConditions" | "previousInjury", v: string) =>
    setDraft((d) => {
      const list = d[key] ?? [];
      return { ...d, [key]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] };
    });

  return (
    <SheetShell
      visible={visible}
      title="Health Screening (PAR-Q)"
      saving={saving}
      onClose={onClose}
      onSave={() => onSave(draft)}
    >
      <SectionLabel text="Medical Conditions" hint="Multiple selections allowed" />
      <ChipGrid options={MEDICAL_CONDITIONS} selected={draft.medicalConditions ?? []} onToggle={(v) => toggle("medicalConditions", v)} />

      <SectionLabel text="Previous Injury" hint="Multiple selections allowed" />
      <ChipGrid options={PREVIOUS_INJURY} selected={draft.previousInjury ?? []} onToggle={(v) => toggle("previousInjury", v)} />

      <SectionLabel text="Medication" />
      <ChipGrid
        options={["Yes", "No"]}
        selected={draft.medication == null ? [] : [draft.medication ? "Yes" : "No"]}
        onToggle={(v) => setDraft((d) => ({ ...d, medication: v === "Yes" }))}
      />
    </SheetShell>
  );
}

function LifestyleSheet({
  visible,
  value,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  value: LifestyleData;
  saving: boolean;
  onClose: () => void;
  onSave: (v: LifestyleData) => void;
}) {
  const [draft, setDraft] = useState<LifestyleData>(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const single = (key: keyof LifestyleData, options: readonly string[], label: string) => (
    <>
      <SectionLabel text={label} />
      <ChipGrid
        options={options}
        selected={draft[key] ? [String(draft[key])] : []}
        onToggle={(v) => setDraft((d) => ({ ...d, [key]: d[key] === v ? "" : v }))}
      />
    </>
  );

  return (
    <SheetShell visible={visible} title="Lifestyle" saving={saving} onClose={onClose} onSave={() => onSave(draft)}>
      {single("fitnessExperience", FITNESS_EXPERIENCE, "Fitness Experience")}
      {single("activityLevel", ACTIVITY_LEVEL.map((a) => a.label), "Activity Level")}
      {single("exerciseDuration", EXERCISE_DURATION, "Exercise Duration")}
      {single("sleepDuration", SLEEP_DURATION, "Sleep Duration")}
      {single("stressLevel", LOW_MED_HIGH, "Stress Level")}
      {single("smokingHabit", HABIT_FREQ, "Smoking Habit")}
      {single("alcoholConsumption", HABIT_FREQ, "Alcohol Consumption")}
      {single("waterIntake", WATER_INTAKE, "Water Intake")}
    </SheetShell>
  );
}

function ActivitiesSheet({
  visible,
  groups,
  value,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  groups: string[];
  value: string[];
  saving: boolean;
  onClose: () => void;
  onSave: (v: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>(value);
  useEffect(() => {
    if (visible) setSelected(value);
  }, [visible, value]);

  return (
    <SheetShell
      visible={visible}
      title="Activities Preference"
      hint="Multiple selections allowed"
      saving={saving}
      onClose={onClose}
      onSave={() => onSave(selected)}
    >
      {groups.length === 0 ? (
        <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary }}>
          Kategori belum termuat. Tarik untuk menyegarkan lalu coba lagi.
        </Text>
      ) : (
        groups.map((name) => {
          const Icon = getGroupIcon(name);
          const active = selected.includes(name);
          return (
            <OptionRow
              key={name}
              label={name}
              active={active}
              onPress={() =>
                setSelected((s) => (s.includes(name) ? s.filter((x) => x !== name) : [...s, name]))
              }
              left={<Icon width={cw(7.6)} height={cw(7.6)} />}
            />
          );
        })
      )}
    </SheetShell>
  );
}
