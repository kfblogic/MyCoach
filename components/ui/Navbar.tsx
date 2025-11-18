import React from "react";
import { View, TouchableOpacity } from "react-native";
import {
  HomeIcon,
  EnvelopeIcon,
  ClipboardDocumentListIcon,
  UserIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const Navbar = () => {
  const insets = useSafeAreaInsets();

  // 🔍 DETEKSI JIKA DEVICE PAKAI NAVIGATION BAR BAWAH (3-button)
  const hasSystemNavBar = insets.bottom === 0;

  return (
    <LinearGradient
      colors={["#F8D64E", "#C79A27"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        // 🔥 Jika device memiliki tombol navigasi → navbar jadi full-width & di atas tombol
        marginHorizontal: hasSystemNavBar ? 0 : 16,
        marginBottom: hasSystemNavBar ? 0 : insets.bottom || 12,
        borderRadius: hasSystemNavBar ? 0 : 9999,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 8,
      }}
    >
      <View className="flex-row justify-around items-center py-4">
        <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/customer/")}>
          <HomeIcon size={28} color="white" />
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/customer/message/CustomerChatList")}>
          <EnvelopeIcon size={28} color="white" />
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/customer/history/")}>
          <ClipboardDocumentListIcon size={28} color="white" />
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/customer/profile/")}>
          <UserIcon size={28} color="white" />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};
