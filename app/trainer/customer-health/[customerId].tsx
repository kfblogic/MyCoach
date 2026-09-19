// app/trainer/customer-health/[customerId].tsx
import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import {
  BookingsCompleteIcon as ClipboardDocumentCheckIcon,
  HeartIcon,
  WarningIcon as ExclamationTriangleIcon,
  ClockIcon,
  FireIcon,
  FlashIcon as BoltIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import BackHeader from "@ui/BackHeader";
import { logErrorToServer } from "@lib/errorLogger";
import {
  type HealthProfile,
  goalsRows, parqRows, lifestyleRows, bodyRows, physicalRows, formatHealthDate,
} from "@lib/health/healthRows";
import { C } from "@components/auth/AuthTokens";

type Profile = {
  full_name: string | null;
  gender: string | null;
};

type TrainingReport = {
  id: string;
  session_date: string;
  session_time: string;
  session_index: number | null;
  duration_minutes: number | null;
  calories_burned: number | null;
  trainings: string[] | null;
  needs: string[] | null;
  feedback: string | null;
};

const formatTime = (t: string | null) => {
  if (!t) return "-";
  return t.substring(0, 5);
};

export default function TrainerCustomerHealthDetail() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const { colors, theme } = useTheme();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [health, setHealth] = useState<HealthProfile | null>(null);
  const [reports, setReports] = useState<TrainingReport[]>([]);
  const [loading, setLoading] = useState(true);

  const isLight = theme === "light";
  const cardBg = isLight ? "#F9FAFB" : "#1A1A1A";
  const cardBorder = isLight ? "#E5E7EB" : "#2A2A2A";
  const textPrimary = isLight ? "#0a0a0a" : "#FFFFFF";
  const textSub = isLight ? "#6B7280" : "#888";

  useEffect(() => {
    if (!customerId) return;
    (async () => {
      setLoading(true);
      try {
        const { data: auth } = await supabase.auth.getUser();
        const trainerId = auth.user?.id;

        const [profileRes, healthRes, reportsRes] = await Promise.all([
          supabase
            .from("profiles_public")
            .select("full_name, gender")
            .eq("id", customerId)
            .maybeSingle(),
          supabase
            .from("customer_health_profiles")
            .select("goals_data, parq_data, lifestyle_data, body_measurement_data, physical_data, filled_by_trainer_name, updated_at")
            .eq("customer_id", customerId)
            .maybeSingle(),
          trainerId
            ? supabase
                .from("training_session_reports")
                .select(
                  "id, session_date, session_time, session_index, duration_minutes, calories_burned, trainings, needs, feedback"
                )
                .eq("customer_id", customerId)
                .eq("trainer_id", trainerId)
                .order("session_date", { ascending: false })
                .order("session_time", { ascending: false })
            : Promise.resolve({ data: [] as any[] }),
        ]);

        if (profileRes.error) logErrorToServer({ error: profileRes.error, tag: "CustomerHealthDetail:profile" });
        if (healthRes.error) logErrorToServer({ error: healthRes.error, tag: "CustomerHealthDetail:health" });

        setProfile(profileRes.data ?? null);
        setHealth(healthRes.data ?? null);
        setReports(reportsRes.data ?? []);
      } catch (error: any) {
        logErrorToServer({ error, tag: "CustomerHealthDetail:load" });
      } finally {
        setLoading(false);
      }
    })();
  }, [customerId]);

  const sections = useMemo(() => [
    { icon: HeartIcon, title: "Goals", rows: goalsRows(health?.goals_data) },
    { icon: HeartIcon, title: "Health Screening (PAR-Q)", rows: parqRows(health?.parq_data) },
    { icon: ClipboardDocumentCheckIcon, title: "Lifestyle", rows: lifestyleRows(health?.lifestyle_data) },
    { icon: ClipboardDocumentCheckIcon, title: "Body Measurement", rows: bodyRows(health?.body_measurement_data) },
    { icon: ClipboardDocumentCheckIcon, title: "Physical", rows: physicalRows(health?.physical_data) },
  ], [health]);

  const riskRows = useMemo(
    () => sections.flatMap((s) => s.rows).filter((r) => r.risk),
    [sections]
  );
  const hasHealthData = sections.some((s) => s.rows.length > 0);
  const parqRisk = useMemo(() => {
    if (!hasHealthData) return null;
    if (riskRows.length === 0) return { level: "Rendah", color: "#22c55e" };
    if (riskRows.length <= 2) return { level: "Sedang", color: "#F59E0B" };
    return { level: "Tinggi", color: "#EF4444" };
  }, [hasHealthData, riskRows]);

  const stats = useMemo(() => {
    const totalDuration = reports.reduce((s, r) => s + (r.duration_minutes ?? 0), 0);
    const totalCalories = reports.reduce((s, r) => s + (r.calories_burned ?? 0), 0);
    return { totalSessions: reports.length, totalDuration, totalCalories };
  }, [reports]);

  const customerName = profile?.full_name ?? "Customer";
  const backTo = "/trainer/customer-health";

  if (loading) {
    return (
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center" }} edges={["bottom", "left", "right"]}>
          <ActivityIndicator color="#E7CA66" size="large" />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
        <BackHeader title={customerName} backTo={backTo} />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: wp(4), paddingBottom: 48, paddingTop: 8 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Stats row */}
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}>
            {[
              { label: "Sesi Latihan", value: String(stats.totalSessions), icon: BoltIcon, color: "#E7CA66" },
              { label: "Total Durasi", value: `${stats.totalDuration} min`, icon: ClockIcon, color: "#3B82F6" },
              { label: "Total Kalori", value: `${stats.totalCalories} kkal`, icon: FireIcon, color: "#EF4444" },
            ].map((s, i) => {
              const Icon = s.icon;
              return (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    backgroundColor: cardBg,
                    borderColor: cardBorder,
                    borderWidth: 1,
                    borderRadius: 14,
                    padding: 12,
                    alignItems: "center",
                  }}
                >
                  <Icon color={s.color} size={20} />
                  <Text style={{ color: textPrimary, fontWeight: "800", fontSize: 15, marginTop: 6 }}>
                    {s.value}
                  </Text>
                  <Text style={{ color: textSub, fontSize: 10, marginTop: 2, textAlign: "center" }}>
                    {s.label}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* === HEALTH ASSESSMENT (Goals/PAR-Q/Lifestyle/Body Measurement/Physical) === */}
          {!hasHealthData ? (
            <View
              style={{
                backgroundColor: cardBg, borderColor: cardBorder, borderWidth: 1,
                borderRadius: 16, marginBottom: 20, padding: 20, alignItems: "center",
              }}
            >
              <Text style={{ color: textSub, fontSize: 13 }}>Belum ada data kesehatan</Text>
            </View>
          ) : (
            <>
              {riskRows.length > 0 && parqRisk && (
                <View
                  style={{
                    backgroundColor: parqRisk.color + "18", borderColor: parqRisk.color + "40", borderWidth: 1,
                    borderRadius: 16, marginBottom: 14, padding: 14,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <ExclamationTriangleIcon color={parqRisk.color} size={16} />
                    <Text style={{ color: parqRisk.color, fontWeight: "800", fontSize: 13 }}>
                      Perlu Perhatian — Risiko {parqRisk.level} ({riskRows.length})
                    </Text>
                  </View>
                  {riskRows.map((r, i) => (
                    <Text key={i} style={{ color: textPrimary, fontSize: 12, lineHeight: 17, marginBottom: 4 }}>
                      • {r.label}: {r.value}
                    </Text>
                  ))}
                </View>
              )}

              {sections.filter((s) => s.rows.length > 0).map((s) => {
                const Icon = s.icon;
                return (
                  <View
                    key={s.title}
                    style={{
                      backgroundColor: cardBg, borderColor: cardBorder, borderWidth: 1,
                      borderRadius: 16, marginBottom: 14, overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row", alignItems: "center", gap: 8, padding: 16,
                        borderBottomWidth: 1, borderBottomColor: cardBorder,
                      }}
                    >
                      <Icon color="#E7CA66" size={18} />
                      <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 15, flex: 1 }}>{s.title}</Text>
                      <Text style={{ color: textSub, fontSize: 11 }}>{s.rows.length}</Text>
                    </View>
                    <View style={{ padding: 16, gap: 10 }}>
                      {s.rows.map((r, i) => (
                        <View
                          key={i}
                          style={{
                            borderBottomWidth: i < s.rows.length - 1 ? 1 : 0,
                            borderBottomColor: cardBorder, paddingBottom: 8,
                          }}
                        >
                          <Text style={{ color: textSub, fontSize: 12 }}>{r.label}</Text>
                          <Text
                            style={{
                              color: r.risk ? "#EF4444" : textPrimary, fontSize: 13, fontWeight: "600", marginTop: 3,
                            }}
                          >
                            {r.value}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}

              {health?.filled_by_trainer_name && (
                <Text style={{ color: textSub, fontSize: 11, marginBottom: 6 }}>
                  Diisi oleh: {health.filled_by_trainer_name} • {formatHealthDate(health.updated_at)}
                </Text>
              )}
            </>
          )}

          {/* === TRAINING HISTORY === */}
          <View
            style={{
              backgroundColor: cardBg,
              borderColor: cardBorder,
              borderWidth: 1,
              borderRadius: 16,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                padding: 16,
                borderBottomWidth: 1,
                borderBottomColor: cardBorder,
              }}
            >
              <BoltIcon color="#E7CA66" size={18} />
              <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 15, flex: 1 }}>
                Riwayat Latihan
              </Text>
              <Text style={{ color: textSub, fontSize: 12 }}>{reports.length} sesi</Text>
            </View>

            {reports.length === 0 ? (
              <View style={{ padding: 20, alignItems: "center" }}>
                <Text style={{ color: textSub, fontSize: 13 }}>Belum ada laporan latihan</Text>
              </View>
            ) : (
              reports.map((r, i) => (
                <View
                  key={r.id}
                  style={{
                    padding: 16,
                    borderTopWidth: i > 0 ? 1 : 0,
                    borderTopColor: cardBorder,
                  }}
                >
                  {/* Header sesi */}
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                    <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 14 }}>
                      {r.session_index != null ? `Sesi ${r.session_index}` : "Sesi"}
                    </Text>
                    <Text style={{ color: textSub, fontSize: 12 }}>
                      {formatHealthDate(r.session_date)} • {formatTime(r.session_time)}
                    </Text>
                  </View>

                  {/* Stats chips */}
                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                    {r.duration_minutes != null && (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                          backgroundColor: "#3B82F622",
                          borderRadius: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                        }}
                      >
                        <ClockIcon color="#3B82F6" size={12} />
                        <Text style={{ color: "#3B82F6", fontSize: 12, fontWeight: "600" }}>
                          {r.duration_minutes} menit
                        </Text>
                      </View>
                    )}
                    {r.calories_burned != null && (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                          backgroundColor: "#EF444422",
                          borderRadius: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                        }}
                      >
                        <FireIcon color="#EF4444" size={12} />
                        <Text style={{ color: "#EF4444", fontSize: 12, fontWeight: "600" }}>
                          {r.calories_burned} kkal
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Exercise list */}
                  {r.trainings?.length ? (
                    <View style={{ marginBottom: 8 }}>
                      <Text style={{ color: textSub, fontSize: 12, marginBottom: 6 }}>Latihan yang dilakukan:</Text>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {r.trainings.map((t, ti) => (
                          <View
                            key={ti}
                            style={{
                              backgroundColor: "#E7CA6622",
                              borderRadius: 6,
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                            }}
                          >
                            <Text style={{ color: "#E7CA66", fontSize: 12, fontWeight: "600" }}>
                              {t}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {/* Feedback */}
                  {r.feedback ? (
                    <View
                      style={{
                        backgroundColor: isLight ? "#F3F4F6" : "#252525",
                        borderRadius: 10,
                        padding: 10,
                        marginTop: 4,
                      }}
                    >
                      <Text style={{ color: textSub, fontSize: 11, marginBottom: 2 }}>Catatan trainer:</Text>
                      <Text style={{ color: textPrimary, fontSize: 13 }}>{r.feedback}</Text>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
