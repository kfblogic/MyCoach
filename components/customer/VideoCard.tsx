// components/customer/VideoCard.tsx
// Kartu video coach — dipakai Home ("Popular Coach Videos"), layar Videos,
// tab Videos di Search Result, dan Related Videos di player.
import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { router } from "expo-router";

import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { getCategoryAccent } from "@lib/icons/categoryIcon";
import { getVideoPublicUrl, formatVideoDate, type PublicVideo } from "@lib/trainer/videoActions";

export function formatViews(v: number | null | undefined): string {
  const n = Number(v ?? 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M Views`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K Views`;
  return `${n} ${n === 1 ? "View" : "Views"}`;
}

export default function VideoCard({ video, width }: { video: PublicVideo; width?: number | string }) {
  const accent = getCategoryAccent(video.category_name);
  const thumb = video.thumbnail_path ? getVideoPublicUrl(video.thumbnail_path) : null;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push({ pathname: "/customer/videos/[videoId]", params: { videoId: video.id } })}
      style={{ width: (width as any) ?? "100%" }}
    >
      <View
        style={{
          width: "100%",
          aspectRatio: 4 / 3,
          borderRadius: cw(2.2),
          overflow: "hidden",
          backgroundColor: C.surface,
        }}
      >
        {thumb ? (
          <Image source={{ uri: thumb }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
        ) : null}

        {/* Chip coach di atas thumbnail */}
        <View
          style={{
            position: "absolute",
            top: cw(1.8),
            left: cw(1.8),
            flexDirection: "row",
            alignItems: "center",
            gap: cw(1.4),
            backgroundColor: "rgba(10,10,10,0.6)",
            borderRadius: cw(4),
            paddingVertical: cw(1),
            paddingHorizontal: cw(1.6),
          }}
        >
          {video.trainer_avatar_url ? (
            <Image
              source={{ uri: video.trainer_avatar_url }}
              style={{ width: cw(3.6), height: cw(3.6), borderRadius: cw(1.8) }}
            />
          ) : (
            <View
              style={{ width: cw(3.6), height: cw(3.6), borderRadius: cw(1.8), backgroundColor: C.surfaceAlt }}
            />
          )}
          <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: cw(2.7), color: "#FFF", maxWidth: cw(24) }}>
            {video.trainer_name}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: cw(1.8) }}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.body, fontSize: cw(2.9), color: accent.main }}>
          {video.category_name ?? "General"}
        </Text>
        <Text style={{ fontFamily: F.body, fontSize: cw(2.9), color: C.textSecondary, marginLeft: cw(2) }}>
          {formatViews(video.views)}
        </Text>
      </View>

      <Text
        numberOfLines={2}
        style={{ fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary, marginTop: cw(1), lineHeight: cw(5) }}
      >
        {video.title}
      </Text>

      <Text style={{ fontFamily: F.body, fontSize: cw(2.7), color: C.textMuted, marginTop: cw(0.6) }}>
        {formatVideoDate(video.created_at)}
      </Text>
    </TouchableOpacity>
  );
}
