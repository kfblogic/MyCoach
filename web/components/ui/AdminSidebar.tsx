import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  Animated,
  Easing,
  Image,
} from "react-native";
import {
  ChartBarIcon,
  UserGroupIcon,
  ClipboardDocumentIcon,
  ChartPieIcon,
  Cog6ToothIcon,
  ArrowRightOnRectangleIcon,
} from "react-native-heroicons/outline";
import { LogoMarkAdmin } from "../ui/LogoMarkAdmin";

type AdminSidebarProps = {
  isOpen: boolean;
};

export default function AdminSidebar({ isOpen }: AdminSidebarProps) {
  const sidebarWidth = useRef(new Animated.Value(isOpen ? 260 : 60)).current;
  const textOpacity = useRef(new Animated.Value(isOpen ? 1 : 0)).current;
  const logoOpacity = useRef(new Animated.Value(isOpen ? 1 : 0)).current;
  const logoScale = useRef(new Animated.Value(isOpen ? 1 : 0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(sidebarWidth, {
        toValue: isOpen ? 260 : 60,
        duration: 300,
        easing: Easing.out(Easing.exp),
        useNativeDriver: false,
      }),
      Animated.timing(textOpacity, {
        toValue: isOpen ? 1 : 0,
        duration: 250,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
      Animated.spring(logoScale, {
        toValue: isOpen ? 1 : 0.85,
        useNativeDriver: true,
        friction: 6,
      }),
      Animated.timing(logoOpacity, {
        toValue: isOpen ? 1 : 0.6,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isOpen]);

  const menuItems = [
    { icon: ChartBarIcon, title: "Dashboard" },
    { icon: UserGroupIcon, title: "Trainer Management" },
    { icon: ClipboardDocumentIcon, title: "Users Management" },
    { icon: ChartPieIcon, title: "Revenue Analytics" },
    { icon: Cog6ToothIcon, title: "Settings" },
    { icon: ArrowRightOnRectangleIcon, title: "Logout" },
  ];

  return (
    <Animated.View
      style={{ width: sidebarWidth }}
      className="h-full bg-gradient-to-b from-[#111111] to-[#0D0D0D] border-r border-[#2A2A2A] py-8 px-3 shadow-lg shadow-black/40"
    >
      {/* 🪶 Header Logo Section */}
      <View className="flex-row items-center justify-center mb-1 p-2">
        <LogoMarkAdmin  />


        <Animated.Text
          style={{ opacity: textOpacity }}
          className="text-[#E7CA66] text-2xl font-bold tracking-wide ml-2"
        >
          ADMIN
        </Animated.Text>
      </View>

      {/* 📋 Menu Items */}
      <View className="mt-3">
        {menuItems.map((item, i) => (
          <Pressable
            key={i}
            className={`flex-row items-center rounded-xl mb-2 overflow-hidden ${
              i === 0 ? "bg-[#E7CA66]" : "bg-transparent"
            }`}
            android_ripple={{ color: "#2A2A2A" }}
          >
            <View className="p-3 w-12 items-center justify-center">
              <item.icon
                color={i === 0 ? "#000" : "#E7CA66"}
                size={22}
                strokeWidth={2}
              />
            </View>

            <Animated.View
              style={{ opacity: textOpacity }}
              className="flex-1 justify-center"
            >
              <Text
                className={`${
                  i === 0
                    ? "text-black font-semibold"
                    : "text-[#E7CA66] font-medium"
                } text-[13px]`}
              >
                {item.title}
              </Text>
            </Animated.View>
          </Pressable>
        ))}
      </View>

      {/* 🧾 Footer Info */}
      <Animated.View
        style={{ opacity: textOpacity }}
        className="absolute bottom-6 left-5 right-5 border-t border-[#2A2A2A] pt-4"
      >
        <Text className="text-gray-500 text-xs text-center">
          © 2025 MyCoach Admin
        </Text>
      </Animated.View>
    </Animated.View>
  );
}
