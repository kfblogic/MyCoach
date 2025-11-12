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

export const Navbar = () => {
  return (
    <LinearGradient
      colors={["#F8D64E", "#C79A27"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        marginHorizontal: 16,   
        marginBottom: 8,        
        borderRadius: 9999,     
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 8,
      }}
    >
      <View className="flex-row justify-around items-center py-4">
        <TouchableOpacity activeOpacity={0.8}>
          <HomeIcon size={28} color="white"  onPress={() => router.push("/customer/")}/>
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.8}onPress={() => router.push("/customer/message/CustomerChatList")}>
          <EnvelopeIcon size={28} color="white" />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.8} >
          <ClipboardDocumentListIcon size={28} color="white" onPress={() => router.push("/customer/history/")} />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/customer/profile/")}>
          <UserIcon size={28} color="white" />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};
