import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from "react-native";
import {
  UserGroupIcon,
  BellIcon,
  ChatBubbleOvalLeftIcon,
  PlayCircleIcon,
  ClockIcon,
  ArrowRightOnRectangleIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  PhoneIcon,
  UserIcon,
  MapPinIcon,
  UserCircleIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  CheckBadgeIcon,
} from "react-native-heroicons/solid";
import {
  CheckCircleIcon,
  StarIcon,
  ChartBarIcon,
} from "react-native-heroicons/outline";
import { LinearGradient } from "expo-linear-gradient";
import { LineChart } from "react-native-chart-kit";
import { useRouter } from "expo-router";
import { useProfile } from "@hooks/useProfile";
import { supabase } from "@lib/supabase";

type VerificationStatus = "approved" | "pending" | "unverified";

function mapVerificationStatus(raw?: string | null): VerificationStatus {
  if (raw === "approved") return "approved";
  if (raw === "pending") return "pending";
  return "unverified";
}

export default function HomeScreen() {
  const router = useRouter();
  const { loading, user, profile } = useProfile();
  const screenWidth = Dimensions.get("window").width - 60;

  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus>("unverified");
  const [verifLoading, setVerifLoading] = useState<boolean>(true);

  const chartData = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    datasets: [{ data: [60, 90, 120, 150, 180, 220] }],
  };

  // ==== FETCH + REALTIME VERIFICATION STATUS ====
  useEffect(() => {
    if (!user?.id) {
      setVerificationStatus("unverified");
      setVerifLoading(false);
      return;
    }

    let isMounted = true;

    const loadInitial = async () => {
      try {
        const { data, error } = await supabase
          .from("verifications")
          .select("status")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!isMounted) return;

        if (error && error.code !== "PGRST116") {
          console.log("verification fetch error:", error);
          setVerificationStatus("unverified");
        } else if (!data) {
          setVerificationStatus("unverified");
        } else {
          setVerificationStatus(mapVerificationStatus(data.status));
        }
      } catch (e) {
        if (!isMounted) return;
        console.log("verification fetch fatal:", e);
        setVerificationStatus("unverified");
      } finally {
        if (isMounted) setVerifLoading(false);
      }
    };

    loadInitial();

    // Realtime subscription
    const channel = supabase
      .channel(`trainer-verification-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*", // INSERT | UPDATE | DELETE
          schema: "public",
          table: "verifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          // console.log("Realtime verif payload", payload);

          if (!isMounted) return;

          if (payload.eventType === "DELETE") {
            // row verifications dihapus -> unverified
            setVerificationStatus("unverified");
            return;
          }

          // INSERT / UPDATE → pakai payload.new.status
          const nextStatus = mapVerificationStatus(
            (payload as any)?.new?.status
          );
          setVerificationStatus(nextStatus);
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          // opsional: console log
          // console.log("Subscribed to trainer verification realtime");
        }
      });

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  if (loading) {
    return (
      <View className="flex-1 bg-black items-center justify-center">
        <Text className="text-[#d6b25e] text-lg">Loading profile...</Text>
      </View>
    );
  }

  const avatar =
    profile?.avatar_url || "https://i.pravatar.cc/150?img=5";
  const name =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    "Unknown";
  const email = user?.email || "No email";
  const phone = profile?.phone || "-";
  const address = profile?.address || "-";
  const gender = profile?.gender || "-";
  const bio = profile?.bio || "Belum ada bio.";

  return (
    <LinearGradient
      colors={["#000000", "#0D0D0D", "#1A1A1A"]}
      style={{ flex: 1, paddingTop: 50 }}
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* HEADER */}
        <View className="flex-row justify-between items-center px-6 mb-6">
          <View>
            <Text className="text-white text-2xl font-bold tracking-wide">
              Welcome Back,
            </Text>
            <Text className="text-[#d6b25e] text-xl font-semibold">
              {name} 👋
            </Text>
          </View>

          <View className="flex-row items-center space-x-3">
            <TouchableOpacity
              onPress={() => router.push("/trainer/profile/")}
              className="bg-[#1A1A1A] p-3 mr-2 rounded-full"
            >
              <Cog6ToothIcon color="#d6b25e" size={22} />
            </TouchableOpacity>

            <TouchableOpacity className="bg-[#1A1A1A] p-3 rounded-full">
              <BellIcon color="#d6b25e" size={24} />
              <View className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-red-500" />
            </TouchableOpacity>
          </View>
        </View>

        {/* PROFILE OVERVIEW */}
        <TouchableOpacity
          onPress={() => router.push("/trainer/profile/edit")}
        >
          <View className="bg-[#111111] mx-6 p-5 rounded-3xl shadow-lg shadow-black/40 mb-6">
            {/* Header Profile Section */}
            <View className="flex-row items-center mb-5">
              <Image
                source={{ uri: avatar }}
                className="w-20 h-20 rounded-full mr-4 border-2 border-[#d6b25e]"
              />
              <View className="flex-1">
                <Text className="text-white text-xl font-extrabold tracking-wide">
                  {name}
                </Text>
                <View className="flex-row items-center space-x-1">
                  <UserIcon color="#d6b25e" size={16} />
                  <Text className="text-gray-400 text-sm">
                    Elite Trainer
                  </Text>
                </View>
                <View className="mt-2 bg-[#1e1e1e] h-2 rounded-full overflow-hidden">
                  <View className="bg-[#d6b25e] h-2 w-[80%]" />
                </View>
              </View>
            </View>

            {/* Info Divider */}
            <View className="border-t border-[#2a2a2a] mb-4" />

            {/* Profile Information */}
            <View className="space-y-3">
              <View className="flex-row items-center">
                <EnvelopeIcon color="#d6b25e" size={18} />
                <Text className="text-gray-300 text-sm ml-2">
                  <Text className="text-[#d6b25e] font-semibold">
                    Email:{" "}
                  </Text>
                  {email}
                </Text>
              </View>

              <View className="flex-row items-center">
                <PhoneIcon color="#d6b25e" size={18} />
                <Text className="text-gray-300 text-sm ml-2">
                  <Text className="text-[#d6b25e] font-semibold">
                    Phone:{" "}
                  </Text>
                  {phone}
                </Text>
              </View>

              <View className="flex-row items-start">
                <MapPinIcon color="#d6b25e" size={18} />
                <Text className="text-gray-300 text-sm ml-2 flex-1">
                  <Text className="text-[#d6b25e] font-semibold">
                    Address:{" "}
                  </Text>
                  {address}
                </Text>
              </View>

              <View className="flex-row items-center">
                <UserCircleIcon color="#d6b25e" size={18} />
                <Text className="text-gray-300 text-sm ml-2">
                  <Text className="text-[#d6b25e] font-semibold">
                    Gender:{" "}
                  </Text>
                  {gender}
                </Text>
              </View>

              <View className="flex-row items-start">
                <DocumentTextIcon color="#d6b25e" size={18} />
                <Text className="text-gray-300 text-sm ml-2 flex-1 leading-5">
                  <Text className="text-[#d6b25e] font-semibold">
                    Bio:{" "}
                  </Text>
                  {bio}
                </Text>
              </View>

              {/* VERIFICATION BADGE (REALTIME) */}
              <View className="flex-row items-center mt-2 space-x-2">
                {verifLoading ? (
                  <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-[#444]/40">
                    <ClockIcon color="#d6b25e" size={16} />
                    <Text className="text-gray-300 ml-2 text-xs">
                      Checking verification...
                    </Text>
                  </View>
                ) : verificationStatus === "approved" ? (
                  <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-[#22c55e]/60">
                    <CheckBadgeIcon color="#22c55e" size={18} />
                    <Text className="text-green-400 ml-2 font-semibold text-sm">
                      Verified
                    </Text>
                  </View>
                ) : verificationStatus === "pending" ? (
                  <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-yellow-500/60">
                    <ExclamationTriangleIcon
                      color="#facc15"
                      size={18}
                    />
                    <Text className="text-yellow-400 ml-2 font-semibold text-sm">
                      Pending Verification
                    </Text>
                  </View>
                ) : (
                  <View className="flex-row items-center bg-[#1b1b1b]/70 px-3 py-1.5 rounded-full border border-red-500/60">
                    <ExclamationTriangleIcon
                      color="#f87171"
                      size={18}
                    />
                    <Text className="text-red-400 ml-2 font-semibold text-sm">
                      Unverified
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </TouchableOpacity>

        {/* MENU GRID */}
        <View className="mx-6 mb-8">
          <Text className="text-white text-lg font-semibold mb-4">
            Quick Access
          </Text>
          <View className="flex-row flex-wrap justify-between">
            {[
              {
                label: "Messages",
                icon: ChatBubbleOvalLeftIcon,
                route: "/trainer/messages",
              },
              {
                label: "History",
                icon: ClockIcon,
                route: "/trainer/history",
              },
              {
                label: "Videos",
                icon: PlayCircleIcon,
                route: "/trainer/videos",
              },
              {
                label: "Reschedule",
                icon: ArrowRightOnRectangleIcon,
                route: "/trainer/reschedule",
              },
            ].map((item, index) => {
              const Icon = item.icon;
              return (
                <TouchableOpacity
                  key={index}
                  onPress={() => router.push(item.route)}
                  className="bg-[#111111] w-[47%] mb-4 p-4 rounded-2xl items-center shadow-md shadow-black/40"
                >
                  <Icon color="#d6b25e" size={28} />
                  <Text className="text-gray-300 mt-2 font-semibold text-sm">
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* STATS OVERVIEW */}
        <View className="flex-row justify-between mx-6 mb-8">
          {[
            { label: "Points", value: "320", icon: StarIcon },
            { label: "Sessions", value: "12", icon: ClockIcon },
            { label: "Customers", value: "8", icon: UserGroupIcon },
            { label: "Income", value: "$540", icon: ChartBarIcon },
          ].map((item, index) => {
            const Icon = item.icon;
            return (
              <View
                key={index}
                className="bg-[#111111] p-3 rounded-2xl w-[22%] items-center shadow-md shadow-black/40"
              >
                <Icon color="#d6b25e" size={22} />
                <Text className="text-[#d6b25e] text-lg font-bold mt-1">
                  {item.value}
                </Text>
                <Text className="text-gray-400 text-xs">
                  {item.label}
                </Text>
              </View>
            );
          })}
        </View>

        {/* TODAY’S SESSION */}
        <View className="bg-[#111111] mx-6 p-5 rounded-3xl mb-8 shadow-lg shadow-black/50">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-white font-semibold text-lg">
              Today’s Session
            </Text>
            <Text className="text-gray-400 text-sm">12:30 PM</Text>
          </View>
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Image
                source={{
                  uri: "https://i.pravatar.cc/150?img=11",
                }}
                className="w-10 h-10 rounded-full mr-3"
              />
              <View>
                <Text className="text-white font-semibold text-sm">
                  John Doe
                </Text>
                <Text className="text-gray-400 text-xs">
                  Weight Training
                </Text>
              </View>
            </View>
            <TouchableOpacity className="bg-[#d6b25e] px-4 py-2 rounded-xl">
              <Text className="text-black font-bold text-sm">
                Start Now
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* WEEKLY INCOME CHART */}
        <View className="bg-[#111111] mx-6 p-5 rounded-3xl mb-8 shadow-lg shadow-black/40">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-white text-lg font-semibold">
              Weekly Income
            </Text>
            <Text className="text-[#d6b25e] text-sm font-semibold">
              +12.4%
            </Text>
          </View>
          <LineChart
            data={chartData}
            width={screenWidth}
            height={220}
            bezier
            withInnerLines={false}
            withOuterLines={false}
            chartConfig={{
              backgroundGradientFrom: "#111111",
              backgroundGradientTo: "#111111",
              color: (opacity = 1) =>
                `rgba(214, 178, 94, ${opacity})`,
              propsForDots: {
                r: "4",
                strokeWidth: "2",
                stroke: "#d6b25e",
              },
            }}
            style={{
              borderRadius: 16,
            }}
          />
        </View>

        {/* ACHIEVEMENTS */}
        <View className="mx-6 mb-8">
          <Text className="text-white text-lg font-semibold mb-4">
            Achievements
          </Text>
          <View className="flex-row justify-between">
            {[
              { label: "Top Rated", icon: StarIcon },
              { label: "100 Sessions", icon: CheckCircleIcon },
              { label: "5K Income", icon: ChartBarIcon },
            ].map((badge, index) => {
              const Icon = badge.icon;
              return (
                <View
                  key={index}
                  className="bg-[#111111] p-4 rounded-2xl items-center w-[30%] shadow-md shadow-black/40"
                >
                  <Icon color="#d6b25e" size={26} />
                  <Text className="text-[#d6b25e] font-semibold text-sm mt-2">
                    {badge.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* TOP CUSTOMERS */}
        <View className="bg-[#111111] mx-6 p-5 rounded-3xl mb-24 shadow-lg shadow-black/40">
          <View className="flex-row justify-between mb-3">
            <Text className="text-white text-lg font-semibold">
              New Customers
            </Text>
            <TouchableOpacity>
              <Text className="text-[#d6b25e] text-xs font-semibold">
                View All →
              </Text>
            </TouchableOpacity>
          </View>

          {["Lisa Park", "Michael Ray", "Sophie L"].map(
            (name, i) => (
              <View
                key={i}
                className="flex-row justify-between items-center mb-3 bg-[#1a1a1a] p-3 rounded-2xl"
              >
                <View className="flex-row items-center">
                  <Image
                    source={{
                      uri: `https://i.pravatar.cc/150?img=${
                        i + 20
                      }`,
                    }}
                    className="w-10 h-10 rounded-full mr-3"
                  />
                  <View>
                    <Text className="text-white font-semibold text-sm">
                      {name}
                    </Text>
                    <Text className="text-gray-400 text-xs">
                      5 Sessions
                    </Text>
                  </View>
                </View>
                <StarIcon color="#d6b25e" size={18} />
              </View>
            )
          )}
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
