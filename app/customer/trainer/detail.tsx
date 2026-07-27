// app/customer/coach/detail.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, Image, TouchableOpacity, ScrollView, Dimensions,
  StyleSheet, ActivityIndicator, RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon, ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/outline";
import { Navbar } from "@ui/Navbar";
import { router, useLocalSearchParams } from "expo-router";
import HeaderActions from "@ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useWorkoutLocation } from "@hooks/customer/useWorkoutLocation";
import { useSpecializationsRealtime } from "@hooks/useSpecializationsRealtime";

const { width } = Dimensions.get("window");

type CoachLocation = { latitude: number; longitude: number; is_default?: boolean; };

type CoachDetail = {
  id: string;
  name: string;
  avatar_url: string | null;
  rating: number;
  experience_years: number | null;
  bio?: string | null;
  locations: CoachLocation[];
};

const toRad = (deg: number) => (deg * Math.PI) / 180;
const distanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371.0088;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export default function CoachDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [coach, setCoach] = useState<CoachDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [navHeight, setNavHeight] = useState(0);
  const { location: workoutLoc } = useWorkoutLocation();

  // 🔴 Realtime services (trainer_specializations)
  const { items: services, loading: loadingServices, reload: reloadServices } = useSpecializationsRealtime(id);

  // ===== LOAD DETAIL COACH (profile + trainer meta) =====
  const loadCoach = useCallback(async (silent = false) => {
    if (!id) return;
    try {
      if (!silent) setLoading(true);
      const { data: trainer } = await supabase
        .from("trainer")
        .select("id, rating, experience_years, locations")
        .eq("id", id)
        .maybeSingle();

      const { data: profile } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, bio")
        .eq("id", id)
        .maybeSingle();

      if (!trainer) { setCoach(null); return; }

      const locations: CoachLocation[] = Array.isArray(trainer.locations)
        ? trainer.locations
          .filter((l: any) => typeof l.latitude === "number" && typeof l.longitude === "number")
          .map((l: any) => ({ latitude: l.latitude, longitude: l.longitude, is_default: !!l.is_default }))
        : [];

      setCoach({
        id: trainer.id,
        name: profile?.full_name || "Unknown Coach",
        avatar_url: profile?.avatar_url ?? null,
        rating: Number(trainer.rating ?? 0),
        experience_years: typeof trainer.experience_years === "number" ? trainer.experience_years : null,
        bio: profile?.bio ?? null,
        locations,
      });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCoach();
  }, [loadCoach]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadCoach(true), reloadServices()]);
    setRefreshing(false);
  }, [loadCoach, reloadServices]);

  // ===== Derivasi dari services realtime =====
  const categories = useMemo(() => {
    return Array.from(
      new Set(
        services
          .filter(s => s.status === "Verified" && s.category_name)
          .map(s => s.category_name as string)
      )
    );
  }, [services]);

  const totalApproved = useMemo(
    () => services.filter(s => s.status === "Verified").length,
    [services]
  );

  const cheapestVerified = useMemo(() => {
    const verified = services.filter(s => s.status === "Verified");
    if (verified.length === 0) return null;
    // pilih yg punya price terkecil (null dianggap besar)
    return verified
      .slice()
      .sort((a, b) => (a.price ?? Number.POSITIVE_INFINITY) - (b.price ?? Number.POSITIVE_INFINITY))[0];
  }, [services]);

  // ===== HITUNG JARAK =====
  const distanceText = useMemo(() => {
    if (!coach || !workoutLoc || !coach.locations.length) return null;
    const { latitude: clat, longitude: clon } = workoutLoc;
    const min = coach.locations.reduce((acc, loc) => {
      const d = distanceKm(clat, clon, loc.latitude, loc.longitude);
      return d < acc ? d : acc;
    }, Number.POSITIVE_INFINITY);
    return Number.isFinite(min) ? `${min.toFixed(1)} km dari lokasi gym` : null;
  }, [coach, workoutLoc]);

  // ===== UI STATE =====
  if (loading) {
    return (
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator color="#D6B24E" />
        <Text className="text-neutral-400 text-xs mt-2">Memuat detail coach...</Text>
      </LinearGradient>
    );
  }

  if (!coach) {
    return (
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
        <HeaderActions backTo="/customer/coach" showChatDot={false} onPressChat={() => router.push("/customer/message/TrainerChatList")} />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-neutral-300 text-sm text-center">Coach tidak ditemukan atau sudah tidak aktif.</Text>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} style={{ flex: 1 }}>
      {/* HEADER */}
      <HeaderActions backTo="/customer/trainer" showChatDot={true} onPressChat={() => router.push("/customer/message/CustomerChatList")} />

      {/* MAIN CONTENT */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: navHeight + 32, paddingHorizontal: 20, paddingTop: 150 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
      >
        {/* COACH CARD */}
        <View className="bg-[#121010] rounded-3xl p-5 items-center shadow-lg shadow-black/40">
          <Image
            source={{ uri: coach.avatar_url || "https://ui-avatars.com/api/?name=" + encodeURIComponent(coach.name) }}
            className="w-full rounded-3xl mb-4"
            style={{ height: width * 0.8, resizeMode: "cover" }}
          />
          <Text className="text-[#D6B24E] text-2xl font-bold tracking-wide text-center">{coach.name}</Text>

          <Text className="text-white/70 text-sm mt-1 font-medium text-center">
            {categories.length ? categories.join(" • ") : "Personal Coach"}
          </Text>

          {/* Rating + Experience */}
          <View className="flex-row items-center mt-2">
            <StarIcon size={18} color="#FFD700" />
            <Text className="text-white ml-1 font-medium">{coach.rating.toFixed(1)}</Text>
            {typeof coach.experience_years === "number" && (
              <Text className="text-white/60 ml-3 text-xs">{coach.experience_years} tahun pengalaman</Text>
            )}
          </View>

          {/* Distance */}
          {distanceText && <Text className="text-[10px] text-neutral-400 mt-1">{distanceText}</Text>}

          <Text className="text-white/70 text-center mt-4 text-sm leading-5 px-2">
            {coach.bio ?? "Coach profesional yang siap membantu kamu mencapai target kebugaran dengan program yang terstruktur dan personal."}
          </Text>
        </View>

        {/* SERVICES (Realtime) */}
        <View className="mt-8">
          <Text className="text-white text-lg font-semibold mb-4">Services</Text>

          {loadingServices ? (
            <Text className="text-neutral-400 text-sm">Memuat layanan...</Text>
          ) : services.length === 0 ? (
            <Text className="text-neutral-500 text-sm">Coach ini belum memiliki layanan aktif.</Text>
          ) : (
            <View className="flex-row justify-between flex-wrap">
              {services.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  activeOpacity={0.85}
                  className="bg-[#3A3324] rounded-2xl px-4 py-4 w-[48%] mb-3 border border-[#E7CA66]/20"
                  onPress={() =>
                    router.push({
                      pathname: "/customer/booking",
                      params: {
                        coachId: coach.id,
                        serviceCategoryId: s.category_id,
                        serviceCategoryName: s.category_name ?? "",
                        serviceDuration: String(s.session_minutes ?? 60),
                      },
                    })
                  }
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[#D6B24E] font-semibold text-[13px] mr-2 flex-1">
                      {s.category_name || "Service"}
                    </Text>
                    {/* Badge durasi */}
                    <View className="px-2 py-1 rounded-full bg-[#E7CA66]">
                      <Text className="text-black text-[10px] font-semibold">
                        ⏱ {s.session_minutes ?? 60} m
                      </Text>
                    </View>
                  </View>

                  {typeof s.price === "number" ? (
                    <Text className="text-white text-xs">Rp {s.price.toLocaleString("id-ID")} / session</Text>
                  ) : (
                    <Text className="text-white/60 text-[10px]">Harga akan dikonfirmasi oleh coach</Text>
                  )}

                  <View className="mt-2">
                    <Text
                      className={`text-[10px] ${s.status === "Verified" ? "text-emerald-300" : s.status === "Pending Delete" ? "text-red-300" : "text-yellow-300"
                        }`}
                    >
                      {s.status}
                    </Text>
                  </View>

                  <Text className="text-[10px] text-[#D6B24E] mt-2">Pilih layanan ini →</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* EXPERIENCE & META */}
        <View className="mt-8 flex-row justify-between bg-[#1A1812] rounded-3xl py-5 px-2">
          <View className="items-center flex-1">
            <Text className="text-[#D6B24E] text-lg font-bold">{coach.experience_years ?? "0"}</Text>
            <Text className="text-white/70 text-xs mt-1 text-center">Years Experience</Text>
          </View>
          <View className="items-center flex-1">
            <Text className="text-[#D6B24E] text-lg font-bold">{totalApproved}</Text>
            <Text className="text-white/70 text-xs mt-1 text-center">Active Services</Text>
          </View>
          <View className="items-center flex-1">
            <Text className="text-[#D6B24E] text-lg font-bold">{coach.rating.toFixed(1)}</Text>
            <Text className="text-white/70 text-xs mt-1 text-center">Avg Rating</Text>
          </View>
        </View>

        {/* ACTION BUTTONS */}
        <View style={styles.buttonContainer}>
          <LinearGradient colors={["#D6B24E", "#9A7B28"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradientContainer}>
            <TouchableOpacity
              style={[styles.button, styles.leftButton]}
              onPress={() => {
                // arahkan ke chat coach
                router.push({ pathname: "/customer/message/CustomerChatList", params: { coachId: coach.id } });
              }}
            >
              <View className="flex-row items-center">
                <ChatBubbleOvalLeftEllipsisIcon size={18} color="#000" style={{ marginRight: 6 }} />
                <Text style={styles.buttonText}>Chat</Text>
              </View>
            </TouchableOpacity>

            {/* Book Now → pilih service terverifikasi termurah (fallback: pertama pada list) */}
            <TouchableOpacity
              style={[styles.button, styles.rightButton]}
              onPress={() => {
                const choice =
                  cheapestVerified ??
                  (services.length ? services[0] : null);
                router.push({
                  pathname: "/customer/booking",
                  params: {
                    coachId: coach.id,
                    ...(choice
                      ? {
                        serviceCategoryId: choice.category_id,
                        serviceCategoryName: choice.category_name ?? "",
                        serviceDuration: String(choice.session_minutes ?? 60),
                      }
                      : {}),
                  },
                });
              }}
            >
              <Text style={styles.buttonText}>Book Now</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </ScrollView>

      {/* BOTTOM NAVBAR */}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 12 }} onLayout={(e) => setNavHeight(e.nativeEvent.layout.height)}>
        <Navbar />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  buttonContainer: { marginTop: 40, width: "100%", alignItems: "center" },
  gradientContainer: {
    flexDirection: "row",
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#D6B24E",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  button: { flex: 1, paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  leftButton: { borderRightWidth: 1, borderRightColor: "rgba(0,0,0,0.2)" },
  rightButton: {},
  buttonText: { color: "#000", fontWeight: "bold", fontSize: 16, letterSpacing: 0.5 },
});
