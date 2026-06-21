// trainer/message/index.tsx
import React, { useEffect, useState } from "react";
import ChatScreen from "@components/ui/ChatScreen";
import { View, Text, Image, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { useRouter, useLocalSearchParams } from "expo-router";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";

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
        .from("profiles")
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
          setStatusText(`Last seen ${new Date(row.last_seen_at).toLocaleString()}`);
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
      .channel(`user-status-header-customer-${uid}`)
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
      colors={colors.gradient}
      style={{ flex: 1 }}
    >
      {/* Header Customer */}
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

        <View>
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
      </View>

      {/* Chat reusable */}
      <ChatScreen meRole="trainer" otherName={displayName} />
    </LinearGradient>
  );
};

export default TrainerChat;
