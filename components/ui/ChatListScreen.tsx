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
  RefreshControl,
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
import { useTheme } from "@hooks/useTheme";
import { useTranslation } from "@lib/i18n/useTranslation";
import { showAppAlert } from "@components/ui/AppAlert";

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

const ChatCard: React.FC<{
  item: ChatPreview;
  onPress: () => void;
  theme: "light" | "dark";
  colors: ReturnType<typeof useTheme>["colors"];
}> = React.memo((
  { item, onPress, theme, colors }
) => (
  <TouchableOpacity
    activeOpacity={0.85}
    onPress={onPress}
    className="flex-row items-center p-4 mb-3 rounded-2xl border"
    style={{
      backgroundColor: colors.surface,
      borderColor: colors.border,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: theme === "light" ? 0.16 : 0.3,
      shadowRadius: 4,
      elevation: 3,
    }}
  >
    {/* Avatar Section */}
    <View>
      <Image
        source={{ uri: item.avatar }}
        className="w-14 h-14 rounded-full"
        style={{
          backgroundColor: colors.surfaceAlt,
          borderWidth: 1.5,
          borderColor: item.unread && item.unread > 0 ? "#E7CA66" : colors.border,
        }}
      />
      {item.online && (
        <View
          className="absolute bottom-1 right-1 w-3.5 h-3.5 bg-green-500 border-2 rounded-full"
          style={{ borderColor: colors.surface }}
        />
      )}
    </View>

    {/* Chat Info */}
    <View className="flex-1 ml-3">
      <View className="flex-row justify-between items-center">
        <Text
          numberOfLines={1}
          className={`font-semibold text-[16px] ${item.unread && item.unread > 0 ? "text-[#E7CA66]" : theme === "light" ? "text-[#0a0a0a]" : "text-white"}`}
        >
          {item.name}
        </Text>
        <Text style={{ color: colors.subtext }} className="text-[11px]">{item.lastTime}</Text>
      </View>
      <Text
        numberOfLines={1}
        className={`${item.unread && item.unread > 0 ? "font-medium" : ""} text-[13px] mt-1`}
        style={{ color: item.unread && item.unread > 0 ? colors.text : colors.subtext }}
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
  const { theme, colors } = useTheme();
  const { t } = useTranslation();

  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  const isTrainer = role === "trainer";

  const [refreshing, setRefreshing] = useState(false);

  const {
    chats: trainerChats,
    loading: trainerLoading,
    reload: reloadTrainerChats,
  } = useTrainerChatList();
  const {
    chats: customerChats,
    loading: customerLoading,
    reload: reloadCustomerChats,
  } = useCustomerChatList();

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.resolve(isTrainer ? reloadTrainerChats() : reloadCustomerChats());
    setRefreshing(false);
  }, [isTrainer, reloadTrainerChats, reloadCustomerChats]);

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

  const [filter, setFilter] = useState<"all" | "unread" | "active">("all");

  const filteredChats = useMemo(
    () =>
      baseChats
        .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
        .filter((c) => {
          if (filter === "unread") return (c.unread ?? 0) > 0;
          if (filter === "active") return !!c.online;
          return true;
        }),
    [search, baseChats, filter]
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
        showAppAlert({ type: "info", title: t("chat", "noNewCustomerTitle"), message: t("chat", "noNewCustomerDesc") });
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
      showAppAlert({
        type: "info",
        title: "Tidak ada trainer baru",
        message: "Semua trainer yang kamu booking sudah punya chat.",
      });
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
      <SafeAreaView className="flex-1 justify-center items-center" style={{ backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color="#E7CA66" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.bg }}>
      <LinearGradient
        colors={colors.gradient}
        style={{ flex: 1 }}
      >
        {/* Header */}
        {isTrainer ? (
          <View className="px-4 pt-4 pb-4">
            <Text className={`text-white font-extrabold ${isTablet ? "text-[34px]" : "text-[28px]"}`}>
              {t("chat", "title")}
            </Text>
          </View>
        ) : (
          <View className="flex-row justify-between items-center mb-3 pt-4 pb-4">
            <View className="flex-row items-center ml-3">
              <TouchableOpacity
                onPress={() =>
                  router.back()
                }
                className="p-2 rounded-full border mr-2"
                style={{ backgroundColor: colors.iconSurface, borderColor: colors.border }}
              >
                <ArrowLeftIcon size={20} color="#E7CA66" />
              </TouchableOpacity>
              <Text
                className={`text-[#E7CA66] font-bold pl-4 ${isTablet ? "text-[26px]" : "text-[22px]"
                  }`}
              >
                My Trainers
              </Text>
            </View>

            <TouchableOpacity
              onPress={() =>
                showAppAlert({ type: "info", title: "Coming Soon!", message: "Chat settings will be here." })
              }
              className="p-2 rounded-full border"
              style={{ backgroundColor: colors.iconSurface, borderColor: colors.border }}
            >
              <ChatBubbleLeftEllipsisIcon size={20} color="#E7CA66" />
            </TouchableOpacity>
          </View>
        )}

        {isTrainer && (
          <View className="flex-row px-4 gap-2 mb-4">
            {([
              { key: "all", labelKey: "filterAll" },
              { key: "unread", labelKey: "filterUnread" },
              { key: "active", labelKey: "filterActive" },
            ] as const).map((f) => {
              const active = filter === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setFilter(f.key)}
                  className="rounded-full border px-4 py-2"
                  style={{
                    borderColor: active ? "#E7CA66" : colors.border,
                    backgroundColor: active ? "rgba(231,202,102,0.15)" : colors.surface,
                  }}
                >
                  <Text style={{ color: active ? "#E7CA66" : colors.subtext, fontWeight: active ? "700" : "500" }}>
                    {t("chat", f.labelKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Search Bar */}
        <View
          className="flex-row items-center border rounded-full px-3 py-2 mb-4 mx-4"
          style={{ backgroundColor: colors.input, borderColor: colors.border }}
        >
          <TextInput
            placeholder={t("chat", "searchChats")}
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
            className="flex-1 mr-2"
            style={{ color: colors.text }}
          />
          <MagnifyingGlassIcon size={18} color="#E7CA66" />
        </View>

        {/* Chat List */}
        {filteredChats.length === 0 ? (
          <View className="flex-1 justify-center items-center px-6">
            <Text className="text-center text-[13px] leading-5" style={{ color: colors.subtext }}>
              {hasAnyChats
                ? t("chat", "noMatch")
                : isTrainer
                  ? t("chat", "noChatsTrainer")
                  : "Belum ada riwayat chat dengan coach.\nTekan tombol + untuk memulai chat dengan trainer yang sudah kamu booking."}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredChats}
            keyExtractor={(i) => i.id}
            renderItem={({ item }) => (
              <ChatCard
                item={item}
                onPress={() => handlePress(item)}
                theme={theme}
                colors={colors}
              />
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 130, paddingHorizontal: 16 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />
            }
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
          className="absolute right-6 bg-[#E7CA66] p-4 rounded-full"
          style={{
            bottom: isTrainer ? 92 : 24,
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
