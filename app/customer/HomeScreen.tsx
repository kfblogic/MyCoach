import React, { useState } from "react";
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
import { Navbar } from "../../components/Navbar";
import { LogoMarkSmall } from "../../components/LogoMarkSmall";
import { ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/solid";

const { width } = Dimensions.get("window");
const isTablet = width >= 768;

const categories = [
  {
    id: "1",
    name: "Gym",
    image:
      "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "2",
    name: "Yoga",
    image:
      "https://images.unsplash.com/photo-1605296867304-46d5465a13f1?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "3",
    name: "Cardio",
    image:
      "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "4",
    name: "Etc",
    image:
      "https://images.unsplash.com/photo-1558611848-73f7eb4001a1?auto=format&fit=crop&w=600&q=80",
  },
];

const trainers = [
  {
    id: "1",
    name: "Fredrick A",
    role: "Gym Trainer Of the Week",
    image:
      "https://images.unsplash.com/photo-1605296867304-46d5465a13f1?auto=format&fit=crop&w=1000&q=80",
  },
];

const videos = [
  {
    id: "1",
    name: "Hendra K",
    role: "Fitness Trainer",
    image:
      "https://images.unsplash.com/photo-1598970434795-0c54fe7c0642?auto=format&fit=crop&w=1000&q=80",
  },
  {
    id: "2",
    name: "Liana",
    role: "Fitness Trainer",
    image:
      "https://images.unsplash.com/photo-1594737625785-cbdb0b7f97eb?auto=format&fit=crop&w=1000&q=80",
  },
];

export default function HomeScreen() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const filteredVideos = videos.filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      className="flex-1"
    >
      <View className="flex-1">
        {/* HEADER */}
        <View className="px-1 mr-5 ml-[-20] pt-4 pb-1 flex-row items-center justify-between">
          <LogoMarkSmall size={isTablet ? 60 : 40} />
          <ChatBubbleOvalLeftEllipsisIcon color="white" size={28} />
        </View>

        {/* MAIN CONTENT */}
        <ScrollView
          className="flex-1 px-6"
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          {/* Greeting */}
          <Animated.View entering={FadeInDown.delay(50).duration(400)}>
            <Text className="text-white text-4xl font-bold mt-4">
              HELLO <Text className="text-yellow-500">KEVIN,</Text>
            </Text>
            <Text className="text-gray-300 text-lg mt-[-2] font-light">
              Good Morning
            </Text>
          </Animated.View>

          {/* Search Bar */}
          <Animated.View
            entering={FadeInDown.delay(100).duration(500)}
            className="mt-12 mb-10"
          >
            <TextInput
              placeholder="Search trainer..."
              placeholderTextColor="#aaa"
              className="bg-[#333333] text-white rounded-2xl px-5 py-3 my-4 text-base border border-gray-700"
              value={search}
              onChangeText={setSearch}
            />
          </Animated.View>

          {/* Category Section */}
          <Animated.View entering={FadeInDown.delay(150).duration(500)}>
  <Text className="text-white text-xl font-semibold mb-3">
    Category
  </Text>

  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    nestedScrollEnabled={true}
    scrollEventThrottle={16}
    decelerationRate="fast"
    contentContainerStyle={{
      paddingRight: 20,
      paddingLeft: 4,
      alignItems: "center",
    }}
    // 👇 Ini membuat scroll bisa di-swipe lembut di semua device
    keyboardShouldPersistTaps="handled"
    automaticallyAdjustContentInsets={false}
    overScrollMode="never"
  >
    {categories.map((cat) => {
      const isActive = selectedCategory === cat.name;
      return (
        <TouchableOpacity
          key={cat.id}
          onPress={() =>
            setSelectedCategory(isActive ? null : cat.name)
          }
          activeOpacity={0.9}
          style={{ marginRight: 16 }}
        >
          <View className="items-center">
            <View className="relative">
              <Image
                source={{ uri: cat.image }}
                className="rounded-2xl"
                style={{
                  width: width * 0.24,
                  height: width * 0.24,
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
              className="px-4 py-1 mt-2 rounded-full"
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
</Animated.View>


          {/* Best Coach */}
          <Animated.View entering={FadeInDown.delay(200).duration(500)}>
            <Text className="text-white text-xl font-semibold mb-3 mt-4">
              Best Coach Of the Week
            </Text>
            <View className="bg-[#333333] rounded-3xl overflow-hidden mb-6">
              <Image
                source={{ uri: trainers[0].image }}
                style={{
                  width: "100%",
                  height: width * 0.45,
                }}
                resizeMode="cover"
              />
              <View className="p-4">
                <Text className="text-white font-bold text-lg">
                  {trainers[0].name}
                </Text>
                <Text className="text-yellow-500 text-sm mt-1">
                  {trainers[0].role}
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Popular Trainer Videos */}
          <Animated.View entering={FadeInDown.delay(250).duration(500)}>
            <Text className="text-white text-xl font-semibold mb-3">
              Popular Trainer Video
            </Text>

            <View className="flex-row flex-wrap justify-between pb-28">
              {filteredVideos.map((video) => (
                <View
                  key={video.id}
                  style={{ width: width * 0.43 }}
                  className="bg-[#333333] rounded-3xl mb-5 overflow-hidden shadow-md"
                >
                  <Image
                    source={{ uri: video.image }}
                    style={{
                      width: "100%",
                      height: width * 0.3,
                    }}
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

        {/* Bottom Navbar */}
        <View
          className={`absolute bottom-0 left-0 right-0 ${
            Platform.OS === "ios" ? "pb-5" : "pb-2"
          }`}
        >
          <Navbar />
        </View>
      </View>
    </LinearGradient>
  );
}
