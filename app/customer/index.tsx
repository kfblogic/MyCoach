import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { Navbar } from "@ui/Navbar";
import {
  AdjustmentsHorizontalIcon,
  ChevronRightIcon,
  GiftIcon,
  MagnifyingGlassIcon,
  StarIcon,
  UserIcon,
  BoltIcon,
} from "react-native-heroicons/solid";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useProfile } from "@hooks/useProfile";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { useCoachesRealtime } from "@hooks/useCoachesRealtime";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

const videos = [
  {
    id: "1",
    name: "Hendra K",
    role: "Fitness Trainer",
    image:
      "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "2",
    name: "Wardha",
    role: "Yoga Instructor",
    image:
      "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "3",
    name: "Kevin",
    role: "Cardio Coach",
    image:
      "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80",
  },
];

export default function HomeScreen() {
  const [search, setSearch] = useState("");
  const [selectedMainCategory, setSelectedMainCategory] = useState<
    string | null
  >(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  const dummyPoints = 120;

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => v.name.toLowerCase().includes(q));
  }, [search]);

  const CARD_GUTTER = 16;
  const CARD_WIDTH = Math.floor((SCREEN_WIDTH - CARD_GUTTER * 3) / 2);

  const { user, profile } = useProfile();
  const rawName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email || "";
  const firstName = rawName?.split(" ")[0] || "Friend";

  const { groups, loading: loadingCategories } = useCategoriesRealtime();
  const { bestCoachOfWeek } = useCoachesRealtime();

  const activeGroup =
    groups.find((g) => g.id === selectedMainCategory) || groups[0];

  const handleSearchChange = (text: string) => {
    setSearch(text);
    const trimmed = text;
    if (trimmed.length > 0) {
      router.replace({
        pathname: "/customer/coach",
        params: { search: trimmed },
      });
    }
  };

  const handleSearchSubmit = () => {
    const q = search.trim();
    router.push({
      pathname: "/customer/coach",
      params: q ? { search: q } : {},
    });
  };

  const handleSelectCategory = (catId: string, catName: string) => {
    setSelectedCategory((prev) => (prev === catId ? null : catId));
    router.push({
      pathname: "/customer/coach",
      params: {
        categoryId: catId,
        category: catName,
      },
    });
  };

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["top"]} className="flex-1">
        <Animated.View
          entering={FadeInDown.delay(70).duration(500)}
          className="m-4"
        >
          <Text className="text-white font-extrabold text-[25px] leading-tight">
            WELCOME BACK,{" "}
            <Text className="text-[#E7CA66]">{firstName.toUpperCase()}</Text>
          </Text>
          <Text className="text-white/60 text-[16px] mt-3 tracking-wide">
            Let's continue your progress today.
          </Text>
        </Animated.View>

        {/* Search */}
        <Animated.View
          entering={FadeInDown.delay(100).duration(500)}
          className=" m-4"
        >
          <View className="flex-row items-center bg-[#333333] rounded-2xl border border-gray-700">
            <TextInput
              placeholder="Search coach or category..."
              placeholderTextColor="#aaa"
              className="flex-1 text-white px-5 py-3"
              value={search}
              onChangeText={handleSearchChange}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              onSubmitEditing={handleSearchSubmit}
            />
            <TouchableOpacity
              onPress={() => setShowCategories(!showCategories)}
              activeOpacity={0.8}
              className="px-3"
            >
              <AdjustmentsHorizontalIcon
                size={22}
                color={showCategories ? "#F8D64E" : "#aaa"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSearchSubmit}
              activeOpacity={0.8}
              className="px-4"
            >
              <MagnifyingGlassIcon size={22} color="#F8D64E" />
            </TouchableOpacity>
          </View>
        </Animated.View>

        <ScrollView
          className="flex-1 px-4 pt-2"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
        >
          {/* Profile Card */}
          <Animated.View
            entering={FadeInDown.delay(90).duration(450)}
            className="mt-0 w-full"
          >
            <View
              style={{
                backgroundColor: "#333333",
                paddingVertical: hp(2),
                paddingHorizontal: wp(4),
                borderRadius: wp(3),
                borderWidth: 1,
                borderColor: "#1F1F1F",
              }}
            >
              {/* HEADER */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push("/customer/profile-preview")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <Image
                  source={{
                    uri:
                      profile?.avatar_url ||
                      "https://ui-avatars.com/api/?name=" + firstName,
                  }}
                  style={{
                    width: wp(14),
                    height: wp(14),
                    borderRadius: wp(14),
                    backgroundColor: "#333",
                    marginRight: wp(3.5),
                  }}
                />

                <View style={{ flex: 1 }}>
                  <Text className="text-white text-lg font-semibold">
                    {profile?.full_name || "Unknown User"}
                  </Text>
                  <View className="flex-row items-center mt-1">
                    <UserIcon size={16} color="#E7CA66" />
                    <Text className="text-gray-300 text-sm ml-1 capitalize">
                      {profile?.gender || "Not set"}
                    </Text>
                  </View>
                  <Text
                    className="text-gray-400 text-xs mt-1"
                    numberOfLines={2}
                  >
                    {profile?.bio ||
                      "No bio added yet. Tap here to complete your profile."}
                  </Text>
                </View>

                <ChevronRightIcon size={22} color="#AFAFAF" />
              </TouchableOpacity>

              <View
                style={{
                  height: 1,
                  backgroundColor: "#1F1F1F",
                  marginVertical: hp(2),
                }}
              />

              {/* POINTS */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push("/customer/point")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <GiftIcon size={22} color="#D6B24E" />
                  <Text className="text-gray-300 text-sm ml-2">
                    Reward Points
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text className="text-white font-semibold mr-2">
                    {dummyPoints}
                  </Text>
                  <ChevronRightIcon size={18} color="#AFAFAF" />
                </View>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* 🔥 ADDED: PAKET SESI SECTION — MARKETING CARD */}
          <Animated.View
            entering={FadeInDown.delay(120).duration(500)}
            className="mt-5"
          >
            <LinearGradient
              colors={["#E7CA66", "#C89F3C", "#A57C21"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 24,
                padding: 18,
                shadowColor: "#E7CA66",
                shadowOpacity: 0.3,
                shadowOffset: { width: 0, height: 6 },
                shadowRadius: 10,
              }}
            >
              <View className="flex-row items-center">
                <BoltIcon size={35} color="#000" />
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text className="text-black font-extrabold text-xl">
                    Training Packages
                  </Text>
                  <Text className="text-black/80 text-sm mt-1">
                    Save up to 35% with multi-session packages!
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => router.push("/customer/package")}
                className="mt-4 bg-black rounded-2xl py-3"
              >
                <Text className="text-[#E7CA66] text-center font-semibold text-base tracking-wider">
                  View Packages
                </Text>
              </TouchableOpacity>
            </LinearGradient>
          </Animated.View>
          {/* END PAKET SESI */}

          {/* CATEGORIES */}
          {showCategories && (
            <Animated.View
              entering={FadeInDown.delay(140).duration(500)}
              exiting={FadeOutUp.duration(300)}
              className="mt-6"
            >
              <Text className="text-[#F5E8C7] text-lg font-semibold mb-4 tracking-wide">
                Explore by Category Type
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: 8,
                  alignItems: "center",
                  paddingBottom: 6,
                }}
              >
                {loadingCategories && (
                  <Text className="text-gray-400 text-xs">
                    Loading categories...
                  </Text>
                )}

                {!loadingCategories &&
                  groups.map((group) => {
                    const isActive = activeGroup?.id === group.id;
                    return (
                      <TouchableOpacity
                        key={group.id}
                        onPress={() => {
                          setSelectedMainCategory(group.id);
                          setSelectedCategory(null);
                        }}
                        activeOpacity={0.85}
                        className="mr-4"
                        style={{
                          transform: [{ scale: isActive ? 1.05 : 1 }],
                        }}
                      >
                        <LinearGradient
                          colors={
                            isActive
                              ? ["#E7CA66", "#C79B44", "#B8860B"]
                              : ["#2D2A26", "#1B1A18"]
                          }
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            paddingHorizontal: 18,
                            paddingVertical: 10,
                            borderRadius: 30,
                          }}
                        >
                          <Text
                            className={`text-sm tracking-wide ${
                              isActive
                                ? "text-[#2B2B2B] font-semibold"
                                : "text-[#E7CA66] font-medium"
                            }`}
                          >
                            {group.name}
                          </Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    );
                  })}
              </ScrollView>
            </Animated.View>
          )}

          {/* SUB CATEGORIES */}
          {!loadingCategories && activeGroup && (
            <Animated.View
              entering={FadeInDown.delay(200).duration(500)}
              className="mt-6"
            >
              <Animated.Text className="text-white text-xl font-semibold mb-3">
                {activeGroup.name}
              </Animated.Text>

              {activeGroup.categories.length === 0 ? (
                <Text className="text-gray-500 text-sm">
                  Belum ada kategori pada grup ini.
                </Text>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{
                    paddingRight: 20,
                    paddingLeft: 4,
                    alignItems: "center",
                  }}
                >
                  {activeGroup.categories.map((cat) => {
                    const isActive = selectedCategory === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() =>
                          handleSelectCategory(cat.id, cat.name)
                        }
                        activeOpacity={0.9}
                        style={{ marginRight: 16 }}
                      >
                        <View className="items-center">
                          <View className="relative">
                            <Image
                              source={{
                                uri:
                                  cat.image_url ||
                                  "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80",
                              }}
                              className="rounded-2xl"
                              style={{
                                width: SCREEN_WIDTH * 0.24,
                                height: SCREEN_WIDTH * 0.24,
                                backgroundColor: "#222",
                              }}
                              resizeMode="cover"
                            />
                            {isActive && (
                              <View className="absolute inset-0 rounded-2xl border-2 border-yellow-500 bg-black/20" />
                            )}
                          </View>

                          <LinearGradient
                            colors={["#F8D64E", "#C79A27"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={{
                              paddingHorizontal: 16,
                              paddingVertical: 4,
                              marginTop: 8,
                              borderRadius: 9999,
                            }}
                          >
                            <Text className="text-black font-semibold text-sm">
                              {cat.name}
                            </Text>
                          </LinearGradient>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </Animated.View>
          )}

          {/* BEST COACH */}
          <Animated.View
            entering={FadeInDown.delay(220).duration(500)}
            className="mt-8"
          >
            <Text className="text-white text-xl font-semibold mb-3">
              Best Coach Of the Week
            </Text>

            {bestCoachOfWeek ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() =>
                  router.push({
                    pathname: "/customer/coach",
                    params: { search: bestCoachOfWeek.name },
                  })
                }
                className="bg-[#333333] rounded-3xl overflow-hidden mb-6"
              >
                <View className="flex-row items-center p-4">
                  <Image
                    source={{
                      uri: bestCoachOfWeek.avatar_url || undefined,
                    }}
                    className="w-20 h-20 rounded-full mr-4 bg-[#222]"
                  />
                  <View className="flex-1">
                    <Text className="text-white font-bold text-lg">
                      {bestCoachOfWeek.name}
                    </Text>
                    <View className="flex-row items-center mt-1">
                      <StarIcon size={18} color="#FFD700" />
                      <Text className="text-yellow-400 ml-1">
                        {bestCoachOfWeek.rating.toFixed(1)}
                      </Text>
                      <Text className="text-gray-400 ml-2 text-xs">
                        {bestCoachOfWeek.total_approved_services} verified
                        services
                      </Text>
                    </View>

                    {bestCoachOfWeek.min_price && (
                      <Text className="text-gray-300 text-xs mt-1">
                        Start from Rp{" "}
                        {bestCoachOfWeek.min_price.toLocaleString("id-ID")}
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            ) : (
              <Text className="text-gray-500 text-sm">
                Belum ada coach yang memenuhi kriteria minggu ini.
              </Text>
            )}
          </Animated.View>

          {/* VIDEOS */}
          <Animated.View
            entering={FadeInDown.delay(250).duration(500)}
            className="mt-2"
          >
            <Text className="text-white text-xl font-semibold mb-3">
              Popular Trainer Video
            </Text>

            <View className="flex-row flex-wrap justify-between">
              {filteredVideos.map((video) => (
                <View
                  key={video.id}
                  className="bg-[#333333] rounded-3xl mb-5 overflow-hidden shadow-md"
                  style={{ width: CARD_WIDTH }}
                >
                  <Image
                    source={{ uri: video.image }}
                    style={{ width: "100%", height: CARD_WIDTH * 0.7 }}
                    resizeMode="cover"
                  />
                  <View className="p-3">
                    <Text className="text-white font-semibold text-base">
                      {video.name}
                    </Text>
                    <Text className="text-yellow-500 text-sm">
                      {video.role}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        </ScrollView>

        {/* NAVBAR */}
        <View className="absolute left-0 right-0 bottom-2">
          <Navbar />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
