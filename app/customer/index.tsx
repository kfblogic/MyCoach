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
import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import {
  ChatBubbleOvalLeftEllipsisIcon,
  AdjustmentsHorizontalIcon,
} from "react-native-heroicons/solid";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useProfile } from "@hooks/useProfile";
import { SparklesIcon, FireIcon, HeartIcon } from "react-native-heroicons/outline";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const isTablet = SCREEN_WIDTH >= 768;

// ==========================
// 🧩 CATEGORY GROUPS
// ==========================
const categoryGroups = [
  {
    id: "1",
    name: "Fitness & Kesehatan",
    color: ["#F8D64E", "#C79A27"],
    categories: [
      { name: "Personal Training", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Weightlifting", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Functional Training", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "CrossFit", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Calisthenics", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Bodybuilding", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Yoga", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Pilates", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Aerobik", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Zumba", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Stretching", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Mobility Training", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
    ],
  },
  {
    id: "2",
    name: "Kelas Gym",
    color: ["#D8BFD8", "#9370DB"],
    categories: [
      { name: "Strength Class", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Endurance Session", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Full Body Circuit", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Power & Core", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Flexibility Class", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
    ],
  },
  {
    id: "3",
    name: "Outdoor Training",
    color: ["#00C9A7", "#00917C"],
    categories: [
      { name: "Running Group", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Cycling", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Park Fitness", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Mountain Workout", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Outdoor Bootcamp", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
    ],
  },
  {
    id: "4",
    name: "Mental & Relaxation",
    color: ["#89F7FE", "#66A6FF"],
    categories: [
      { name: "Meditation", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Mindfulness", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Breathing Control", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Recovery Class", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Sound Therapy", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
    ],
  },
  {
    id: "5",
    name: "Dance & Performance",
    color: ["#FF9A9E", "#FAD0C4"],
    categories: [
      { name: "Hip Hop Dance", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Zumba Party", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Ballet", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Contemporary Dance", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
      { name: "Dance Fit", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
    ],
  },
];

const trainers = [
  {
    id: "1",
    name: "Fredrick A",
    role: "Gym Trainer Of the Week",
    image: "https://images.unsplash.com/photo-1605296867304-46d5465a13f1?auto=format&fit=crop&w=1000&q=80",
  },
];
const videos = [
  { id: "1", name: "Hendra K", role: "Fitness Trainer", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
  { id: "2", name: "Liana", role: "Yoga Instructor", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
  { id: "3", name: "Kevin", role: "Cardio Coach", image: "https://images.unsplash.com/photo-1554284126-aa88f22d8b74?auto=format&fit=crop&w=800&q=80" },
];

export default function HomeScreen() {
  const [search, setSearch] = useState("");
  const [selectedMainCategory, setSelectedMainCategory] = useState<string>(categoryGroups[0].id);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCategories, setShowCategories] = useState(false);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => v.name.toLowerCase().includes(q));
  }, [search]);

  const CARD_GUTTER = 16;
  const CARD_WIDTH = Math.floor((SCREEN_WIDTH - CARD_GUTTER * 3) / 2);

  const { user, profile } = useProfile();
  const rawName = profile?.full_name || user?.user_metadata?.full_name || user?.email || "";
  const firstName = rawName?.split(" ")[0] || "Friend";

  const activeGroup = categoryGroups.find((g) => g.id === selectedMainCategory);

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView edges={["top"]} className="flex-1">
        {/* Header */}
        <View className="flex-row items-center justify-between right-8 px-1 py-1">
          <LogoMarkSmall size={isTablet ? 20 : 12} />
          <TouchableOpacity activeOpacity={0.8} className="relative bg-[#2B2518]/80 p-2 rounded-full border border-[#D6B24E]/30">
            <ChatBubbleOvalLeftEllipsisIcon size={22} color="#D6B24E" />
            <View className="absolute top-1 right-1 w-2.5 h-2.5 bg-[#D6B24E] rounded-full" />
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 px-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          {/* Greeting */}
          <Animated.View entering={FadeInDown.delay(50).duration(400)}>
            <Text className="text-white text-4xl font-bold mt-2">
              HELLO <Text className="text-yellow-500">{firstName.toUpperCase()},</Text>
            </Text>
            <Text className="text-gray-300 text-lg mt-1 font-light">Ready to train today?</Text>
          </Animated.View>

          {/* Search + Toggle */}
          <Animated.View entering={FadeInDown.delay(100).duration(500)} className="mt-8 mb-8">
            <View className="flex-row items-center bg-[#333333] rounded-2xl border border-gray-700">
              <TextInput
                placeholder="Search trainer..."
                placeholderTextColor="#aaa"
                className="flex-1 text-white px-5 py-3"
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                clearButtonMode="while-editing"
              />
              <TouchableOpacity onPress={() => setShowCategories(!showCategories)} activeOpacity={0.8} className="px-4">
                <AdjustmentsHorizontalIcon size={24} color={showCategories ? "#F8D64E" : "#aaa"} />
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Category Filter */}
          {/* Category Filter */}
          {showCategories && (
            <Animated.View
              entering={FadeInDown.delay(120).duration(500)}
              exiting={FadeOutUp.duration(300)}
              className="mt-2"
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
                {categoryGroups.map((group, index) => {
                  const isActive = selectedMainCategory === group.id;
                  const icons = [SparklesIcon, FireIcon, HeartIcon];
                  const Icon = icons[index % icons.length];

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
                          shadowColor: "#B8860B",
                          shadowOffset: { width: 0, height: 3 },
                          shadowOpacity: isActive ? 0.4 : 0.15,
                          shadowRadius: 6,
                          elevation: 4,
                        }}
                      >
                        <View className="flex-row items-center justify-center">
                          <Icon
                            size={18}
                            color={isActive ? "#2B2B2B" : "#D9B75F"}
                            style={{ marginRight: 8 }}
                          />
                          <Text
                            className={`text-sm tracking-wide ${isActive
                                ? "text-[#2B2B2B] font-semibold"
                                : "text-[#E7CA66] font-medium"
                              }`}
                          >
                            {group.name}
                          </Text>
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </Animated.View>
          )}

          {/* Categories */}
          <Animated.View
            entering={FadeInDown.delay(200).duration(500)}
            className="mt-6"
          >
            {/* 🔹 Dynamic Category Title */}
            <Animated.Text
              entering={FadeInDown.duration(300)}
              exiting={FadeOutUp.duration(200)}
              className="text-white text-xl font-semibold mb-3"
            >
              {selectedMainCategory
                ? categoryGroups.find((g) => g.id === selectedMainCategory)?.name
                : "Category"}
            </Animated.Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingRight: 20,
                paddingLeft: 4,
                alignItems: "center",
              }}
            >
              {activeGroup?.categories.map((cat) => {
                const isActive = selectedCategory === cat.name;
                return (
                  <TouchableOpacity
                    key={cat.name}
                    onPress={() => setSelectedCategory(isActive ? null : cat.name)}
                    activeOpacity={0.9}
                    style={{ marginRight: 16 }}
                  >
                    <View className="items-center">
                      <View className="relative">
                        <Image
                          source={{ uri: cat.image }}
                          className="rounded-2xl"
                          style={{
                            width: SCREEN_WIDTH * 0.24,
                            height: SCREEN_WIDTH * 0.24,
                          }}
                          resizeMode="cover"
                        />
                        {isActive && (
                          <View className="absolute inset-0 rounded-2xl border-2 border-yellow-500 bg-black/20" />
                        )}
                      </View>

                      <TouchableOpacity
                        onPress={() =>
                          router.push({
                            pathname: "/customer/coach",
                            params: { category: cat.name, image: cat.image },
                          })
                        }
                      >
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
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>


          <Animated.View entering={FadeInDown.delay(200).duration(500)}>
            <Text className="text-white text-xl font-semibold mb-3 mt-4">
              Best Coach Of the Week
            </Text>
            <View className="bg-[#333333] rounded-3xl overflow-hidden mb-6">
              <Image
                source={{ uri: trainers[0].image }}
                style={{ width: "100%", height: SCREEN_WIDTH * 0.45 }}
                resizeMode="cover"
              />
              <View className="p-4">
                <Text className="text-white font-bold text-lg">{trainers[0].name}</Text>
                <Text className="text-yellow-500 text-sm mt-1">{trainers[0].role}</Text>
              </View>
            </View>
          </Animated.View>
          {/* Popular Videos */}
          <Animated.View entering={FadeInDown.delay(250).duration(500)} className="mt-8">
            <Text className="text-white text-xl font-semibold mb-3">Popular Trainer Video</Text>
            <View className="flex-row flex-wrap justify-between">
              {filteredVideos.map((video) => (
                <View key={video.id} className="bg-[#333333] rounded-3xl mb-5 overflow-hidden shadow-md" style={{ width: CARD_WIDTH }}>
                  <Image source={{ uri: video.image }} style={{ width: "100%", height: CARD_WIDTH * 0.7 }} resizeMode="cover" />
                  <View className="p-3">
                    <Text className="text-white font-semibold text-base">{video.name}</Text>
                    <Text className="text-yellow-500 text-sm">{video.role}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        </ScrollView>

        {/* Navbar */}
        <View className="absolute left-0 right-0 bottom-2">
          <Navbar />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
