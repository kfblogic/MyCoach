import React from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  Dimensions,
} from "react-native";
import {
  UserIcon,
  UserGroupIcon,
  ShoppingBagIcon,
  BellIcon,
  ChatBubbleOvalLeftIcon,
  PlayCircleIcon,
  ClockIcon,
  QuestionMarkCircleIcon,
} from "react-native-heroicons/solid";
import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { LineChart } from "react-native-chart-kit";
import { useRouter } from "expo-router";
import { CheckCircleIcon, StarIcon } from "react-native-heroicons/outline";
import { LinearGradient } from "expo-linear-gradient";

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const screenWidth = Dimensions.get("window").width - 60;
  const router = useRouter();

  const buttons = [
    {
      label: "Video",
      icon: PlayCircleIcon,
      //   route: "/video", // contoh rute untuk halaman video
    },
    {
      label: "Message",
      icon: ChatBubbleOvalLeftIcon,
      //   route: "/messages", // rute untuk halaman pesan
    },
    {
      label: "History",
      icon: ClockIcon,
      //   route: "/history", // rute untuk riwayat
    },
    {
      label: "FAQ",
      icon: QuestionMarkCircleIcon,
      //   route: "/faq", // rute untuk halaman FAQ
    },
  ];
  const chartConfig = {
    backgroundGradientFrom: "#111111",
    backgroundGradientTo: "#111111",
    decimalPlaces: 1,
    color: (opacity = 1) => `rgba(214, 178, 94, ${opacity})`,
    labelColor: () => "#aaa",
    propsForDots: {
      r: "4",
      strokeWidth: "1",
      stroke: "#d6b25e",
    },
  };

  const data = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    datasets: [
      {
        data: [80, 120, 100, 140, 160, 200],
      },
    ],
  };

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <View
        className="flex-row items-center justify-between px-1 pt-10"
        style={{ marginBottom: hp("-1%") }}
      >
        {/* Logo */}
        <View className="items-start ml-[-40]">
          <LogoMarkSmall size={wp(isTablet ? "5%" : "10%")} />
        </View>

        {/* Notification Icon */}
        <TouchableOpacity
          activeOpacity={0.8}
          className="bg-[#1a1a1a] p-2.5 rounded-full shadow-md shadow-black/50"
        >
          <BellIcon color="#d6b25e" size={24} />
          {/* Optional indicator */}
          <View className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500" />
        </TouchableOpacity>
      </View>
      <ScrollView className="">
        {/* Header */}
        {/* Greeting */}
        <View className="mb-8 pr-3">
          <Text className="text-white text-2xl font-bold">
            HELLO <Text className="text-[#d6b25e]">Coach,</Text>
          </Text>
          <Text className="text-gray-400 text-base">Good Morning</Text>
        </View>
        {/* Stats */}
        <View className="flex-row justify-between mb-6">
          <View className="flex-1 items-center border-r border-gray-700">
            <UserGroupIcon color="#d6b25e" size={28} />
            <Text className="text-[#d6b25e] text-2xl font-bold mt-1">3</Text>
            <Text className="text-gray-400 text-sm">Customers</Text>
          </View>
          <View className="flex-1 items-center">
            <UserIcon color="#d6b25e" size={28} />
            <Text className="text-[#d6b25e] text-2xl font-bold mt-1">$250</Text>
            <Text className="text-gray-400 text-sm">Earnings</Text>
          </View>
        </View>
        {/* Next Session Card */}
        <View className="bg-[#111111] p-4 rounded-2xl mb-8 shadow-lg shadow-black/40">
          <View className="flex-row justify-between items-center mb-3">
          <TouchableOpacity
      onPress={() => router.push("/trainer/profile/")}
      activeOpacity={0.8}
    >
      <View className="flex-row items-center">
        <Image
          source={{ uri: "https://i.pravatar.cc/150?img=1" }}
          className="w-10 h-10 rounded-full mr-3"
        />
        <View>
          <Text className="text-white font-semibold">Renee Winters</Text>
          <Text className="text-gray-400 text-xs">Gym</Text>
        </View>
      </View>
    </TouchableOpacity>
            <View>
              <Text className="text-[#d6b25e] text-xl font-bold">12:30 PM</Text>
              <Text className="text-gray-400 text-xs text-right">
                Gym Session
              </Text>
            </View>
          </View>
          <TouchableOpacity className="bg-[#d6b25e] py-2.5 rounded-xl mt-2">
            <Text className="text-center font-bold text-black">
              View Schedule
            </Text>
          </TouchableOpacity>
        </View>
        {/* New Orders + Buttons */}
        <View className="flex-row justify-between mb-8">
          {/* Orders */}
          <View className="bg-[#111111] p-4 rounded-2xl flex-1 mr-3 shadow-lg shadow-black/40">
            {/* Header */}
            <View className="flex-row items-center justify-between mb-4">
              <View className="flex-row items-center">
                <ShoppingBagIcon color="#d6b25e" size={22} />
                <Text className="text-white text-lg font-semibold ml-2">
                  New Orders
                </Text>
              </View>
              <Text className="text-gray-500 text-xs">Today</Text>
            </View>

            {/* Orders List */}
            {["Renee Winters", "John Doe", "Lisa Park"].map((name, index) => (
              <TouchableOpacity
                key={index}
                activeOpacity={0.8}
                className="flex-row items-center justify-between mb-3 bg-[#1a1a1a] p-2 rounded-xl"
              >
                <View className="flex-row items-center">
                  <Image
                    source={{ uri: `https://i.pravatar.cc/150?img=${index + 2}` }}
                    className="w-9 h-9 rounded-full mr-3"
                  />
                  <View>
                    <Text className="text-white text-sm font-semibold">
                      {name}
                    </Text>
                    <Text className="text-gray-400 text-xs">Mon, Jun 12:00</Text>
                  </View>
                </View>

                <View className="bg-[#d6b25e1a] p-2 rounded-full">
                  <UserIcon color="#d6b25e" size={18} />
                </View>
              </TouchableOpacity>
            ))}

            {/* View All */}
            <TouchableOpacity activeOpacity={0.7}>
              <Text className="text-[#d6b25e] text-xs text-right mt-2 font-semibold">
                View All →
              </Text>
            </TouchableOpacity>
          </View>

          {/* Buttons */}
          <View className="justify-between">
            {buttons.map((btn, idx) => {
              const IconComponent = btn.icon;
              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.9}
                  // onPress={() => router.push(btn.route)}
                  className="bg-[#1a1a1a] w-16 h-16 rounded-2xl items-center justify-center mb-3 shadow-lg shadow-black/50 border border-[#2a2a2a]"
                  style={{
                    elevation: 5, // efek bayangan di Android
                  }}
                >
                  <View className="items-center">
                    <IconComponent color="#d6b25e" size={26} />
                    <Text className="text-white text-xs mt-1 tracking-wide font-medium">
                      {btn.label}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        {/* Coach Statistic */}
        <View className="bg-[#111111] p-5 rounded-3xl mb-10 shadow-lg shadow-black/40 border border-[#1e1e1e]">
          {/* Header */}
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-white font-semibold text-lg tracking-wide">
              Coach Statistic
            </Text>
            <Text className="text-[#d6b25e] text-xs font-semibold bg-[#1e1e1e] px-3 py-1 rounded-full">
              Weekly Income
            </Text>
          </View>

          {/* Chart */}
          <View className="bg-[#111111] p-5 rounded-2xl shadow-lg shadow-black/40">
            <Text className="text-white font-semibold mb-2">Coach Statistic</Text>
            <Text className="text-gray-400 text-xs mb-3">Weekly Income</Text>

            <View className="bg-[#0c0c0c] rounded-2xl p-3 mt-1 shadow-inner shadow-black/20">
              <LineChart
                data={data}
                width={screenWidth - wp("10%")}
                height={hp("25%")}
                bezier
                chartConfig={{
                  backgroundGradientFrom: "#0c0c0c",
                  backgroundGradientTo: "#0c0c0c",
                  color: (opacity = 1) => `rgba(214, 178, 94, ${opacity})`,
                  propsForDots: {
                    r: "5",
                    strokeWidth: "2",
                    stroke: "#d6b25e",
                    fill: "#d6b25e",
                  },
                }}
                style={{ borderRadius: 16 }}
                withInnerLines={false}
                withOuterLines={false}
              />
            </View>

            {/* Stats Row */}
            <View className="flex-row justify-between items-center mt-6 border-t border-[#2a2a2a] pt-4">
              <View className="flex-row items-center">
                <StarIcon color="#d6b25e" size={22} />
                <View className="ml-2">
                  <Text className="text-gray-400 text-xs">Avg Rating</Text>
                  <Text className="text-[#d6b25e] text-2xl font-bold">4.7</Text>
                </View>
              </View>

              <View className="flex-row items-center">
                <CheckCircleIcon color="#d6b25e" size={22} />
                <View className="ml-2 items-end">
                  <Text className="text-gray-400 text-xs">Completed</Text>
                  <Text className="text-[#d6b25e] text-2xl font-bold">12</Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
