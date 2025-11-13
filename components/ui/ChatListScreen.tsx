import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  TextInput,
  Dimensions,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  ChatBubbleLeftEllipsisIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";

export type Role = "trainer" | "customer";

type ChatPreview = {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastTime: string;
  unread?: number;
  online?: boolean;
};

const ChatCard: React.FC<{ item: ChatPreview; onPress: () => void }> = ({
  item,
  onPress,
}) => (
  <TouchableOpacity
    activeOpacity={0.85}
    onPress={onPress}
    className="flex-row items-center p-4 mb-3 rounded-2xl bg-[#121212] border border-[#E7CA66]/15"
    style={{
      shadowColor: "#E7CA66",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 3,
      elevation: 3,
    }}
  >
    {/* Avatar Section */}
    <View>
      <Image
        source={{ uri: item.avatar }}
        className="w-14 h-14 rounded-full border border-[#E7CA66]/40"
      />
      {item.online && (
        <View className="absolute bottom-1 right-1 w-3.5 h-3.5 bg-green-500 border-2 border-[#121212] rounded-full" />
      )}
    </View>

    {/* Chat Info */}
    <View className="flex-1 ml-3">
      <View className="flex-row justify-between items-center">
        <Text
          numberOfLines={1}
          className="text-[#E7CA66] font-semibold text-[15px]"
        >
          {item.name}
        </Text>
        <Text className="text-gray-400 text-[11px]">{item.lastTime}</Text>
      </View>
      <Text
        numberOfLines={1}
        className="text-gray-300 text-[13px] opacity-80 mt-1"
      >
        {item.lastMessage}
      </Text>
    </View>

    {/* Right Section */}
    {item.unread ? (
      <View className="ml-2 bg-[#E7CA66] rounded-full px-2 py-0.5">
        <Text className="text-black text-[11px] font-bold">
          {item.unread}
        </Text>
      </View>
    ) : (
      <ArrowRightIcon color="#E7CA66" size={wp(4.5)} />
    )}
  </TouchableOpacity>
);

const ChatListScreen: React.FC<{ role: Role }> = ({ role }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [search, setSearch] = useState("");

  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  useEffect(() => {
    setTimeout(() => {
      setChats([
        {
          id: "1",
          name: role === "customer" ? "Coach Riko" : "Customer Dinda",
          avatar:
            role === "customer"
              ? "https://i.pravatar.cc/100?img=12"
              : "https://i.pravatar.cc/100?img=28",
          lastMessage: "Great job on today’s workout! 💪",
          lastTime: "09:45 AM",
          unread: 2,
          online: true,
        },
        {
          id: "2",
          name: role === "customer" ? "Coach Arman" : "Customer Fajar",
          avatar:
            role === "customer"
              ? "https://i.pravatar.cc/100?img=45"
              : "https://i.pravatar.cc/100?img=47",
          lastMessage: "Don’t forget to hydrate 💧",
          lastTime: "Yesterday",
        },
        {
          id: "3",
          name: role === "customer" ? "Coach Yuna" : "Customer Bagas",
          avatar:
            role === "customer"
              ? "https://i.pravatar.cc/100?img=21"
              : "https://i.pravatar.cc/100?img=15",
          lastMessage: "Let's adjust your next session schedule.",
          lastTime: "2 days ago",
          online: true,
        },
      ]);
      setLoading(false);
    }, 800);
  }, [role]);

  const handlePress = (item: ChatPreview) => {
    const base = role === "customer" ? "/customer/message" : "/trainer/message";
    router.push({
      pathname: base,
      params: { otherName: item.name, meRole: role },
    });
  };

  const handleAddChat = () => {
    const target = role === "customer" ? "Trainer" : "Customer";
    Alert.alert(
      "Start New Chat",
      `Would you like to start a chat with a ${target}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Yes",
          onPress: () => {
            router.push({
              pathname:
                role === "customer"
                  ? "/customer/message"
                  : "/trainer/message",
              params: {
                otherName:
                  role === "customer" ? "New Trainer" : "New Customer",
                meRole: role,
              },
            });
          },
        },
      ]
    );
  };

  const filteredChats = useMemo(
    () => chats.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())),
    [search, chats]
  );

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-black justify-center items-center">
        <ActivityIndicator size="large" color="#E7CA66" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-black">
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View className="flex-row justify-between items-center mb-3 pt-4 pb-4">
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() =>
                router.push(role === "customer" ? "/customer" : "/trainer")
              }
              className="bg-[#111111] p-2 rounded-full border border-[#E7CA66]/20 mr-2"
            >
              <ArrowLeftIcon size={20} color="#E7CA66" />
            </TouchableOpacity>
            <Text
              className={`text-[#E7CA66] font-bold pl-4 ${
                isTablet ? "text-[26px]" : "text-[22px]"
              }`}
            >
              {role === "customer" ? "My Trainers" : "My Customers"}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() =>
              Alert.alert("Coming Soon!", "Chat settings will be here.")
            }
            className="bg-[#111111] p-2 rounded-full border border-[#E7CA66]/20"
          >
            <ChatBubbleLeftEllipsisIcon size={20} color="#E7CA66" />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View className="flex-row items-center bg-[#0F0F0F] border border-[#E7CA66]/20 rounded-full px-3 py-2 mb-4">
          <MagnifyingGlassIcon size={18} color="#E7CA66" />
          <TextInput
            placeholder="Search chat..."
            placeholderTextColor="#888"
            value={search}
            onChangeText={setSearch}
            className="flex-1 text-white ml-2"
          />
        </View>

        {/* Chat List */}
        {filteredChats.length === 0 ? (
          <View className="flex-1 justify-center items-center">
            <Text className="text-gray-400 text-center text-[13px]">
              No chats found 😔
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredChats}
            keyExtractor={(i) => i.id}
            renderItem={({ item }) => (
              <ChatCard item={item} onPress={() => handlePress(item)} />
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 130 }}
          />
        )}

        {/* Floating Add Chat Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleAddChat}
          className="absolute bottom-6 right-6 bg-[#E7CA66] p-4 rounded-full"
          style={{
            shadowColor: "#E7CA66",
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.4,
            shadowRadius: 6,
            elevation: 8,
          }}
        >
          <PlusIcon size={22} color="#000" />
        </TouchableOpacity>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default ChatListScreen;
