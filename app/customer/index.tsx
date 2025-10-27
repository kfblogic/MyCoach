import React, { useEffect, useMemo, useState } from "react"
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Navbar } from "@ui/Navbar";
import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import { ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/solid";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useProfile } from "@hooks/useProfile";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const isTablet = SCREEN_WIDTH >= 768;

const categories = [
  { id: "1", name: "Gym", image: "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80" },
  { id: "2", name: "Yoga", image: "https://images.unsplash.com/photo-1605296867304-46d5465a13f1?auto=format&fit=crop&w=600&q=80" },
  { id: "3", name: "Cardio", image: "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80" },
  { id: "4", name: "Etc", image: "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80" },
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
  { id: "1", name: "Hendra K", role: "Fitness Trainer", image: "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80" },
  { id: "2", name: "Liana", role: "Fitness Trainer", image: "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80" },
  { id: "3", name: "Kevin", role: "Cardio Coach", image: "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80" },
];

export default function HomeScreen() {
  const [navHeight, setNavHeight] = useState(0);
  
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  
  // ⬇️ kembalikan fitur pencarian (by name); kalau mau filter kategori tinggal tambahkan kondisi di bawah
  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => v.name.toLowerCase().includes(q));
  }, [search]);
  
  const CARD_GUTTER = 16;
  const CARD_WIDTH = Math.floor((SCREEN_WIDTH - CARD_GUTTER * 3) / 2);
  
  const { user, profile } = useProfile();
  const rawName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email ||
    "";

  const firstName = React.useMemo(() => {
    const s = (rawName || "").trim();
    if (!s) return "Friend";
    // kalau pakai email, ambil sebelum '@'
    if (s.includes("@")) return s.split("@")[0];
    // ambil kata pertama dari nama lengkap
    return s.split(/\s+/)[0];
  }, [rawName]);
  
  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }} // LinearGradient non-host → style
    >
      {/* safe area TOP supaya header pas di bawah notch */}
      <SafeAreaView edges={["top"]} className="flex-1">
        {/* HEADER */}
        <View className="mx-[-20] px-[-6] mr-8 pt-1 pb-1 flex-row items-center justify-between">
          <View className="pr-12">
            <LogoMarkSmall size={isTablet ? 20 : 10} />
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            className="relative bg-[#2B2518]/80 p-2 rounded-full border border-[#D6B24E]/30"
          >
            <ChatBubbleOvalLeftEllipsisIcon size={22} color="#D6B24E" />
            <View className="absolute top-1 right-1 w-2.5 h-2.5 bg-[#D6B24E] rounded-full" />
          </TouchableOpacity>
        </View>

        {/* MAIN */}
        <ScrollView
          className="flex-1 px-4"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: navHeight + 12 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Greeting */}
          <Animated.View entering={FadeInDown.delay(50).duration(400)}>
            <Text className="text-white text-4xl font-bold mt-2">
              HELLO <Text className="text-yellow-500">{firstName.toUpperCase()},</Text>
            </Text>
            <Text className="text-gray-300 text-lg mt-1 font-light">Good Morning</Text>
          </Animated.View>

          {/* Search Bar */}
          <Animated.View entering={FadeInDown.delay(100).duration(500)} className="mt-8 mb-8">
            <TextInput
              placeholder="Search trainer..."
              placeholderTextColor="#aaa"
              className="bg-[#333333] text-white rounded-2xl px-5 py-3 border border-gray-700"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
          </Animated.View>

          {/* Category */}
          <Animated.View entering={FadeInDown.delay(150).duration(500)}>
            <Text className="text-white text-xl font-semibold mb-3">Category</Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              contentContainerStyle={{ paddingRight: 20, paddingLeft: 4, alignItems: "center" }}
              keyboardShouldPersistTaps="handled"
              overScrollMode="never"
              scrollEventThrottle={16}
              decelerationRate={Platform.OS === "ios" ? 0.99 : "fast"}
            >
              {categories.map((cat) => {
                const isActive = selectedCategory === cat.name;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setSelectedCategory(isActive ? null : cat.name)}
                    activeOpacity={0.9}
                    style={{ marginRight: 16 }}
                  >
                    <View className="items-center">
                      <View className="relative">
                        <Image
                          source={{ uri: cat.image }}
                          className="rounded-2xl"
                          style={{ width: SCREEN_WIDTH * 0.24, height: SCREEN_WIDTH * 0.24 }}
                          resizeMode="cover"
                        />
                        {isActive && (
                          <View className="absolute inset-0 rounded-2xl border-2 border-yellow-500 bg-black/20" />
                        )}
                      </View>

                      {/* Chip Gradient */}
                      <TouchableOpacity
                        onPress={() => router.push({
                          pathname: "/customer/coach",
                          params: { category: cat.name } // 🔥 kirim nama kategori ke ListCoach
                        })}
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
                          <Text className="text-black font-semibold text-sm">{cat.name}</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>

          {/* Best Coach */}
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

          {/* Popular Trainer Videos (Filtered) */}
          <Animated.View entering={FadeInDown.delay(250).duration(500)}>
            <Text className="text-white text-xl font-semibold mb-3">Popular Trainer Video</Text>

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
                    <Text className="text-white font-semibold text-base">{video.name}</Text>
                    <Text className="text-yellow-500 text-sm">{video.role}</Text>
                  </View>
                </View>
              ))}
              {/* Kalau kosong, tampilkan state kosong yang manis */}
              {filteredVideos.length === 0 && (
                <View className="w-full items-center py-8">
                  <Text className="text-gray-400">No results for “{search}”.</Text>
                </View>
              )}
            </View>
          </Animated.View>
        </ScrollView>

        {/* Bottom Navbar — pinned absolut di bawah */}
        <View
          style={{ position: "absolute", left: 0, right: 0, bottom: 12 }}
          onLayout={(e) => setNavHeight(e.nativeEvent.layout.height)}
        >
          <Navbar />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
