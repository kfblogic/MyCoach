// app/customer/videos/index.tsx — Figma_Customer/Home/Videos.png
// Feed video coach (dulu route ini dipakai pustaka animasi latihan, sekarang
// pustaka itu pindah ke /customer/workouts).
import React, { useState } from "react";
import { View, Text, TextInput, ScrollView, RefreshControl } from "react-native";
import { useLocalSearchParams } from "expo-router";

import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import VideoCard from "@components/customer/VideoCard";
import { CategoryLoader } from "@ui/CategoryLoader";
import { useCoachVideoFeed } from "@hooks/customer/useCoachVideos";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { heightPercentageToDP as hp } from "react-native-responsive-screen";
import { svgIcon } from "@lib/icons";
import SearchSvg from "@icons/search.svg";

const SearchIcon = svgIcon(SearchSvg);
const H_PAD = cw(4.3);
const GAP = cw(3.2);

export default function CustomerVideos() {
  const { categoryId, trainerId } = useLocalSearchParams<{ categoryId?: string; trainerId?: string }>();
  const headerTop = useHeaderContentTop();
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const { videos, loading, reload } = useCoachVideoFeed({
    search,
    categoryId: categoryId ?? null,
    trainerId: trainerId ?? null,
    limit: 30,
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <HeaderActions backTo="back" title="Videos" forceDark hideChat />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: headerTop, paddingBottom: hp("6%") }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />
        }
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: C.surface,
            borderRadius: cw(3.2),
            paddingHorizontal: cw(4),
          }}
        >
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search Videos"
            placeholderTextColor={C.placeholder}
            style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.6), color: C.textPrimary, paddingVertical: cw(3.2) }}
          />
          <SearchIcon size={cw(4.8)} color={C.primary} />
        </View>

        {loading && videos.length === 0 ? (
          <View style={{ paddingVertical: hp("6%") }}>
            <CategoryLoader size={150} label="Memuat video coach…" />
          </View>
        ) : videos.length === 0 ? (
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.5),
              color: C.textSecondary,
              textAlign: "center",
              marginTop: hp("8%"),
            }}
          >
            No coach videos yet.
          </Text>
        ) : (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: GAP,
              marginTop: hp("2%"),
            }}
          >
            {videos.map((video) => (
              <VideoCard key={video.id} video={video} width={`${(100 - 4) / 2}%`} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
