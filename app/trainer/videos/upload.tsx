// app/trainer/videos/upload.tsx
import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import { FilmIcon, ArrowUpTrayIcon, ChevronDownIcon } from "react-native-heroicons/outline";
import HeaderActions from "@ui/BackChatHeader";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTheme } from "@hooks/useTheme";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { generateThumbnail, uploadTrainerVideo } from "@lib/trainer/videoActions";

export default function UploadVideoScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { userId } = useAuthUserId();
  const { groups } = useCategoriesRealtime();
  const allCategories = groups.flatMap((g) => g.categories.map((c: any) => ({ ...c, groupName: g.name })));

  const [step, setStep] = useState<1 | 2>(1);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(allCategories[0]?.id ?? null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const player = useVideoPlayer(videoUri ?? "", (p) => { p.loop = false; });

  const pickVideo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { showAppAlert({ type: "warning", title: "Izin diperlukan", message: "Izinkan akses galeri untuk memilih video." }); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 1 });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setVideoUri(result.assets[0].uri);
  };

  const selectedCategory = allCategories.find((c) => c.id === categoryId);
  const categoryStyle = selectedCategory ? getGroupStyle(selectedCategory.groupName) : null;

  const handleUpload = async () => {
    if (!userId || !videoUri) return;
    if (!title.trim()) { showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Title wajib diisi." }); return; }
    setUploading(true);
    try {
      const thumbnailUri = await generateThumbnail(videoUri);
      await uploadTrainerVideo({
        trainerId: userId,
        videoUri,
        thumbnailUri,
        title: title.trim(),
        description: description.trim(),
        categoryId,
      });
      router.back();
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "UploadVideoScreen:handleUpload" });
      showAppAlert({ type: "error", title: "Error", message: "Gagal mengunggah video." });
    } finally {
      setUploading(false);
    }
  };

  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer/videos" />
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 40, marginBottom: 24 }}>
        Upload Video
      </Text>

      {step === 1 && (
        <View style={{ flex: 1 }}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            {videoUri ? (
              <VideoView player={player} style={{ width: "100%", height: 260, borderRadius: 16 }} allowsFullscreen nativeControls />
            ) : (
              <>
                <View style={{ width: 96, height: 96, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                  <FilmIcon size={40} color={colors.subtext} />
                </View>
                <Text style={{ color: colors.subtext, marginBottom: 16 }}>Search video to upload</Text>
              </>
            )}
            <TouchableOpacity
              onPress={pickVideo}
              style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, marginTop: videoUri ? 16 : 0 }}
            >
              <ArrowUpTrayIcon size={16} color="#E7CA66" />
              <Text style={{ color: "#E7CA66", fontWeight: "600" }}>{videoUri ? "Change Video" : "Select File"}</Text>
            </TouchableOpacity>
            {videoUri && (
              <TouchableOpacity onPress={() => setVideoUri(null)} style={{ marginTop: 10 }}>
                <Text style={{ color: "#E56D61", fontWeight: "600" }}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}>
            <TouchableOpacity onPress={() => router.back()} style={{ flex: 1, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
              <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => videoUri && setStep(2)}
              disabled={!videoUri}
              style={{ flex: 1, backgroundColor: "#E7CA66", borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: videoUri ? 1 : 0.5 }}
            >
              <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {step === 2 && (
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.subtext, marginBottom: 6 }}>Title</Text>
          <TextInput
            value={title}
            onChangeText={(t) => setTitle(t.slice(0, 200))}
            placeholder=""
            placeholderTextColor={colors.placeholder}
            style={{ backgroundColor: colors.input, borderRadius: 12, padding: 12, color: colors.text, marginBottom: 4 }}
          />
          <Text style={{ color: colors.subtext, fontSize: 11, textAlign: "right", marginBottom: 16 }}>{title.length} / 200 char</Text>

          <Text style={{ color: colors.subtext, marginBottom: 6 }}>Description Title</Text>
          <TextInput
            value={description}
            onChangeText={(t) => setDescription(t.slice(0, 2000))}
            multiline
            style={{ backgroundColor: colors.input, borderRadius: 12, padding: 12, minHeight: 90, textAlignVertical: "top", color: colors.text, marginBottom: 4 }}
          />
          <Text style={{ color: colors.subtext, fontSize: 11, textAlign: "right", marginBottom: 16 }}>{description.length} / 2000 char</Text>

          <Text style={{ color: colors.subtext, marginBottom: 6 }}>Category</Text>
          <TouchableOpacity
            onPress={() => setCategoryOpen((v) => !v)}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.input, borderRadius: 12, padding: 12 }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {categoryStyle && <categoryStyle.Icon size={16} color={categoryStyle.fg} />}
              <Text style={{ color: colors.text }}>{selectedCategory?.name ?? "Pilih kategori"}</Text>
            </View>
            <ChevronDownIcon size={16} color={colors.subtext} />
          </TouchableOpacity>
          {categoryOpen && (
            <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, marginTop: 6, maxHeight: 220 }}>
              {allCategories.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => { setCategoryId(c.id); setCategoryOpen(false); }}
                  style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}
                >
                  <Text style={{ color: colors.text }}>{c.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={{ flex: 1 }} />

          <View style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}>
            <TouchableOpacity onPress={() => setStep(1)} style={{ flex: 1, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
              <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleUpload} disabled={uploading} style={{ flex: 1, backgroundColor: "#E7CA66", borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: uploading ? 0.7 : 1 }}>
              {uploading ? <ActivityIndicator color="#1C1C1C" /> : <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Upload</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </LinearGradient>
  );
}
