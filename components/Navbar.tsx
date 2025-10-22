import React from "react";
import { View, TouchableOpacity } from "react-native";
import {
  HomeIcon,
  EnvelopeIcon,
  ClipboardDocumentListIcon,
  UserIcon,
} from "react-native-heroicons/outline";
import { LinearGradient } from "expo-linear-gradient";

export const Navbar = () => {
  return (
    <LinearGradient
      colors={["#F8D64E", "#C79A27"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      className="mx-4 mb-2 rounded-full shadow-2xl"
    >
      <View className="flex-row justify-around items-center py-4">
        <TouchableOpacity activeOpacity={0.8}>
          <HomeIcon size={28} color="white" />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.8}>
          <EnvelopeIcon size={28} color="white" />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.8}>
          <ClipboardDocumentListIcon size={28} color="white" />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.8}>
          <UserIcon size={28} color="white" />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};
