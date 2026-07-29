// app/trainer/videos/[videoId].tsx
import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ChevronDownIcon } from "react-native-heroicons/outline";
import HeaderActions from "@ui/BackChatHeader";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTheme } from "@hooks/useTheme";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { loadTrainerVideos, updateTrainerVideo, type TrainerVideo } from "@lib/trainer/videoActions";

export default function EditVideoScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const { userId } = useAuthUserId();
  const { groups } = useCategoriesRealtime();
  const allCategories = groups.flatMap((g) => g.categories.map((c: any) => ({ ...c, groupName: g.name })));

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);

  useEffect(() => {
    (async () => {
      if (!userId) return;
      try {
        const videos = await loadTrainerVideos(userId);
        const found = videos.find((v) => v.id === videoId);
        if (found) {
          setTitle(found.title);
          setDescription((found as any).description ?? "");
          setCategoryId(found.category_id);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [userId, videoId]);

  const selectedCategory = allCategories.find((c) => c.id === categoryId);
  const categoryStyle = selectedCategory ? getGroupStyle(selectedCategory.groupName) : null;

  const handleSave = async () => {
    if (!title.trim()) { showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Title wajib diisi." }); return; }
    setSaving(true);
    try {
      await updateTrainerVideo(videoId, { title: title.trim(), description: description.trim(), categoryId });
      router.back();
    } catch (e: any) {
      logErrorToServer({ error: e, tag: "EditVideoScreen:handleSave" });
      showAppAlert({ type: "error", title: "Error", message: "Gagal menyimpan perubahan." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <LinearGradient colors={colors.gradient} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#E7CA66" />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={colors.gradient} style={{ flex: 1, paddingTop: 50, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer/videos" />
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 40, marginBottom: 24 }}>
        Edit Video
      </Text>

      <Text style={{ color: colors.subtext, marginBottom: 6 }}>Title</Text>
      <TextInput
        value={title}
        onChangeText={(t) => setTitle(t.slice(0, 200))}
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
        <TouchableOpacity onPress={() => router.back()} style={{ flex: 1, borderWidth: 1, borderColor: "#E7CA66", borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
          <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleSave} disabled={saving} style={{ flex: 1, backgroundColor: "#E7CA66", borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: saving ? 0.7 : 1 }}>
          {saving ? <ActivityIndicator color="#1C1C1C" /> : <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Save</Text>}
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}
