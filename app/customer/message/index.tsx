// customer/message/index.tsx
import React, { useEffect, useState } from "react";
import ChatScreen from "@components/ui/ChatScreen";
import { View, Text, Image, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
// Ikon paket Figma; nama lama dipertahankan sebagai alias agar JSX tak berubah.
import { BackIconFigma as ArrowLeftIcon } from "@lib/icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { supabase } from "@lib/supabase";
import { formatLastSeenAt } from "@lib/formatLastSeenAt";
import { C } from "@components/auth/AuthTokens";

type Props = { title?: string; backTo?: string };

const ONLINE_WINDOW_MS = 5 * 60 * 1000; // 5 menit

const CustomerChat: React.FC<Props> = () => {
  const router = useRouter();
  const { isTablet } = useScreenSize();
  const params = useLocalSearchParams<{
    otherName?: string;
    trainerId?: string;
    meRole?: string;
    conversationId?: string;
  }>();

  const displayName = (params.otherName as string) || "Coach";
  const trainerId = params.trainerId as string | undefined;

  const [avatar, setAvatar] = useState<string>(
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      "Coach"
    )}&background=2b2b2b&color=facc15`
  );

  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [statusText, setStatusText] = useState<string>("Checking status...");

  // Avatar trainer
  useEffect(() => {
    let mounted = true;
    const cid = trainerId;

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
  }, [trainerId, displayName]);

  // Status online trainer
  useEffect(() => {
    let mounted = true;
    const uid = trainerId;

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
          tag: "CustomerChat:computeFromRow(load user_status)"
        })
        setIsOnline(false);
        setStatusText("Offline");
        return;
      }
      computeFromRow(data);
    })();

    const channel = supabase
      .channel(`user-status-header-trainer-${uid}-${Math.random()}`)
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
  }, [trainerId]);

  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={{ flex: 1 }}
    >
      {/* Header Coach */}
      <View className="flex-row items-center border-b border-[#2A2A2A] pt-20 pb-4 px-4">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.back()}
          className="rounded-full m bg-[#2B2B2B] justify-center items-center"
          style={{
            padding: wp(isTablet ? 1.5 : 2.5),
            marginRight: wp(2),
          }}
        >
          <ArrowLeftIcon size={wp(isTablet ? 2.5 : 5)} color="#C8A94F" />
        </TouchableOpacity>

        <Image
          source={{ uri: avatar }}
          className="w-12 ml-3 h-12 rounded-full mr-3"
        />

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
            <Text className="text-[#999] text-xs">
              {statusText}
            </Text>
          </View>
        </View>
      </View>

      {/* Chat reusable */}
      <ChatScreen meRole="customer" otherName={displayName} />
    </LinearGradient>
  );
};

export default CustomerChat;
