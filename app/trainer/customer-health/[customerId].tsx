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
  ClipboardDocumentCheckIcon,
  HeartIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ClockIcon,
  FireIcon,
  BoltIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import BackHeader from "@ui/BackHeader";
import { logErrorToServer } from "@lib/errorLogger";

type Profile = {
  full_name: string | null;
  gender: string | null;
};

type HealthProfile = {
  parq_data: { question: string; answer: any }[];
  lifestyle_data: { question: string; answer: any }[];
  filled_by_trainer_name: string | null;
  updated_at: string | null;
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

const formatDate = (d: string | null) => {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return d;
  }
};

const formatTime = (t: string | null) => {
  if (!t) return "-";
  return t.substring(0, 5);
};

const isYesAnswer = (ans: any): boolean => {
  if (typeof ans === "boolean") return ans;
  if (typeof ans === "string") return ans.toLowerCase() === "ya" || ans.toLowerCase() === "yes" || ans === "true";
  return false;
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
            .from("profiles")
            .select("full_name, gender")
            .eq("id", customerId)
            .maybeSingle(),
          supabase
            .from("customer_health_profiles")
            .select("parq_data, lifestyle_data, filled_by_trainer_name, updated_at")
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

  const parqRisk = useMemo(() => {
    if (!health?.parq_data?.length) return null;
    const yesCount = health.parq_data.filter((q) => isYesAnswer(q.answer)).length;
    if (yesCount === 0) return { level: "Rendah", color: "#22c55e" };
    if (yesCount <= 2) return { level: "Sedang", color: "#F59E0B" };
    return { level: "Tinggi", color: "#EF4444" };
  }, [health]);

  const stats = useMemo(() => {
    const totalDuration = reports.reduce((s, r) => s + (r.duration_minutes ?? 0), 0);
    const totalCalories = reports.reduce((s, r) => s + (r.calories_burned ?? 0), 0);
    return { totalSessions: reports.length, totalDuration, totalCalories };
  }, [reports]);

  const customerName = profile?.full_name ?? "Customer";
  const backTo = "/trainer/customer-health";

  if (loading) {
    return (
      <LinearGradient colors={colors.gradient as any} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center" }} edges={["bottom", "left", "right"]}>
          <ActivityIndicator color="#E7CA66" size="large" />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={colors.gradient as any} style={{ flex: 1 }}>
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

          {/* === HEALTH DATA === */}
          <View
            style={{
              backgroundColor: cardBg,
              borderColor: cardBorder,
              borderWidth: 1,
              borderRadius: 16,
              marginBottom: 20,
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
              <HeartIcon color="#E7CA66" size={18} />
              <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 15, flex: 1 }}>
                Data Kesehatan (PAR-Q)
              </Text>
              {parqRisk && (
                <View
                  style={{
                    backgroundColor: parqRisk.color + "22",
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                  }}
                >
                  <Text style={{ color: parqRisk.color, fontSize: 12, fontWeight: "700" }}>
                    Risiko {parqRisk.level}
                  </Text>
                </View>
              )}
            </View>

            {!health ? (
              <View style={{ padding: 20, alignItems: "center" }}>
                <Text style={{ color: textSub, fontSize: 13 }}>Belum ada data kesehatan</Text>
              </View>
            ) : (
              <View style={{ padding: 16, gap: 10 }}>
                {(health.parq_data ?? []).map((q, i) => {
                  const isYes = isYesAnswer(q.answer);
                  return (
                    <View
                      key={i}
                      style={{
                        flexDirection: "row",
                        alignItems: "flex-start",
                        gap: 10,
                        paddingVertical: 6,
                        borderBottomWidth: i < (health.parq_data.length - 1) ? 1 : 0,
                        borderBottomColor: cardBorder,
                      }}
                    >
                      {isYes ? (
                        <ExclamationCircleIcon color="#EF4444" size={16} style={{ marginTop: 1 }} />
                      ) : (
                        <CheckCircleIcon color="#22c55e" size={16} style={{ marginTop: 1 }} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: textSub, fontSize: 12 }}>{q.question}</Text>
                        <Text
                          style={{
                            color: isYes ? "#EF4444" : "#22c55e",
                            fontSize: 13,
                            fontWeight: "700",
                            marginTop: 2,
                          }}
                        >
                          {isYes ? "Ya" : "Tidak"}
                        </Text>
                      </View>
                    </View>
                  );
                })}

                {health.filled_by_trainer_name && (
                  <Text style={{ color: textSub, fontSize: 11, marginTop: 6 }}>
                    Diisi oleh: {health.filled_by_trainer_name} •{" "}
                    {formatDate(health.updated_at)}
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* === LIFESTYLE DATA === */}
          {health?.lifestyle_data?.length ? (
            <View
              style={{
                backgroundColor: cardBg,
                borderColor: cardBorder,
                borderWidth: 1,
                borderRadius: 16,
                marginBottom: 20,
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
                <ClipboardDocumentCheckIcon color="#E7CA66" size={18} />
                <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 15 }}>
                  Gaya Hidup
                </Text>
              </View>
              <View style={{ padding: 16, gap: 12 }}>
                {health.lifestyle_data.map((q, i) => (
                  <View
                    key={i}
                    style={{
                      borderBottomWidth: i < (health.lifestyle_data.length - 1) ? 1 : 0,
                      borderBottomColor: cardBorder,
                      paddingBottom: 10,
                    }}
                  >
                    <Text style={{ color: textSub, fontSize: 12 }}>{q.question}</Text>
                    <Text style={{ color: textPrimary, fontSize: 13, fontWeight: "600", marginTop: 3 }}>
                      {String(q.answer ?? "-")}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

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
                      {formatDate(r.session_date)} • {formatTime(r.session_time)}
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
