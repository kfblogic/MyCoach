import React, { useCallback, useMemo, useState } from "react";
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
  MagnifyingGlassIcon,
  PlusIcon,
  ChatBubbleLeftEllipsisIcon,
} from "react-native-heroicons/solid";
import { useTrainerChatList } from "@hooks/trainer/useTrainerChatList";
import { useCustomerChatList } from "@hooks/customer/useCustomerChatList";

export type Role = "trainer" | "customer";

type ChatPreview = {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastTime: string;
  unread?: number;
  online?: boolean;
  customerId?: string; // dipakai sisi trainer
  trainerId?: string;  // dipakai sisi customer
  isNew?: boolean;
};

const ChatCard: React.FC<{ item: ChatPreview; onPress: () => void }> = React.memo((
  { item, onPress }
) => (
  <TouchableOpacity
    activeOpacity={0.85}
    onPress={onPress}
    className="flex-row items-center p-4 mb-3 rounded-2xl bg-[#161616] border border-[#2a2a2a]"
    style={{
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 3,
    }}
  >
    {/* Avatar Section */}
    <View>
      <Image
        source={{ uri: item.avatar }}
        className="w-14 h-14 rounded-full bg-[#222]"
        style={{ borderWidth: 1.5, borderColor: item.unread && item.unread > 0 ? "#E7CA66" : "#333" }}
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
          className={`font-semibold text-[16px] ${item.unread && item.unread > 0 ? "text-[#E7CA66]" : "text-white"}`}
        >
          {item.name}
        </Text>
        <Text className="text-gray-400 text-[11px]">{item.lastTime}</Text>
      </View>
      <Text
        numberOfLines={1}
        className={`${item.unread && item.unread > 0 ? "text-gray-200 font-medium" : "text-gray-400"} text-[13px] mt-1`}
      >
        {item.lastMessage}
      </Text>
    </View>

    {/* Right Section */}
    {item.unread && item.unread > 0 ? (
      <View className="ml-3 bg-[#E7CA66] rounded-full min-w-[22px] h-[22px] justify-center items-center px-1.5">
        <Text className="text-black text-[11px] font-extrabold">
          {item.unread}
        </Text>
      </View>
    ) : null}

  </TouchableOpacity>
));

const ChatListScreen: React.FC<{ role: Role }> = ({ role }) => {
  const router = useRouter();
  const [search, setSearch] = useState("");

  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  const isTrainer = role === "trainer";

  const {
    chats: trainerChats,
    loading: trainerLoading,
  } = useTrainerChatList();
  const {
    chats: customerChats,
    loading: customerLoading,
  } = useCustomerChatList();

  // pilih sumber data berdasarkan role
  const baseChats: ChatPreview[] = useMemo(() => {
    if (isTrainer) {
      return trainerChats.map((c) => ({
        id: c.id,
        name: c.name,
        avatar: c.avatar,
        lastMessage: c.lastMessage,
        lastTime: c.lastTime,
        customerId: c.customerId,
        isNew: c.isNew,
        online: c.online,
        unread: c.unread,
      }));
    }
    return customerChats.map((c) => ({
      id: c.id,
      name: c.name,
      avatar: c.avatar,
      lastMessage: c.lastMessage,
      lastTime: c.lastTime,
      trainerId: c.trainerId,
      isNew: c.isNew,
      online: c.online,
      unread: c.unread,
    }));
  }, [isTrainer, trainerChats, customerChats]);

  const loading = isTrainer ? trainerLoading : customerLoading;

  const filteredChats = useMemo(
    () =>
      baseChats.filter((c) =>
        c.name.toLowerCase().includes(search.toLowerCase())
      ),
    [search, baseChats]
  );

  const hasAnyChats = baseChats.length > 0;

  const handlePress = (item: ChatPreview) => {
    if (isTrainer) {
      const base = "/trainer/message";

      router.push({
        pathname: base,
        params: {
          otherName: item.name,
          meRole: "trainer",
          customerId: item.customerId,
          trainerId: undefined,
          conversationId: item.id.startsWith("new-") ? "" : item.id,
        },
      });
      return;
    }

    const base = "/customer/message";
    router.push({
      pathname: base,
      params: {
        otherName: item.name,
        meRole: "customer",
        trainerId: item.trainerId,
        conversationId: item.id.startsWith("new-") ? "" : item.id,
      },
    });
  };

  const handleAddChat = () => {
    if (isTrainer) {
      // trainer: hanya bisa add chat dengan customer yang bookings dia dan belum ada conversation (isNew)
      const target = baseChats.find((c) => c.customerId && c.isNew);

      if (!target) {
        Alert.alert(
          "Tidak ada customer baru",
          "Belum ada customer booking baru yang belum punya chat."
        );
        return;
      }

      router.push({
        pathname: "/trainer/message",
        params: {
          otherName: target.name,
          meRole: "trainer",
          customerId: target.customerId,
          conversationId: "",
        },
      });
      return;
    }

    // customer: hanya bisa add chat dengan trainer yang dia bookings dan belum ada conversation
    const target = baseChats.find((c) => c.trainerId && c.isNew);

    if (!target) {
      Alert.alert(
        "Tidak ada trainer baru",
        "Semua trainer yang kamu booking sudah punya chat."
      );
      return;
    }

    router.push({
      pathname: "/customer/message",
      params: {
        otherName: target.name,
        meRole: "customer",
        trainerId: target.trainerId,
        conversationId: "",
      },
    });
  };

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
          <View className="flex-row items-center ml-3">
            <TouchableOpacity
              onPress={() =>
                router.push(isTrainer ? "/trainer" : "/customer")
              }
              className="bg-[#111111] p-2 rounded-full border border-[#E7CA66]/20 mr-2"
            >
              <ArrowLeftIcon size={20} color="#E7CA66" />
            </TouchableOpacity>
            <Text
              className={`text-[#E7CA66] font-bold pl-4 ${isTablet ? "text-[26px]" : "text-[22px]"
                }`}
            >
              {isTrainer ? "My Customers" : "My Trainers"}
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
          <View className="flex-1 justify-center items-center px-6">
            <Text className="text-gray-400 text-center text-[13px] leading-5">
              {hasAnyChats
                ? "Chat tidak ditemukan untuk kata kunci ini."
                : isTrainer
                  ? "Belum ada riwayat chat dengan customer.\nTekan tombol + untuk memulai chat dengan customer yang sudah booking kamu."
                  : "Belum ada riwayat chat dengan coach.\nTekan tombol + untuk memulai chat dengan trainer yang sudah kamu booking."}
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
            initialNumToRender={10}
            maxToRenderPerBatch={5}
            windowSize={5}
            removeClippedSubviews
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
