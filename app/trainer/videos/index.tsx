// app/trainer/videos/index.tsx
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useFocusEffect } from "expo-router";
import { PencilSquareIcon, TrashIcon, FilmIcon } from "react-native-heroicons/outline";
import HeaderActions from "@ui/BackChatHeader";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTheme } from "@hooks/useTheme";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { loadTrainerVideos, deleteTrainerVideo, getVideoPublicUrl, type TrainerVideo } from "@lib/trainer/videoActions";

export default function ManageVideoScreen() {
  const { colors } = useTheme();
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
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer/profile" />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 90, marginBottom: 20 }}>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>Manage Video</Text>
        <TouchableOpacity onPress={() => router.push("/trainer/videos/upload")} style={{ backgroundColor: "#E7CA66", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 }}>
          <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Upload Video</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color="#E7CA66" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />}
        >
          {videos.length === 0 ? (
            <Text style={{ color: colors.subtext, textAlign: "center", marginTop: 20, fontStyle: "italic" }}>Belum ada video.</Text>
          ) : (
            videos.map((v) => (
              <View key={v.id} style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
                {v.thumbnail_path ? (
                  <Image source={{ uri: getVideoPublicUrl(v.thumbnail_path) }} style={{ width: 96, height: 72, borderRadius: 10 }} />
                ) : (
                  <View style={{ width: 96, height: 72, borderRadius: 10, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
                    <FilmIcon size={28} color={colors.subtext} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  {!!v.category_name && <Text style={{ color: "#E7CA66", fontSize: 11, fontWeight: "600" }}>{v.category_name}</Text>}
                  <Text style={{ color: colors.text, fontWeight: "600" }} numberOfLines={2}>{v.title}</Text>
                  <Text style={{ color: colors.subtext, fontSize: 11, marginTop: 4 }}>
                    {v.views} Views · {new Date(v.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 12, marginTop: 6 }}>
                    <TouchableOpacity onPress={() => router.push(`/trainer/videos/${v.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <PencilSquareIcon size={14} color="#E7CA66" />
                      <Text style={{ color: "#E7CA66", fontSize: 12 }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(v)} style={{ padding: 4 }}>
                      <TrashIcon size={16} color="#E56D61" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </LinearGradient>
  );
}
