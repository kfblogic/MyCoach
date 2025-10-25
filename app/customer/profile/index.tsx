import React from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import {
  QuestionMarkCircleIcon,
  ShieldCheckIcon,
  MegaphoneIcon,
  CheckCircleIcon,
  ArrowRightOnRectangleIcon,
  ChevronRightIcon,
  PencilIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  ArrowLeftIcon,
  UserGroupIcon,
} from "react-native-heroicons/solid";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { LogoMarkSmall } from "../../../components/LogoMarkSmall";
import { router } from "expo-router";
import { supabase } from "../../../lib/supabase";
import { Alert } from "react-native"; 

const handleLogout = async () => {
  try {
    await supabase.auth.signOut();
    router.replace("/login");
  } catch (e: any) {
    Alert.alert("Logout gagal", e?.message ?? "Coba lagi.");
  }
};

export default function ProfileScreen() {
  const { width } = useWindowDimensions();
  const isTablet = width > 768;

  interface MenuItemProps {
    icon: React.ReactNode;
    label: string;
    textColor?: string;
    chevronColor?: string;
    onPress?: () => void;
  }

  const MenuItem: React.FC<MenuItemProps> = ({
    icon,
    label,
    textColor = "text-white",
    chevronColor = "#d6b25e",
    onPress,
  }) => (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      className="flex-row items-center justify-between rounded-2xl mb-1"
      style={{
        backgroundColor: "rgba(0,0,0,0)",
        paddingVertical: hp(isTablet ? 1.8 : 1.6),
        paddingHorizontal: wp(isTablet ? 4 : 5),
      }}
    >
      <View className="flex-row items-center">
        {icon}
        <Text
          className={`${textColor} font-medium`}
          style={{
            marginLeft: wp(3.5),
            fontSize: isTablet ? wp(1.5) : wp(4),
          }}
        >
          {label}
        </Text>
      </View>

      <ChevronRightIcon color={chevronColor} size={isTablet ? wp(2.2) : wp(4)} />
    </TouchableOpacity>
  );

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp(6),
          paddingTop: hp(8),
          paddingBottom: hp(10),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View
          className="absolute top-0 left-0 right-0 flex-row justify-between items-center"
          style={{
            paddingHorizontal: wp(6),
            paddingTop: hp(7),
            zIndex: 10,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            className="bg-[#2B2518]/80 rounded-full border border-[#D6B24E]/30"
            style={{
              padding: wp(isTablet ? 1.5 : 2.5),
            }}
            onPress={() => router.push("/customer")}
          >
            <ArrowLeftIcon size={isTablet ? wp(2.5) : wp(5)} color="#D6B24E" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            className="relative bg-[#2B2518]/80 rounded-full border border-[#D6B24E]/30"
            style={{
              padding: wp(isTablet ? 1.5 : 2.5),
            }}
          >
            <ChatBubbleOvalLeftEllipsisIcon
              size={isTablet ? wp(2.5) : wp(5)}
              color="#D6B24E"
            />
            <View
              className="absolute bg-[#D6B24E] rounded-full"
              style={{
                top: hp(0.4),
                right: wp(0.7),
                width: wp(isTablet ? 0.8 : 2),
                height: wp(isTablet ? 0.8 : 2),
              }}
            />
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text
          className="text-[#d6b25e] font-extrabold"
          style={{
            fontSize: isTablet ? wp(3) : wp(8),
            marginTop: hp(10),
            marginBottom: hp(3),
          }}
        >
          Profil
        </Text>

        {/* Profile Card */}
        <View
          className="flex-row items-center justify-between rounded-2xl mb-8"
          style={{
            backgroundColor: "rgba(0,0,0,0)",
            paddingVertical: hp(1.5),
            paddingHorizontal: wp(4),
          }}
        >
          <View className="flex-row items-center">
            <Image
              source={{ uri: "https://i.pravatar.cc/150?img=15" }}
              style={{
                width: wp(isTablet ? 7 : 14),
                height: wp(isTablet ? 7 : 14),
                borderRadius: 999,
                marginRight: wp(3),
              }}
            />
            <View>
              <Text
                className="text-white font-semibold"
                style={{ fontSize: isTablet ? wp(1.5) : wp(4.5) }}
              >
                Andi Seandi
              </Text>
              <Text
                className="text-gray-400"
                style={{ fontSize: isTablet ? wp(1.2) : wp(3.5) }}
              >
                andi@gmail.com
              </Text>
            </View>
          </View>
          <TouchableOpacity activeOpacity={0.7}>
            <PencilIcon color="#d6b25e" size={isTablet ? wp(2.5) : wp(5)} />
          </TouchableOpacity>
        </View>

        {/* Account Section */}
        <Text
          className="text-gray-400"
          style={{
            fontSize: isTablet ? wp(1.3) : wp(3.3),
            marginBottom: hp(1),
          }}
        >
          Akun
        </Text>

        <View>
          <MenuItem
            icon={<QuestionMarkCircleIcon color="#d6b25e" size={wp(isTablet ? 2.5 : 5)} />}
            label="FAQ"
          />
          <MenuItem
            icon={<ShieldCheckIcon color="#d6b25e" size={wp(isTablet ? 2.5 : 5)} />}
            label="Ketentuan Privasi"
          />
          <MenuItem
            icon={<MegaphoneIcon color="#d6b25e" size={wp(isTablet ? 2.5 : 5)} />}
            label="Ketentuan Layanan"
          />
          <MenuItem
            icon={<UserGroupIcon color="#d6b25e" size={wp(isTablet ? 2.5 : 5)} />}
            label="Personal Trainer"
          />

          <MenuItem
            icon={<CheckCircleIcon color="#d6b25e" size={wp(isTablet ? 2.5 : 5)} />}
            label="Verification Data"
          />
          <MenuItem
            icon={<ArrowRightOnRectangleIcon color="red" size={wp(isTablet ? 2.5 : 5)} />}
            label="Logout"
            textColor="text-red-500"
            chevronColor="red"
            onPress={handleLogout}
          />
        </View>

        <View className="flex-row justify-center" style={{ marginTop: hp(10) }}>
          <LogoMarkSmall size={isTablet ? wp(5) : wp(8)} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
