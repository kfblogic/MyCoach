// app/trainer/customer-preview/index.tsx
import { loadCustomerProfileForTrainer } from "@lib/profile/customerProfile";
import React, { useEffect, useState, useMemo } from "react";
import { View, Text, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import {
  UserFigmaIcon as UserCircleIcon, HeartIcon, SessionPlanIcon as ClipboardDocumentListIcon,
  CheckCircleIcon, CalendarIcon as CalendarDaysIcon, WarningIcon as ExclamationCircleIcon,
} from "@lib/icons";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import BackHeader from "@ui/BackHeader";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import { C } from "@components/auth/AuthTokens";

type Profile = {
  id: string;
  full_name: string | null;
  gender: string | null;
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string | null;
};

type HealthProfile = {
  parq_data: any[];
  lifestyle_data: any[];
  filled_by_trainer_name: string | null;
  updated_at: string | null;
};

type TrainingSession = {
  date: string;
  time: string;
  status?: string;
};

type BookingRow = {
  id: string;
  category_name: string | null;
  sessions: TrainingSession[];
};

const pad2 = (n: number) => String(n).padStart(2, "0");
const formatDate = (d: string | null) => {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  } catch { return d; }
};

export default function TrainerCustomerPreview() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const { colors, theme } = useTheme();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [health, setHealth] = useState<HealthProfile | null>(null);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!customerId) { setLoading(false); return; }
    (async () => {
      setLoading(true);
      const { data: auth } = await supabase.auth.getUser();
      const trainerId = auth.user?.id;

      const [profileRes, healthRes, bookingsRes] = await Promise.all([
        loadCustomerProfileForTrainer(customerId),
        supabase.from("customer_health_profiles").select("parq_data, lifestyle_data, filled_by_trainer_name, updated_at").eq("customer_id", customerId).maybeSingle(),
        trainerId
          ? supabase
              .from("bookings")
              .select("id, service_category_id, sessions")
              .eq("customer_id", customerId)
              .eq("trainer_id", trainerId)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      setProfile(profileRes.data ?? null);
      setHealth(healthRes.data ?? null);

      const catIds = Array.from(new Set((bookingsRes.data ?? []).map((b: any) => b.service_category_id).filter(Boolean)));
      let catMap: Record<string, string> = {};
      if (catIds.length) {
        const { data: cats } = await supabase.from("service_categories").select("id, name").in("id", catIds as string[]);
        catMap = Object.fromEntries((cats ?? []).map((c: any) => [c.id, c.name]));
      }
      setBookings((bookingsRes.data ?? []).map((b: any) => ({
        id: b.id,
        category_name: catMap[b.service_category_id] ?? null,
        sessions: Array.isArray(b.sessions) ? b.sessions : [],
      })));

      setLoading(false);
    })();
  }, [customerId]);

  const stats = useMemo(() => {
    let totalSessions = 0;
    let completedSessions = 0;
    bookings.forEach((b) => {
      b.sessions.forEach((s) => {
        totalSessions++;
        if (s.status === "completed") completedSessions++;
      });
    });
    return { totalSessions, completedSessions, totalBookings: bookings.length };
  }, [bookings]);

  const parqRisk = useMemo(() => {
    if (!health?.parq_data?.length) return null;
    const yesCount = health.parq_data.filter((q: any) => q.answer === true || q.answer === "yes").length;
    if (yesCount === 0) return { level: "Rendah", color: "#22c55e" };
    if (yesCount <= 2) return { level: "Sedang", color: "#F59E0B" };
    return { level: "Tinggi", color: "#EF4444" };
  }, [health]);

  const cardBg = theme === "light" ? "#F9FAFB" : "#1A1A1A";
  const cardBorder = theme === "light" ? "#E5E7EB" : "#2A2A2A";
  const textPrimary = theme === "light" ? "#0a0a0a" : "#FFFFFF";
  const textSub = theme === "light" ? "#6B7280" : "#888";

  if (loading) {
    return (
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center" }} edges={["bottom", "left", "right"]}>
          <ActivityIndicator color="#E7CA66" size="large" />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (!profile) {
    return (
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
          <BackHeader title="Profil Customer" backTo="back" />
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <Text style={{ color: textSub }}>Data customer tidak ditemukan.</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
        <BackHeader title="Profil Customer" backTo="back" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: wp("5%"), paddingBottom: hp("5%") }}
        >
          {/* ── Avatar + Info ── */}
          <View style={{
            backgroundColor: cardBg, borderRadius: 20, padding: wp("5%"),
            borderWidth: 1, borderColor: cardBorder, marginBottom: 16,
            alignItems: "center",
          }}>
            <View style={{
              width: 72, height: 72, borderRadius: 36,
              backgroundColor: "#E7CA6620", borderWidth: 2, borderColor: "#E7CA66",
              alignItems: "center", justifyContent: "center", marginBottom: 12,
            }}>
              <Text style={{ color: "#E7CA66", fontSize: 28, fontWeight: "900" }}>
                {(profile.full_name ?? "?")[0].toUpperCase()}
              </Text>
            </View>
            <Text style={{ color: textPrimary, fontSize: wp("4.8%"), fontWeight: "800", marginBottom: 4 }}>
              {profile.full_name ?? "Customer"}
            </Text>
            <Text style={{ color: textSub, fontSize: 12 }}>
              {profile.gender ?? "-"} · Bergabung {formatDate(profile.created_at)}
            </Text>
            {profile.phone ? (
              <Text style={{ color: "#E7CA66", fontSize: 13, marginTop: 6 }}>{profile.phone}</Text>
            ) : null}
            {profile.bio ? (
              <Text style={{ color: textSub, fontSize: 12, marginTop: 8, textAlign: "center" }}>
                {profile.bio}
              </Text>
            ) : null}
          </View>

          {/* ── Stats ── */}
          <View style={{
            flexDirection: "row", gap: 10, marginBottom: 16,
          }}>
            {[
              { label: "Booking", value: stats.totalBookings },
              { label: "Total Sesi", value: stats.totalSessions },
              { label: "Selesai", value: stats.completedSessions },
            ].map((s) => (
              <View key={s.label} style={{
                flex: 1, backgroundColor: cardBg, borderRadius: 14, padding: 14,
                borderWidth: 1, borderColor: cardBorder, alignItems: "center",
              }}>
                <Text style={{ color: "#E7CA66", fontSize: wp("5%"), fontWeight: "900" }}>{s.value}</Text>
                <Text style={{ color: textSub, fontSize: 10, marginTop: 4 }}>{s.label}</Text>
              </View>
            ))}
          </View>

          {/* ── Profil Kesehatan ── */}
          <View style={{
            backgroundColor: cardBg, borderRadius: 20, padding: wp("5%"),
            borderWidth: 1, borderColor: cardBorder, marginBottom: 16,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <HeartIcon size={18} color="#E7CA66" />
              <Text style={{ color: textPrimary, fontWeight: "800", fontSize: wp("3.8%") }}>Profil Kesehatan</Text>
              {parqRisk && (
                <View style={{
                  marginLeft: "auto", paddingHorizontal: 8, paddingVertical: 3,
                  borderRadius: 12, backgroundColor: parqRisk.color + "20",
                  borderWidth: 1, borderColor: parqRisk.color + "50",
                }}>
                  <Text style={{ color: parqRisk.color, fontSize: 10, fontWeight: "700" }}>
                    Risiko {parqRisk.level}
                  </Text>
                </View>
              )}
            </View>

            {!health ? (
              <View style={{ alignItems: "center", paddingVertical: 20 }}>
                <ExclamationCircleIcon size={28} color="#F59E0B" />
                <Text style={{ color: "#F59E0B", fontSize: 13, marginTop: 8, textAlign: "center" }}>
                  Data kesehatan belum diisi.{"\n"}Isi saat memulai sesi pertama.
                </Text>
              </View>
            ) : (
              <>
                {/* PAR-Q summary */}
                {health.parq_data?.length > 0 && (
                  <View style={{ marginBottom: 14 }}>
                    <Text style={{ color: textSub, fontSize: 11, fontWeight: "700", marginBottom: 8, letterSpacing: 0.5 }}>
                      PAR-Q — Kesiapan Aktivitas Fisik
                    </Text>
                    {health.parq_data.map((q: any, i: number) => (
                      <View key={i} style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
                        {q.answer === true || q.answer === "yes" ? (
                          <ExclamationCircleIcon size={14} color="#F59E0B" style={{ marginTop: 1 }} />
                        ) : (
                          <CheckCircleIcon size={14} color="#22c55e" style={{ marginTop: 1 }} />
                        )}
                        <Text style={{ color: textSub, fontSize: 11, flex: 1 }}>{q.question}</Text>
                        <Text style={{
                          color: q.answer === true || q.answer === "yes" ? "#F59E0B" : "#22c55e",
                          fontSize: 11, fontWeight: "700",
                        }}>
                          {q.answer === true || q.answer === "yes" ? "Ya" : "Tidak"}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Lifestyle summary */}
                {health.lifestyle_data?.length > 0 && (
                  <View>
                    <Text style={{ color: textSub, fontSize: 11, fontWeight: "700", marginBottom: 8, letterSpacing: 0.5 }}>
                      Gaya Hidup & Aktivitas
                    </Text>
                    {health.lifestyle_data.slice(0, 6).map((q: any, i: number) => (
                      <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 5 }}>
                        <Text style={{ color: textSub, fontSize: 11, flex: 1 }}>{q.question}</Text>
                        <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "700", marginLeft: 8 }}>
                          {String(q.answer ?? "-")}
                        </Text>
                      </View>
                    ))}
                    {health.lifestyle_data.length > 6 && (
                      <Text style={{ color: textSub, fontSize: 10, marginTop: 4 }}>
                        +{health.lifestyle_data.length - 6} data lainnya
                      </Text>
                    )}
                  </View>
                )}

                <Text style={{ color: textSub, fontSize: 10, marginTop: 10 }}>
                  Diisi oleh: {health.filled_by_trainer_name ?? "Trainer"} · {formatDate(health.updated_at)}
                </Text>
              </>
            )}
          </View>

          {/* ── Riwayat Sesi ── */}
          <View style={{
            backgroundColor: cardBg, borderRadius: 20, padding: wp("5%"),
            borderWidth: 1, borderColor: cardBorder,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <ClipboardDocumentListIcon size={18} color="#E7CA66" />
              <Text style={{ color: textPrimary, fontWeight: "800", fontSize: wp("3.8%") }}>
                Riwayat Sesi dengan Anda
              </Text>
            </View>

            {bookings.length === 0 ? (
              <Text style={{ color: textSub, fontSize: 12, textAlign: "center", paddingVertical: 16 }}>
                Belum ada sesi bersama customer ini.
              </Text>
            ) : (
              bookings.map((b) => {
                const completed = b.sessions.filter((s) => s.status === "completed");
                const lastCompleted = completed.sort((a, c) =>
                  `${c.date}${c.time}`.localeCompare(`${a.date}${a.time}`)
                )[0];
                return (
                  <View key={b.id} style={{
                    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
                    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: cardBorder,
                  }}>
                    <View>
                      <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 13 }}>
                        {b.category_name ?? "Pelatihan"}
                      </Text>
                      <Text style={{ color: textSub, fontSize: 11, marginTop: 2 }}>
                        {lastCompleted ? `Terakhir: ${formatDate(lastCompleted.date)}` : "Belum ada sesi selesai"}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: 16 }}>{completed.length}</Text>
                      <Text style={{ color: textSub, fontSize: 9 }}>sesi selesai</Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
