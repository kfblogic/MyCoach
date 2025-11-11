// app/customer/coach/detail.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  StarIcon,
  ChatBubbleOvalLeftEllipsisIcon,
} from "react-native-heroicons/outline";
import { Navbar } from "@ui/Navbar";
import { router, useLocalSearchParams } from "expo-router";
import HeaderActions from "my-coach/components/ui/BackChatHeader";
import { supabase } from "@lib/supabase";
import { useCustomerLocations } from "@hooks/useCustomerLocations";

const { width } = Dimensions.get("window");

type CoachSpec = {
  id: string;
  category_id: string;
  category_name: string;
  price: number | null;
};

type CoachLocation = {
  latitude: number;
  longitude: number;
  is_default?: boolean;
};

type CoachDetail = {
  id: string;
  name: string;
  avatar_url: string | null;
  rating: number;
  experience_years: number | null;
  bio?: string | null;
  total_approved_services: number;
  categories: string[];
  locations: CoachLocation[];
  specs: CoachSpec[];
};

const toRad = (deg: number) => (deg * Math.PI) / 180;
const distanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371.0088;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export default function CoachDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [coach, setCoach] = useState<CoachDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [navHeight, setNavHeight] = useState(0);

  const { defaultAddress } = useCustomerLocations();

  // ===== LOAD DETAIL COACH =====
  useEffect(() => {
    if (!id) return;

    (async () => {
      try {
        setLoading(true);

        // trainer
        const { data: trainer, error: tErr } = await supabase
          .from("trainer")
          .select("id, rating, experience_years, locations")
          .eq("id", id)
          .maybeSingle();

        if (tErr) {
          console.error("load trainer detail error", tErr);
          setCoach(null);
          return;
        }
        if (!trainer) {
          setCoach(null);
          return;
        }

        // profile
        const { data: profile, error: pErr } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url, bio")
          .eq("id", id)
          .maybeSingle();

        if (pErr) {
          console.error("load profile detail error", pErr);
        }

        // specializations + categories
        const { data: specs, error: sErr } = await supabase
          .from("trainer_specializations")
          .select(
            `
            id,
            status,
            price,
            service_categories (
              id,
              name
            )
          `
          )
          .eq("trainer_id", id);

        if (sErr) {
          console.error("load specs detail error", sErr);
        }

        const approvedSpecs =
          (specs || []).filter(
            (s: any) => s.status === "approved" && s.service_categories
          ) ?? [];

        const specMapped: CoachSpec[] = approvedSpecs.map((s: any) => ({
          id: s.id,
          category_id: s.service_categories.id,
          category_name: s.service_categories.name,
          price: s.price ?? null,
        }));

        const categories = Array.from(
          new Set(specMapped.map((s) => s.category_name))
        );

        const locations: CoachLocation[] = Array.isArray(trainer.locations)
          ? trainer.locations
              .filter(
                (l: any) =>
                  typeof l.latitude === "number" &&
                  typeof l.longitude === "number"
              )
              .map((l: any) => ({
                latitude: l.latitude,
                longitude: l.longitude,
                is_default: !!l.is_default,
              }))
          : [];

        setCoach({
          id: trainer.id,
          name: profile?.full_name || "Unknown Coach",
          avatar_url: profile?.avatar_url ?? null,
          rating: Number(trainer.rating ?? 0),
          experience_years:
            typeof trainer.experience_years === "number"
              ? trainer.experience_years
              : null,
          bio: profile?.bio ?? null,
          total_approved_services: approvedSpecs.length,
          categories,
          locations,
          specs: specMapped,
        });
      } catch (e) {
        console.error("coach detail exception", e);
        setCoach(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  // ===== HITUNG JARAK DARI DEFAULT CUSTOMER (MIN DARI LOKASI TRAINER) =====
  const distanceText = useMemo(() => {
    if (!coach || !defaultAddress || !coach.locations.length) return null;
    const { latitude: clat, longitude: clon } = defaultAddress.raw;

    const min = coach.locations.reduce((acc, loc) => {
      const d = distanceKm(clat, clon, loc.latitude, loc.longitude);
      return d < acc ? d : acc;
    }, Number.POSITIVE_INFINITY);

    if (!Number.isFinite(min)) return null;
    return `${min.toFixed(1)} km dari lokasi kamu`;
  }, [coach, defaultAddress]);

  // ===== UI STATE =====
  if (loading) {
    return (
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
      >
        <ActivityIndicator color="#D6B24E" />
        <Text className="text-neutral-400 text-xs mt-2">
          Memuat detail coach...
        </Text>
      </LinearGradient>
    );
  }

  if (!coach) {
    return (
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1 }}
      >
        <HeaderActions
          backTo="/customer/coach"
          showChatDot={false}
          onPressChat={() => {}}
        />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-neutral-300 text-sm text-center">
            Coach tidak ditemukan atau sudah tidak aktif.
          </Text>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      {/* HEADER */}
      <HeaderActions
        backTo="/customer/coach"
        showChatDot={true}
        onPressChat={() => console.log("chat with", coach.id)}
      />

      {/* MAIN CONTENT */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: navHeight + 32,
          paddingHorizontal: 20,
          paddingTop: 150,
        }}
      >
        {/* COACH CARD */}
        <View className="bg-[#121010] rounded-3xl p-5 items-center shadow-lg shadow-black/40">
          <Image
            source={{
              uri:
                coach.avatar_url ||
                "https://ui-avatars.com/api/?name=" +
                  encodeURIComponent(coach.name),
            }}
            className="w-full rounded-3xl mb-4"
            style={{
              height: width * 0.8,
              resizeMode: "cover",
            }}
          />

          <Text className="text-[#D6B24E] text-2xl font-bold tracking-wide text-center">
            {coach.name}
          </Text>

          <Text className="text-white/70 text-sm mt-1 font-medium text-center">
            {coach.categories.length
              ? coach.categories.join(" • ")
              : "Personal Coach"}
          </Text>

          {/* Rating + Experience */}
          <View className="flex-row items-center mt-2">
            <StarIcon size={18} color="#FFD700" />
            <Text className="text-white ml-1 font-medium">
              {coach.rating.toFixed(1)}
            </Text>
            {typeof coach.experience_years === "number" && (
              <Text className="text-white/60 ml-3 text-xs">
                {coach.experience_years} tahun pengalaman
              </Text>
            )}
          </View>

          {/* Distance */}
          {distanceText && (
            <Text className="text-[10px] text-neutral-400 mt-1">
              {distanceText}
            </Text>
          )}

          {/* Description / Bio */}
          <Text className="text-white/70 text-center mt-4 text-sm leading-5 px-2">
            {coach.bio
              ? coach.bio
              : "Coach profesional yang siap membantu kamu mencapai target kebugaran dengan program yang terstruktur dan personal."}
          </Text>
        </View>

        {/* SERVICES */}
        <View className="mt-8">
          <Text className="text-white text-lg font-semibold mb-4">
            Services
          </Text>

          {coach.specs.length === 0 ? (
            <Text className="text-neutral-500 text-sm">
              Coach ini belum memiliki layanan aktif.
            </Text>
          ) : (
            <View className="flex-row justify-between flex-wrap">
              {coach.specs.map((s) => (
                <View
                  key={s.id}
                  className="bg-[#3A3324] rounded-2xl px-4 py-4 w-[48%] mb-3"
                >
                  <Text className="text-[#D6B24E] font-semibold text-[13px] mb-1">
                    {s.category_name}
                  </Text>
                  {typeof s.price === "number" ? (
                    <Text className="text-white text-xs">
                      Rp {s.price.toLocaleString("id-ID")} / session
                    </Text>
                  ) : (
                    <Text className="text-white/60 text-[10px]">
                      Harga akan dikonfirmasi oleh coach
                    </Text>
                  )}
                </View>
              ))}

              {/* Contoh slot tambahan: bisa diisi nanti */}
              <View className="bg-[#3A3324] rounded-2xl px-4 py-4 w-[48%] mb-3 justify-center items-center">
                <Text className="text-[#D6B24E] font-semibold text-sm text-center">
                  Coach Video
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* EXPERIENCE & META */}
        <View className="mt-8 flex-row justify-between bg-[#1A1812] rounded-3xl py-5 px-2">
          <View className="items-center flex-1">
            <Text className="text-[#D6B24E] text-lg font-bold">
              {coach.experience_years ?? "0"}
            </Text>
            <Text className="text-white/70 text-xs mt-1 text-center">
              Years Experience
            </Text>
          </View>
          <View className="items-center flex-1">
            <Text className="text-[#D6B24E] text-lg font-bold">
              {coach.total_approved_services}
            </Text>
            <Text className="text-white/70 text-xs mt-1 text-center">
              Active Services
            </Text>
          </View>
          <View className="items-center flex-1">
            <Text className="text-[#D6B24E] text-lg font-bold">
              {coach.rating.toFixed(1)}
            </Text>
            <Text className="text-white/70 text-xs mt-1 text-center">
              Avg Rating
            </Text>
          </View>
        </View>

        {/* ACTION BUTTONS */}
        <View style={styles.buttonContainer}>
          <LinearGradient
            colors={["#D6B24E", "#9A7B28"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradientContainer}
          >
            <TouchableOpacity
              style={[styles.button, styles.leftButton]}
              onPress={() => {
                // TODO: arahkan ke halaman chat dengan coach.id
                console.log("chat coach", coach.id);
              }}
            >
              <View className="flex-row items-center">
                <ChatBubbleOvalLeftEllipsisIcon
                  size={18}
                  color="#000"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.buttonText}>Chat</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.rightButton]}
              onPress={() =>
                router.push({
                  pathname: "/customer/booking",
                  params: { coachId: coach.id },
                })
              }
            >
              <Text style={styles.buttonText}>Book Now</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </ScrollView>

      {/* BOTTOM NAVBAR */}
      <View
        style={{ position: "absolute", left: 0, right: 0, bottom: 12 }}
        onLayout={(e) => setNavHeight(e.nativeEvent.layout.height)}
      >
        <Navbar />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  buttonContainer: {
    marginTop: 40,
    width: "100%",
    alignItems: "center",
  },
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
  button: {
    flex: 1,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  leftButton: {
    borderRightWidth: 1,
    borderRightColor: "rgba(0,0,0,0.2)",
  },
  rightButton: {},
  buttonText: {
    color: "#000",
    fontWeight: "bold",
    fontSize: 16,
    letterSpacing: 0.5,
  },
});
