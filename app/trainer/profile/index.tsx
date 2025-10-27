// app/trainer/profile/index.tsx
import React from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import { ChevronRightIcon, PencilIcon, ChatBubbleOvalLeftEllipsisIcon, ArrowLeftIcon } from "react-native-heroicons/solid";
import MenuItem from "@ui/MenuItem";
import { useScreenSize } from "@hooks/useScreenSize";
import { useProfile } from "@hooks/useProfile";
import { router } from "expo-router";
import { handleLogout } from "@lib/profile";
import { Image as ExpoImage } from "expo-image";

export default function CustomerProfile() {
  const { isTablet } = useScreenSize();
  const { loading, user, profile } = useProfile();

  // Fallback dengan urutan: cache/hook → user metadata → default
  const name  = profile?.full_name || user?.user_metadata?.full_name || user?.email || " ";
  const email = user?.email || " ";
  const avatarUrl =
    (profile as any)?.avatar_url ||
    "https://i.pravatar.cc/150?img=15";

  // skeleton ringan (hindari “—”, tampilkan shimmer pendek saat loading)
  const NameText = (
    <Text className="text-white font-semibold" style={{ fontSize: isTablet ? wp(1.5) : wp(4.5) }}>
      {loading ? " " : name}
    </Text>
  );
  const EmailText = (
    <Text className="text-gray-400" style={{ fontSize: isTablet ? wp(1.2) : wp(3.5) }}>
      {loading ? " " : email}
    </Text>
  );

  return (
    <LinearGradient colors={["#000000", "#1A1A1A", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: wp(6), paddingTop: hp(8), paddingBottom: hp(10) }} showsVerticalScrollIndicator={false}>
        {/* Header minimal chat btn */}
        <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}>
          <TouchableOpacity activeOpacity={0.8} className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }} onPress={() => router.push("/trainer")}>
            <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.8} className="relative bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }}>
            <ChatBubbleOvalLeftEllipsisIcon size={wp(5)} color="#D6B24E" />
          </TouchableOpacity>
        </View>
        {/* Title */}
        <Text className="text-[#d6b25e] font-extrabold" style={{ fontSize: isTablet ? wp(3) : wp(8), marginTop: hp(10), marginBottom: hp(3) }}>
          Profil
        </Text>

        {/* Profile Card */}
        <View className="flex-row items-center justify-between rounded-2xl mb-8" style={{ backgroundColor: "rgba(0,0,0,0)", paddingVertical: hp(1.5), paddingHorizontal: wp(4) }}>
          <View className="flex-row items-center">
            <ExpoImage
              source={{ uri: avatarUrl }}
              style={{ width: wp(isTablet ? 7 : 14), height: wp(isTablet ? 7 : 14), borderRadius: 999, marginRight: wp(3) }}
              contentFit="cover"
              // cache + placeholder = load cepat & halus
              cachePolicy="disk"
              placeholder={require("@assets/avatar-placeholder.jpg")} // siapkan png kecil 1–2 KB
              transition={150}
            />
            <View>
              {NameText}
              {EmailText}
            </View>
          </View>
          <TouchableOpacity activeOpacity={0.7} onPress={() => router.push("/trainer/profile/edit")}>
            <PencilIcon color="#d6b25e" size={isTablet ? wp(2.5) : wp(5)} />
          </TouchableOpacity>
        </View>

        {/* Menu */}
        <Text className="text-gray-400" style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginBottom: hp(1) }}>Akun</Text>
        <View>
          <MenuItem icon={<ChevronRightIcon color="#d6b25e" size={0} />} label="FAQ"
            chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />} />
          <MenuItem icon={<ChevronRightIcon color="#d6b25e" size={0} />} label="Privacy Policy"
            onPress={() => router.push("/trainer/profile/privacy")}
            chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />} />
          <MenuItem icon={<ChevronRightIcon color="#d6b25e" size={0} />} label="Terms of Service"
            chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />} />
          <MenuItem icon={<ChevronRightIcon color="#d6b25e" size={0} />} label="Personal Trainer"
            chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />} />
          <MenuItem icon={<ChevronRightIcon color="#d6b25e" size={0} />} label="Verification Data"
            onPress={() => router.push("/trainer/profile/verifyData")}
            chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />} />
          <MenuItem icon={<ChevronRightIcon color="red" size={0} />} label="Logout" textColor="text-red-500"
            chevron={<ChevronRightIcon color="red" size={isTablet ? wp(2.2) : wp(4)} />} onPress={handleLogout} />
        </View>

        <View className="flex-row justify-center" style={{ marginTop: hp(10) }}>
          <LogoMarkSmall size={isTablet ? wp(5) : wp(8)} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
