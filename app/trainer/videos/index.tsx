// app/trainer/videos/index.tsx
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useFocusEffect } from "expo-router";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { TrashIconFigma as TrashIcon, VideoIcon as FilmIcon } from "@lib/icons";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { loadTrainerVideos, deleteTrainerVideo, getVideoPublicUrl, type TrainerVideo } from "@lib/trainer/videoActions";

export default function ManageVideoScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { userId } = useAuthUserId();
  const [videos, setVideos] = useState<TrainerVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!userId) return;
    try {
      if (!opts?.silent) setLoading(true);
      setVideos(await loadTrainerVideos(userId));
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "ManageVideoScreen:load" });
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load({ silent: true });
    setRefreshing(false);
  };

  const handleDelete = (video: TrainerVideo) => {
    showAppAlert({
      type: "warning",
      title: "Hapus Video",
      message: "Video ini akan dihapus permanen.",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus", style: "destructive", onPress: async () => {
            try {
              await deleteTrainerVideo(video.id);
              load();
            } catch (e: any) {
              logErrorToServer({ error: e, tag: "ManageVideoScreen:delete" });
              showAppAlert({ type: "error", title: "Error", message: "Gagal menghapus video." });
            }
          },
        },
      ],
    });
  };

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, paddingHorizontal: cw(5) }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: insets.top + 12, marginBottom: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <ArrowLeftIcon size={cw(5.5)} color={C.textPrimary} />
          </TouchableOpacity>
          <Text style={{ color: C.textPrimary, fontSize: cw(4.6), marginLeft: cw(3) }}>Manage Video</Text>
        </View>
        <TouchableOpacity onPress={() => router.push("/trainer/videos/upload")} style={{ backgroundColor: C.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 }}>
          <Text style={{ color: C.bg, fontWeight: "700", fontSize: cw(3.4) }}>Upload Video</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={C.primary} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primary]} />}
        >
          {videos.length === 0 ? (
            <View style={{ alignItems: "center", marginTop: 40 }}>
              <FilmIcon size={40} color={C.textMuted} />
              <Text style={{ color: C.textMuted, textAlign: "center", marginTop: 12 }}>Belum ada video.</Text>
            </View>
          ) : (
            videos.map((v) => (
              <View key={v.id} style={{ flexDirection: "row", gap: 12, marginBottom: 22 }}>
                {v.thumbnail_path ? (
                  <Image source={{ uri: getVideoPublicUrl(v.thumbnail_path) }} style={{ width: 96, height: 88, borderRadius: 12 }} />
                ) : (
                  <View style={{ width: 96, height: 88, borderRadius: 12, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}>
                    <FilmIcon size={28} color={C.textMuted} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  {!!v.category_name && <Text style={{ color: C.primary, fontSize: 12, fontWeight: "600" }}>{v.category_name}</Text>}
                  <Text style={{ color: C.textPrimary, fontWeight: "700", fontSize: cw(3.6) }} numberOfLines={2}>{v.title}</Text>
                  <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 4 }}>
                    {v.views} Views · {new Date(v.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                  </Text>
                  <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 14, marginTop: 8 }}>
                    <TouchableOpacity onPress={() => router.push(`/trainer/videos/${v.id}`)} style={{ borderWidth: 1, borderColor: C.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 5 }}>
                      <Text style={{ color: C.primary, fontSize: 12, fontWeight: "600" }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(v)}>
                      <TrashIcon size={16} color={C.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </LinearGradient>
  );
}
