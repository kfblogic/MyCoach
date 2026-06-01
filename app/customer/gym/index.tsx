// app/customer/gym/index.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, Image,
  ActivityIndicator, TextInput, RefreshControl, Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import {
  ArrowLeftIcon, MagnifyingGlassIcon, MapPinIcon,
  StarIcon, HeartIcon, ClipboardDocumentListIcon,
  CheckCircleIcon, ExclamationTriangleIcon, PlayCircleIcon,
  FireIcon, ClockIcon, ChevronRightIcon, UserGroupIcon,
  BellAlertIcon, ShieldCheckIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useProfile } from "@hooks/useProfile";

const { width: SW } = Dimensions.get("window");
const LOCATION_KEY = "customer_selected_workout_location_v1";

// ─── helpers ─────────────────────────────────────────────────────────────────
const toRad = (d: number) => (d * Math.PI) / 180;
const distKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
const fmtDate = (d: string) => {
  try { return new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" }); }
  catch { return d; }
};
const pad2 = (n: number) => String(n).padStart(2, "0");

type TrainingReport = {
  id: string; session_date: string; session_time: string;
  duration_minutes: number; calories_burned: number;
  trainings: string[]; feedback: string; trainer_name: string;
};
type HealthProfile = {
  parq_data: { question: string; answer: string }[];
  lifestyle_data: { question: string; answer: string }[];
  filled_by_trainer_name: string | null; updated_at: string;
};
type TrainerItem = {
  id: string; name: string; avatar_url: string | null;
  rating: number; experience_years: number | null; distance_km?: number;
};
type PendingConfirm = {
  bookingId: string; trainerId: string; trainerName: string;
  category: string; sessionDate: string; sessionTime: string;
};

export default function GymHub() {
  const { user } = useProfile();

  const [reports, setReports] = useState<TrainingReport[]>([]);
  const [health, setHealth] = useState<HealthProfile | null>(null);
  const [trainers, setTrainers] = useState<TrainerItem[]>([]);
  const [pendingConfirms, setPendingConfirms] = useState<PendingConfirm[]>([]);
  const [location, setLocation] = useState<{ latitude: number; longitude: number; placeName?: string } | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user?.id) return;
    try {
      // Location
      const locRaw = await AsyncStorage.getItem(LOCATION_KEY);
      const loc = locRaw ? JSON.parse(locRaw) : null;
      setLocation(loc);

      // Training reports
      const { data: rData } = await supabase
        .from("training_session_reports")
        .select("id, session_date, session_time, duration_minutes, calories_burned, trainings, feedback, trainer_id")
        .eq("customer_id", user.id)
        .order("session_date", { ascending: false })
        .limit(8);

      const tIds = [...new Set((rData ?? []).map((r: any) => r.trainer_id).filter(Boolean))];
      let tNames = new Map<string, string>();
      if (tIds.length) {
        const { data: tp } = await supabase.from("profiles").select("id, full_name").in("id", tIds);
        (tp ?? []).forEach((p: any) => tNames.set(p.id, p.full_name || "Trainer"));
      }
      setReports((rData ?? []).map((r: any) => ({
        id: r.id, session_date: r.session_date, session_time: r.session_time,
        duration_minutes: r.duration_minutes, calories_burned: r.calories_burned,
        trainings: Array.isArray(r.trainings) ? r.trainings : [],
        feedback: r.feedback || "", trainer_name: tNames.get(r.trainer_id) || "Trainer",
      })));

      // Health profile
      const { data: hData } = await supabase
        .from("customer_health_profiles")
        .select("parq_data, lifestyle_data, filled_by_trainer_name, updated_at")
        .eq("customer_id", user.id)
        .maybeSingle();
      setHealth(hData ?? null);

      // Pending customer confirms (waiting_customer_confirm)
      const { data: bookings } = await supabase
        .from("bookings")
        .select("id, trainer_id, service_category_id, sessions")
        .eq("customer_id", user.id);

      const pending: PendingConfirm[] = [];
      const trainerSet = new Set<string>();
      const catSet = new Set<string>();

      (bookings ?? []).forEach((b: any) => {
        (b.sessions || []).forEach((s: any) => {
          if (s.status === "waiting_customer_confirm") {
            pending.push({
              bookingId: b.id, trainerId: b.trainer_id, trainerName: "",
              category: "", sessionDate: s.date, sessionTime: s.time,
            });
            if (b.trainer_id) trainerSet.add(b.trainer_id);
            if (b.service_category_id) catSet.add(b.service_category_id);
          }
        });
      });

      if (trainerSet.size || catSet.size) {
        const [{ data: tp }, { data: cats }] = await Promise.all([
          trainerSet.size ? supabase.from("profiles").select("id, full_name").in("id", [...trainerSet]) : Promise.resolve({ data: [] }),
          catSet.size ? supabase.from("service_categories").select("id, name").in("id", [...catSet]) : Promise.resolve({ data: [] }),
        ]);
        const tm = new Map((tp ?? []).map((p: any) => [p.id, p.full_name]));
        const cm = new Map((cats ?? []).map((c: any) => [c.id, c.name]));
        setPendingConfirms(pending.map((p) => {
          const catId = (bookings ?? []).find((b: any) => b.id === p.bookingId)?.service_category_id;
          return { ...p, trainerName: tm.get(p.trainerId) || "Trainer", category: cm.get(catId) || "Gym" };
        }));
      } else {
        setPendingConfirms(pending);
      }

      // Trainers
      const { data: tRows } = await supabase
        .from("trainer")
        .select("id, rating, experience_years, locations")
        .order("rating", { ascending: false })
        .limit(30);

      const tPIds = (tRows ?? []).map((t: any) => t.id);
      const { data: tProfs } = tPIds.length
        ? await supabase.from("profiles").select("id, full_name, avatar_url").in("id", tPIds)
        : { data: [] as any[] };

      const pMap = new Map((tProfs ?? []).map((p: any) => [p.id, p]));
      const enriched: TrainerItem[] = (tRows ?? []).map((t: any) => {
        const p = pMap.get(t.id);
        let d: number | undefined;
        if (loc && Array.isArray(t.locations) && t.locations[0]) {
          const l = t.locations[0];
          if (typeof l.latitude === "number") d = distKm(loc.latitude, loc.longitude, l.latitude, l.longitude);
        }
        return { id: t.id, name: p?.full_name || "Trainer", avatar_url: p?.avatar_url ?? null, rating: t.rating ?? 0, experience_years: t.experience_years ?? null, distance_km: d };
      });

      if (loc) enriched.sort((a, b) => (a.distance_km ?? 999) - (b.distance_km ?? 999));
      setTrainers(enriched);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => { loadAll(); }, [loadAll]);
  const onRefresh = () => { setRefreshing(true); loadAll(); };

  const filteredTrainers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? trainers.filter((t) => t.name.toLowerCase().includes(q)) : trainers;
  }, [trainers, search]);

  const popularTrainers = useMemo(() =>
    [...trainers].sort((a, b) => b.rating - a.rating).slice(0, 6), [trainers]);

  const parqRisks = useMemo(() =>
    (health?.parq_data || []).filter((q) => q.answer === "Ya"), [health]);

  const totalCalories = useMemo(() =>
    reports.reduce((sum, r) => sum + (r.calories_burned || 0), 0), [reports]);

  const totalMinutes = useMemo(() =>
    reports.reduce((sum, r) => sum + (r.duration_minutes || 0), 0), [reports]);

  if (loading && !refreshing) {
    return (
      <LinearGradient colors={["#08080A", "#0D0D0D"]} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator color="#E7CA66" size="large" />
          <Text style={{ color: "#666", marginTop: 12, fontSize: 13 }}>Memuat Gym Hub...</Text>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={["#08080A", "#0D0D0D"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={{
          flexDirection: "row", alignItems: "center",
          paddingHorizontal: wp("5%"), paddingVertical: 14, gap: 14,
        }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 38, height: 38, borderRadius: 19,
              backgroundColor: "#1A1A1A", borderWidth: 1, borderColor: "#E7CA6625",
              alignItems: "center", justifyContent: "center",
            }}
          >
            <ArrowLeftIcon size={18} color="#E7CA66" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: wp("5.5%"), letterSpacing: 0.5 }}>
              Gym Training
            </Text>
            <Text style={{ color: "#555", fontSize: 11, marginTop: 1 }}>Pusat aktivitas latihan gym Anda</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/customer/activity")}
            style={{
              backgroundColor: "#E7CA6615", borderWidth: 1, borderColor: "#E7CA6630",
              paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
            }}
          >
            <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "700" }}>My Activity</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: hp("5%") }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" />}
        >

          {/* ── Konfirmasi Selesai Banner ── */}
          {pendingConfirms.length > 0 && (
            <View style={{ marginHorizontal: wp("5%"), marginBottom: 20 }}>
              <LinearGradient
                colors={["#1A1000", "#120C00"]}
                style={{
                  borderRadius: 20, padding: 18,
                  borderWidth: 1, borderColor: "#E7CA6635",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
                  <BellAlertIcon size={18} color="#E7CA66" />
                  <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: wp("3.8%") }}>
                    {pendingConfirms.length} Sesi Selesai — Konfirmasi Anda
                  </Text>
                </View>
                {pendingConfirms.map((ps, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => router.push({
                      pathname: "/customer/feedback",
                      params: {
                        bookingId: ps.bookingId, trainerId: ps.trainerId,
                        coachName: ps.trainerName, category: ps.category,
                        date: ps.sessionDate, time: ps.sessionTime,
                      },
                    })}
                    style={{
                      backgroundColor: "#221500", borderRadius: 14, padding: 14,
                      marginTop: i > 0 ? 8 : 0,
                      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                      borderWidth: 1, borderColor: "#E7CA6620",
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#FDE68A", fontWeight: "700", fontSize: 13 }}>
                        {ps.trainerName}
                      </Text>
                      <Text style={{ color: "#A89060", fontSize: 11, marginTop: 2 }}>
                        {ps.category} • {fmtDate(ps.sessionDate)} {ps.sessionTime}
                      </Text>
                    </View>
                    <View style={{
                      backgroundColor: "#E7CA66", paddingHorizontal: 14,
                      paddingVertical: 7, borderRadius: 20,
                    }}>
                      <Text style={{ color: "#000", fontWeight: "800", fontSize: 11 }}>Konfirmasi</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </LinearGradient>
            </View>
          )}

          {/* ── Stats ── */}
          {reports.length > 0 && (
            <View style={{ paddingHorizontal: wp("5%"), marginBottom: 24 }}>
              <View style={{ flexDirection: "row", gap: 10 }}>
                {[
                  { label: "Total Sesi", value: reports.length, icon: <PlayCircleIcon size={16} color="#E7CA66" />, color: "#E7CA66" },
                  { label: "Total Kalori", value: `${totalCalories.toLocaleString("id-ID")} kkal`, icon: <FireIcon size={16} color="#EF4444" />, color: "#EF4444" },
                  { label: "Total Waktu", value: `${Math.floor(totalMinutes / 60)}j ${totalMinutes % 60}m`, icon: <ClockIcon size={16} color="#3b82f6" />, color: "#3b82f6" },
                ].map((s) => (
                  <View key={s.label} style={{
                    flex: 1, backgroundColor: "#141414", borderRadius: 16,
                    padding: 14, borderWidth: 1, borderColor: s.color + "20",
                    alignItems: "center",
                  }}>
                    {s.icon}
                    <Text style={{ color: "#fff", fontWeight: "800", fontSize: wp("3.2%"), marginTop: 6, textAlign: "center" }}>
                      {String(s.value)}
                    </Text>
                    <Text style={{ color: "#555", fontSize: wp("2.6%"), marginTop: 2, textAlign: "center" }}>{s.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ── Aktivitas Latihan ── */}
          <View style={{ paddingHorizontal: wp("5%"), marginBottom: 28 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: "#E7CA66" }} />
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: wp("4.5%") }}>Riwayat Latihan</Text>
              </View>
              <TouchableOpacity onPress={() => router.push("/customer/activity")}>
                <Text style={{ color: "#E7CA66", fontSize: 12 }}>Lihat Semua</Text>
              </TouchableOpacity>
            </View>

            {reports.length === 0 ? (
              <View style={{
                backgroundColor: "#141414", borderRadius: 20, padding: 32,
                alignItems: "center", borderWidth: 1, borderColor: "#ffffff08",
                borderStyle: "dashed",
              }}>
                <PlayCircleIcon size={40} color="#333" />
                <Text style={{ color: "#555", fontSize: 13, marginTop: 12, fontWeight: "600" }}>
                  Belum ada sesi latihan
                </Text>
                <Text style={{ color: "#444", fontSize: 11, marginTop: 6, textAlign: "center" }}>
                  Booking trainer gym dan mulai perjalanan fitness Anda
                </Text>
              </View>
            ) : (
              reports.slice(0, 4).map((r, i) => (
                <View key={r.id} style={{
                  backgroundColor: "#141414", borderRadius: 16, padding: 16,
                  marginBottom: 10, borderWidth: 1, borderColor: "#E7CA6610",
                }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 13 }}>
                        {r.trainer_name}
                      </Text>
                      <Text style={{ color: "#666", fontSize: 11, marginTop: 2 }}>
                        {fmtDate(r.session_date)} • {r.session_time}
                      </Text>
                    </View>
                    <View style={{ flexDirection: "row", gap: 14 }}>
                      <View style={{ alignItems: "center" }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                          <FireIcon size={11} color="#EF4444" />
                          <Text style={{ color: "#EF4444", fontWeight: "700", fontSize: 13 }}>
                            {r.calories_burned}
                          </Text>
                        </View>
                        <Text style={{ color: "#555", fontSize: 9 }}>kkal</Text>
                      </View>
                      <View style={{ alignItems: "center" }}>
                        <Text style={{ color: "#22c55e", fontWeight: "700", fontSize: 13 }}>{r.duration_minutes}</Text>
                        <Text style={{ color: "#555", fontSize: 9 }}>menit</Text>
                      </View>
                    </View>
                  </View>

                  {r.trainings.length > 0 && (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 10 }}>
                      {r.trainings.slice(0, 4).map((t, ti) => (
                        <View key={ti} style={{
                          backgroundColor: "#E7CA6612", borderRadius: 8,
                          paddingHorizontal: 8, paddingVertical: 3,
                          borderWidth: 1, borderColor: "#E7CA6620",
                        }}>
                          <Text style={{ color: "#E7CA66", fontSize: 10 }}>{t}</Text>
                        </View>
                      ))}
                      {r.trainings.length > 4 && (
                        <Text style={{ color: "#555", fontSize: 10, alignSelf: "center" }}>+{r.trainings.length - 4}</Text>
                      )}
                    </View>
                  )}

                  {r.feedback ? (
                    <View style={{
                      marginTop: 10, backgroundColor: "#1A1A1A", borderRadius: 10,
                      padding: 10, borderLeftWidth: 2, borderLeftColor: "#E7CA66",
                    }}>
                      <Text style={{ color: "#E7CA66", fontSize: 9, fontWeight: "700", marginBottom: 4 }}>
                        FEEDBACK TRAINER
                      </Text>
                      <Text style={{ color: "#aaa", fontSize: 11, lineHeight: 16 }} numberOfLines={2}>
                        {r.feedback}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </View>

          {/* ── Profil Kesehatan ── */}
          <View style={{ paddingHorizontal: wp("5%"), marginBottom: 28 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: "#EF4444" }} />
              <HeartIcon size={16} color="#EF4444" />
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: wp("4.5%") }}>Profil Kesehatan</Text>
            </View>

            {!health ? (
              <View style={{
                backgroundColor: "#141414", borderRadius: 20, padding: 24,
                borderWidth: 1, borderColor: "#ffffff08",
                flexDirection: "row", gap: 16, alignItems: "center",
              }}>
                <View style={{
                  width: 52, height: 52, borderRadius: 26,
                  backgroundColor: "#1A1A1A", alignItems: "center", justifyContent: "center",
                  borderWidth: 1, borderColor: "#333",
                }}>
                  <ClipboardDocumentListIcon size={24} color="#444" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: "#888", fontWeight: "600", fontSize: 13 }}>
                    Belum Terisi
                  </Text>
                  <Text style={{ color: "#555", fontSize: 11, marginTop: 4, lineHeight: 16 }}>
                    Trainer akan mengisi profil kesehatan Anda pada sesi pertama latihan.
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{
                backgroundColor: "#141414", borderRadius: 20,
                borderWidth: 1, borderColor: "#E7CA6610", overflow: "hidden",
              }}>
                {/* Health header */}
                <LinearGradient
                  colors={parqRisks.length > 0 ? ["#1A0505", "#120000"] : ["#051A0A", "#021008"]}
                  style={{ padding: 16 }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <View>
                      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>
                        Diisi oleh: {health.filled_by_trainer_name || "Trainer"}
                      </Text>
                      <Text style={{ color: "#888", fontSize: 10, marginTop: 3 }}>
                        Update: {fmtDate(health.updated_at?.slice(0, 10))}
                      </Text>
                    </View>
                    <View style={{
                      paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
                      backgroundColor: parqRisks.length > 0 ? "#EF444420" : "#10B98120",
                      borderWidth: 1,
                      borderColor: parqRisks.length > 0 ? "#EF444440" : "#10B98140",
                      flexDirection: "row", alignItems: "center", gap: 5,
                    }}>
                      {parqRisks.length > 0
                        ? <ExclamationTriangleIcon size={12} color="#EF4444" />
                        : <ShieldCheckIcon size={12} color="#10B981" />
                      }
                      <Text style={{
                        color: parqRisks.length > 0 ? "#EF4444" : "#10B981",
                        fontSize: 10, fontWeight: "700",
                      }}>
                        {parqRisks.length > 0 ? `${parqRisks.length} Risiko PAR-Q` : "PAR-Q Aman"}
                      </Text>
                    </View>
                  </View>
                </LinearGradient>

                {/* Lifestyle quick view */}
                <View style={{ padding: 16 }}>
                  {(health.lifestyle_data || []).slice(0, 5).map((q, i) => (
                    <View key={i} style={{
                      flexDirection: "row", justifyContent: "space-between",
                      paddingVertical: 8,
                      borderBottomWidth: i < 4 ? 1 : 0,
                      borderBottomColor: "#ffffff08",
                    }}>
                      <Text style={{ color: "#777", fontSize: 11, flex: 1, paddingRight: 8 }} numberOfLines={2}>
                        {q.question}
                      </Text>
                      <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "600", maxWidth: "35%", textAlign: "right" }}>
                        {q.answer}
                      </Text>
                    </View>
                  ))}
                  {(health.lifestyle_data || []).length > 5 && (
                    <Text style={{ color: "#555", fontSize: 11, textAlign: "center", marginTop: 10 }}>
                      +{(health.lifestyle_data || []).length - 5} data lainnya
                    </Text>
                  )}
                </View>
              </View>
            )}
          </View>

          {/* ── Trainer Populer ── */}
          <View style={{ marginBottom: 28 }}>
            <View style={{ paddingHorizontal: wp("5%"), flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: "#E7CA66" }} />
              <StarIcon size={16} color="#E7CA66" />
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: wp("4.5%") }}>Trainer Populer</Text>
            </View>
            <ScrollView
              horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingLeft: wp("5%"), paddingRight: wp("2%") }}
            >
              {popularTrainers.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => router.push({ pathname: "/customer/trainer/detail", params: { id: t.id } })}
                  style={{
                    width: SW * 0.32, backgroundColor: "#141414", borderRadius: 18,
                    padding: 14, marginRight: 10, borderWidth: 1, borderColor: "#E7CA6612",
                    alignItems: "center",
                  }}
                >
                  {t.avatar_url ? (
                    <Image source={{ uri: t.avatar_url }} style={{
                      width: SW * 0.15, height: SW * 0.15, borderRadius: SW * 0.075,
                      borderWidth: 2, borderColor: "#E7CA66",
                    }} />
                  ) : (
                    <View style={{
                      width: SW * 0.15, height: SW * 0.15, borderRadius: SW * 0.075,
                      backgroundColor: "#2A2110", borderWidth: 2, borderColor: "#E7CA66",
                      alignItems: "center", justifyContent: "center",
                    }}>
                      <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: SW * 0.05 }}>
                        {t.name[0]?.toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <Text style={{
                    color: "#fff", fontWeight: "700", fontSize: 12, marginTop: 10,
                    textAlign: "center",
                  }} numberOfLines={2}>{t.name}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 3, marginTop: 5 }}>
                    <StarIcon size={11} color="#E7CA66" />
                    <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "600" }}>
                      {t.rating.toFixed(1)}
                    </Text>
                  </View>
                  {t.distance_km != null && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginTop: 3 }}>
                      <MapPinIcon size={9} color="#666" />
                      <Text style={{ color: "#666", fontSize: 9 }}>{t.distance_km.toFixed(1)} km</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* ── Cari & Temukan Trainer ── */}
          <View style={{ paddingHorizontal: wp("5%"), marginBottom: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: "#3b82f6" }} />
              <UserGroupIcon size={16} color="#3b82f6" />
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: wp("4.5%") }}>Temukan Trainer</Text>
            </View>

            {!location ? (
              <View style={{
                backgroundColor: "#141414", borderRadius: 20, padding: 28,
                borderWidth: 1, borderColor: "#E7CA6618", alignItems: "center",
              }}>
                <View style={{
                  width: 60, height: 60, borderRadius: 30,
                  backgroundColor: "#1A1800", borderWidth: 1, borderColor: "#E7CA6630",
                  alignItems: "center", justifyContent: "center", marginBottom: 14,
                }}>
                  <MapPinIcon size={28} color="#E7CA66" />
                </View>
                <Text style={{ color: "#E7CA66", fontWeight: "800", fontSize: wp("4%"), textAlign: "center" }}>
                  Pilih Lokasi Latihan
                </Text>
                <Text style={{ color: "#666", fontSize: 12, textAlign: "center", marginTop: 8, lineHeight: 18 }}>
                  Tentukan lokasi gym Anda agar kami menampilkan trainer terdekat yang tersedia.
                </Text>
                <TouchableOpacity
                  onPress={() => router.push({
                    pathname: "/customer/location-picker",
                    params: { returnTo: "/customer/gym" },
                  })}
                  style={{ marginTop: 20, borderRadius: 14, overflow: "hidden" }}
                >
                  <LinearGradient
                    colors={["#E7CA66", "#C79B44"]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={{
                      paddingHorizontal: 28, paddingVertical: 12,
                      flexDirection: "row", alignItems: "center", gap: 8,
                    }}
                  >
                    <MapPinIcon size={16} color="#000" />
                    <Text style={{ color: "#000", fontWeight: "800", fontSize: 14 }}>Pilih Lokasi</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Location pill */}
                <View style={{
                  backgroundColor: "#0A1A0A", borderRadius: 12, padding: 12,
                  flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                  borderWidth: 1, borderColor: "#22c55e25", marginBottom: 14,
                }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                    <View style={{
                      width: 28, height: 28, borderRadius: 14,
                      backgroundColor: "#22c55e20", alignItems: "center", justifyContent: "center",
                    }}>
                      <MapPinIcon size={13} color="#22c55e" />
                    </View>
                    <Text style={{ color: "#22c55e", fontSize: 12, flex: 1 }} numberOfLines={1}>
                      {location.placeName || `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => router.push({ pathname: "/customer/location-picker", params: { returnTo: "/customer/gym" } })}
                    style={{
                      paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
                      backgroundColor: "#E7CA6615", borderWidth: 1, borderColor: "#E7CA6625",
                    }}
                  >
                    <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "600" }}>Ubah</Text>
                  </TouchableOpacity>
                </View>

                {/* Search */}
                <View style={{
                  backgroundColor: "#141414", borderRadius: 14, borderWidth: 1,
                  borderColor: "#E7CA6618", flexDirection: "row", alignItems: "center",
                  paddingHorizontal: 14, paddingVertical: 11, marginBottom: 14,
                }}>
                  <MagnifyingGlassIcon size={15} color="#E7CA66" />
                  <TextInput
                    value={search} onChangeText={setSearch}
                    placeholder="Cari nama trainer..."
                    placeholderTextColor="#444"
                    style={{ flex: 1, marginLeft: 10, color: "#fff", fontSize: 13 }}
                  />
                </View>

                {/* Trainer list */}
                {filteredTrainers.length === 0 ? (
                  <View style={{ alignItems: "center", padding: 24 }}>
                    <Text style={{ color: "#555", fontSize: 13 }}>Trainer tidak ditemukan.</Text>
                  </View>
                ) : (
                  filteredTrainers.slice(0, 12).map((t) => (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => router.push({ pathname: "/customer/trainer/detail", params: { id: t.id } })}
                      style={{
                        backgroundColor: "#141414", borderRadius: 16, padding: 14,
                        marginBottom: 10, borderWidth: 1, borderColor: "#E7CA6610",
                        flexDirection: "row", alignItems: "center", gap: 14,
                      }}
                    >
                      {t.avatar_url ? (
                        <Image source={{ uri: t.avatar_url }} style={{
                          width: 48, height: 48, borderRadius: 24,
                          borderWidth: 1, borderColor: "#E7CA66",
                        }} />
                      ) : (
                        <View style={{
                          width: 48, height: 48, borderRadius: 24,
                          backgroundColor: "#2A2110", borderWidth: 1, borderColor: "#E7CA66",
                          alignItems: "center", justifyContent: "center",
                        }}>
                          <Text style={{ color: "#E7CA66", fontWeight: "900", fontSize: 18 }}>
                            {t.name[0]?.toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>{t.name}</Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                            <StarIcon size={11} color="#E7CA66" />
                            <Text style={{ color: "#E7CA66", fontSize: 11 }}>{t.rating.toFixed(1)}</Text>
                          </View>
                          {t.experience_years != null && (
                            <Text style={{ color: "#555", fontSize: 11 }}>{t.experience_years}+ tahun</Text>
                          )}
                          {t.distance_km != null && (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                              <MapPinIcon size={10} color="#666" />
                              <Text style={{ color: "#666", fontSize: 11 }}>{t.distance_km.toFixed(1)} km</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <ChevronRightIcon size={16} color="#333" />
                    </TouchableOpacity>
                  ))
                )}
              </>
            )}
          </View>

        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
