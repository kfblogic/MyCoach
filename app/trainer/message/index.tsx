// trainer/message/index.tsx
import React, { useEffect, useState } from "react";
import ChatScreen from "@components/ui/ChatScreen";
import { View, Text, Image, TouchableOpacity, TextInput } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BackIconFigma as ArrowLeftIcon, SearchIcon as MagnifyingGlassIcon, SessionPlanIcon as ClipboardDocumentListIcon, CrossIcon as XMarkIcon } from "@lib/icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { supabase } from "@lib/supabase";
import { formatLastSeenAt } from "@lib/formatLastSeenAt";
import { useTheme } from "@hooks/useTheme";
import { C } from "@components/auth/AuthTokens";

type Props = { title?: string; backTo?: string };

const ONLINE_WINDOW_MS = 5 * 60 * 1000; // 5 menit

const TrainerChat: React.FC<Props> = ({ backTo }) => {
  const router = useRouter();
  const { isTablet } = useScreenSize();
  const { colors } = useTheme();

  const params = useLocalSearchParams<{
    otherName?: string;
    customerId?: string;
    conversationId?: string;
    meRole?: string;
  }>();

  const customerId = params.customerId as string | undefined;
  const displayName = (params.otherName as string) || "Customer";

  const [avatar, setAvatar] = useState<string>(
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      "Customer"
    )}&background=2b2b2b&color=facc15`
  );

  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [statusText, setStatusText] = useState<string>("Checking status...");
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Avatar customer
  useEffect(() => {
    let mounted = true;
    const cid = customerId;

    (async () => {
      if (!cid) {
        if (!mounted) return;
        setAvatar(
          `https://ui-avatars.com/api/?name=${encodeURIComponent(
            displayName
          )}&background=2b2b2b&color=facc15`
        );
        return;
      }

      const { data, error } = await supabase
        .from("profiles_public")
        .select("full_name, avatar_url")
        .eq("id", cid)
        .maybeSingle();

      if (!mounted) return;

      const name = data?.full_name || displayName;
      setAvatar(
        data?.avatar_url ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(
            name
          )}&background=2b2b2b&color=facc15`
      );
    })();

    return () => {
      mounted = false;
    };
  }, [customerId, displayName]);

  // Status online customer
  useEffect(() => {
    let mounted = true;
    const uid = customerId;

    if (!uid) {
      setIsOnline(false);
      setStatusText("Offline");
      return;
    }

    const computeFromRow = (row: any | null) => {
      if (!mounted) return;
      if (!row) {
        setIsOnline(false);
        setStatusText("Offline");
        return;
      }
      const last = row.last_seen_at ? new Date(row.last_seen_at).getTime() : 0;
      const diff = Date.now() - last;
      const online = row.is_online === true && diff < ONLINE_WINDOW_MS;

      if (online) {
        setIsOnline(true);
        setStatusText("Online");
      } else {
        setIsOnline(false);
        if (row.last_seen_at) {
          setStatusText(`Last seen ${formatLastSeenAt(row.last_seen_at)}`);
        } else {
          setStatusText("Offline");
        }
      }
    };

    (async () => {
      const { data, error } = await supabase
        .from("user_status")
        .select("user_id, is_online, last_seen_at")
        .eq("user_id", uid)
        .maybeSingle();

      if (!mounted) return;
      if (error) {
        logErrorToServer({
          error: error,
          tag: "TrainerChat:computeFromRow(load user_status)"
        })
        setIsOnline(false);
        setStatusText("Offline");
        return;
      }
      computeFromRow(data);
    })();

    const channel = supabase
      .channel(`user-status-header-customer-${uid}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "user_status",
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          computeFromRow(payload.new as any);
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [customerId]);

  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={{ flex: 1 }}
    >
      {/* Header Customer */}
      {searchMode ? (
        <View
          className="flex-row items-center border-b pt-20 pb-4 px-4"
          style={{ borderColor: colors.border }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => { setSearchMode(false); setSearchQuery(""); }}
            className="rounded-full justify-center items-center p-2 border mr-2"
            style={{ backgroundColor: colors.iconSurface, borderColor: colors.border }}
          >
            <ArrowLeftIcon size={20} color="#E7CA66" />
          </TouchableOpacity>
          <TextInput
            autoFocus
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search"
            placeholderTextColor={colors.placeholder}
            className="flex-1 mx-2"
            style={{ color: colors.text }}
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <XMarkIcon size={18} color="#E7CA66" />
            </TouchableOpacity>
          ) : (
            <MagnifyingGlassIcon size={18} color="#E7CA66" />
          )}
        </View>
      ) : (
        <View
          className="flex-row items-center border-b pt-20 pb-4 px-4"
          style={{ borderColor: colors.border }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              router.push(backTo || "/trainer/message/TrainerChatList")
            }
            className="rounded-full justify-center items-center p-2 border mr-2"
            style={{
              padding: wp(isTablet ? 1.5 : 2.5),
              backgroundColor: colors.iconSurface,
              borderColor: colors.border,
            }}
          >
            <ArrowLeftIcon size={20} color="#E7CA66" />
          </TouchableOpacity>

          {avatar ? (
            <Image
              source={{ uri: avatar }}
              className="w-12 h-12 rounded-full mr-3"
            />
          ) : (
            <View className="w-12 h-12 rounded-full" style={{ backgroundColor: colors.surfaceAlt }} />
          )}

          <View className="flex-1">
            <Text className="text-[#E7CA66] font-bold text-base">
              {displayName}
            </Text>
            <View className="flex-row items-center mt-1">
              <View
                className={`w-2 h-2 rounded-full mr-2 ${
                  isOnline ? "bg-green-500" : "bg-gray-500"
                }`}
              />
              <Text className="text-xs" style={{ color: colors.subtext }}>
                {statusText}
              </Text>
            </View>
          </View>

          <TouchableOpacity onPress={() => setSearchMode(true)} style={{ marginRight: 16 }}>
            <MagnifyingGlassIcon size={20} color="#E7CA66" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() =>
              router.push(`/trainer/members/${customerId}?name=${encodeURIComponent(displayName)}&avatar=${encodeURIComponent(avatar)}`)
            }
          >
            <ClipboardDocumentListIcon size={20} color="#E7CA66" />
          </TouchableOpacity>
        </View>
      )}

      {/* Chat reusable */}
      <ChatScreen meRole="trainer" otherName={displayName} searchQuery={searchMode ? searchQuery : undefined} />
    </LinearGradient>
  );
};

export default TrainerChat;
