import React from "react";
import ChatScreen from "my-coach/components/ui/ChatScreen";
import { View, Text, Image, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeftIcon, CheckBadgeIcon } from "react-native-heroicons/solid";
import { useRouter } from "expo-router";
import {
  widthPercentageToDP as wp,
} from "react-native-responsive-screen";
import { useScreenSize } from "my-coach/hooks/useScreenSize";

type Props = { title: string; backTo: string };

const CustomerChat: React.FC<Props> = ({ backTo }) => {
  const router = useRouter();
  const { isTablet } = useScreenSize();

  return (
    <LinearGradient
      colors={["#000000", "#1C1B1B", "#0D0D0D"]}
      style={{ flex: 1 }}
    >
      {/* Header Coach */}
      <View className="flex-row items-center border-b border-[#2A2A2A] pt-12 pb-4">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.push("/customer/message/CustomerChatList")}
          className="rounded-full bg-[#2B2B2B] justify-center items-center pl-4"
          style={{
            padding: wp(isTablet ? 1.5 : 2.5),
            marginRight: wp(2),
          }}
        >
          <ArrowLeftIcon size={wp(isTablet ? 2.5 : 5)} color="#C8A94F" />
        </TouchableOpacity>

        <Image
          source={{ uri: "https://i.pravatar.cc/100?img=12" }}
          className="w-12 h-12 rounded-full mr-3"
        />

        <View>
          <Text className="text-[#E7CA66] font-bold text-base">
            Coach Riko
          </Text>
          <View className="flex-row items-center space-x-1">
            <CheckBadgeIcon size={14} color="#E7CA66" />
            <Text className="text-[#999] text-xs">Verified Coach</Text>
          </View>
        </View>
      </View>

      {/* Chat reusable */}
      <ChatScreen meRole="customer" otherName="Coach Riko" />
    </LinearGradient>
  );
};

export default CustomerChat;
