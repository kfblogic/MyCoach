// components/trainer/LocalVideoDemoModal.tsx
// Demo lokal fitur "My Videos" — belum terhubung ke backend (Supabase trainer_videos
// masih "Coming Soon"), tapi bisa dicoba end-to-end pakai video dari galeri device sendiri:
// pilih video -> tersimpan di AsyncStorage (lokal, per-device) -> bisa diputar lagi kapan saja.
// ponytail: sengaja tanpa upload/network sama sekali — murni preview lokal sampai backend asli aktif.
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Modal, FlatList, TextInput } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import { FilmIcon, PlusIcon, PlayIcon, TrashIcon, XMarkIcon, ArrowLeftIcon } from "react-native-heroicons/solid";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";

const STORAGE_KEY = "trainer_local_video_demo_v1";

type LocalVideo = { id: string; uri: string; title: string };

async function loadLocalVideos(): Promise<LocalVideo[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveLocalVideos(videos: LocalVideo[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(videos));
}

export default function LocalVideoDemoModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const [videos, setVideos] = useState<LocalVideo[]>([]);
  const [playing, setPlaying] = useState<LocalVideo | null>(null);
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");

  const player = useVideoPlayer(playing?.uri ?? "", (p) => { p.loop = false; });

  const refresh = useCallback(async () => {
    setVideos(await loadLocalVideos());
  }, []);

  useEffect(() => {
    if (visible) refresh();
  }, [visible, refresh]);

  const pickVideo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAppAlert({ type: "warning", title: "Izin diperlukan", message: "Izinkan akses galeri untuk memilih video." });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 1 });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setPendingUri(result.assets[0].uri);
    setTitleDraft(`Video Latihan ${videos.length + 1}`);
  };

  const confirmAdd = async () => {
    if (!pendingUri) return;
    const next = [...videos, { id: String(Date.now()), uri: pendingUri, title: titleDraft.trim() || "Video Latihan" }];
    setVideos(next);
    await saveLocalVideos(next);
    setPendingUri(null);
    setTitleDraft("");
  };

  const removeVideo = (id: string) => {
    showAppAlert({
      type: "warning",
      title: "Hapus Video",
      message: "Hapus video ini dari daftar lokal?",
      actions: [
        { label: "Batal", style: "cancel" },
        {
          label: "Hapus", style: "destructive",
          onPress: async () => {
            const next = videos.filter((v) => v.id !== id);
            setVideos(next);
            await saveLocalVideos(next);
          },
        },
      ],
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
        {playing ? (
          <View style={{ flex: 1 }}>
            <TouchableOpacity onPress={() => setPlaying(null)} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <ArrowLeftIcon size={20} color="#E7CA66" />
              <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Kembali</Text>
            </TouchableOpacity>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16, marginBottom: 12 }}>{playing.title}</Text>
            <VideoView player={player} style={{ width: "100%", height: 260, borderRadius: 16 }} allowsFullscreen nativeControls />
            <Text style={{ color: colors.subtext, fontSize: 12, marginTop: 16, textAlign: "center" }}>
              Preview lokal — video ini tersimpan di perangkatmu saja, belum diunggah ke server.
            </Text>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 20 }}>My Videos (Preview)</Text>
              <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
                <XMarkIcon size={22} color={colors.subtext} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: colors.subtext, fontSize: 12.5, marginBottom: 16, lineHeight: 18 }}>
              Fitur video terhubung server masih "Coming Soon" — tapi kamu bisa coba alurnya sekarang: pilih video dari galeri,
              tersimpan di HP-mu sendiri (local storage), dan bisa diputar ulang kapan saja.
            </Text>

            {pendingUri ? (
              <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 16 }}>
                <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 6 }}>Judul Video</Text>
                <TextInput
                  value={titleDraft}
                  onChangeText={setTitleDraft}
                  placeholder="Video Latihan"
                  placeholderTextColor={colors.placeholder}
                  style={{ backgroundColor: colors.input, borderRadius: 10, padding: 10, color: colors.text, marginBottom: 12 }}
                />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <TouchableOpacity onPress={() => setPendingUri(null)} style={{ flex: 1, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 10, paddingVertical: 11, alignItems: "center" }}>
                    <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Batal</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={confirmAdd} style={{ flex: 1, backgroundColor: "#E7CA66", borderRadius: 10, paddingVertical: 11, alignItems: "center" }}>
                    <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Simpan</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                onPress={pickVideo}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 12, paddingVertical: 14, marginBottom: 16 }}
              >
                <PlusIcon size={16} color="#E7CA66" />
                <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Tambah Video dari Galeri</Text>
              </TouchableOpacity>
            )}

            <FlatList
              data={videos}
              keyExtractor={(v) => v.id}
              contentContainerStyle={{ paddingBottom: 40 }}
              ListEmptyComponent={
                <View style={{ alignItems: "center", paddingVertical: 40 }}>
                  <FilmIcon size={32} color={colors.subtext} />
                  <Text style={{ color: colors.subtext, marginTop: 10, textAlign: "center" }}>Belum ada video contoh.{"\n"}Tambahkan satu untuk mencoba fiturnya.</Text>
                </View>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => setPlaying(item)}
                  style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, marginBottom: 10 }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: "rgba(231,202,102,0.15)", alignItems: "center", justifyContent: "center" }}>
                    <PlayIcon size={18} color="#E7CA66" />
                  </View>
                  <Text style={{ flex: 1, color: colors.text, fontWeight: "600", marginLeft: 12 }} numberOfLines={1}>{item.title}</Text>
                  <TouchableOpacity onPress={() => removeVideo(item.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <TrashIcon size={16} color="#E56D61" />
                  </TouchableOpacity>
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </LinearGradient>
    </Modal>
  );
}
