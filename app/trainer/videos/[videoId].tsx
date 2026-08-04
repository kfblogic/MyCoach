// app/trainer/videos/[videoId].tsx
import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { ChevronDownIcon } from "@lib/icons";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { loadTrainerVideos, updateTrainerVideo, type TrainerVideo } from "@lib/trainer/videoActions";

export default function EditVideoScreen() {
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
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
      <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={C.primary} />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer/videos" hideChat forceDark />
      <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: 22, textAlign: "center", marginTop: headerTop, marginBottom: 24 }}>
        EDIT VIDEO
      </Text>

      <Text style={{ color: C.textSecondary, marginBottom: 6 }}>Title</Text>
      <TextInput
        value={title}
        onChangeText={(t) => setTitle(t.slice(0, 200))}
        placeholderTextColor={C.placeholder}
        style={{ backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 12, color: C.textPrimary, marginBottom: 4 }}
      />
      <Text style={{ color: C.textMuted, fontSize: 11, textAlign: "right", marginBottom: 16 }}>{title.length} / 200 char</Text>

      <Text style={{ color: C.textSecondary, marginBottom: 6 }}>Description</Text>
      <TextInput
        value={description}
        onChangeText={(t) => setDescription(t.slice(0, 2000))}
        multiline
        placeholderTextColor={C.placeholder}
        style={{ backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 12, minHeight: 90, textAlignVertical: "top", color: C.textPrimary, marginBottom: 4 }}
      />
      <Text style={{ color: C.textMuted, fontSize: 11, textAlign: "right", marginBottom: 16 }}>{description.length} / 2000 char</Text>

      <Text style={{ color: C.textSecondary, marginBottom: 6 }}>Category</Text>
      <TouchableOpacity
        onPress={() => setCategoryOpen((v) => !v)}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 12 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {categoryStyle && <categoryStyle.Icon size={16} color={categoryStyle.fg} />}
          <Text style={{ color: C.textPrimary }}>{selectedCategory?.name ?? "Pilih kategori"}</Text>
        </View>
        <ChevronDownIcon size={16} color={C.textSecondary} />
      </TouchableOpacity>
      {categoryOpen && (
        <View style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, marginTop: 6, maxHeight: 220 }}>
          <ScrollView>
            {allCategories.map((c) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => { setCategoryId(c.id); setCategoryOpen(false); }}
                style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: C.border }}
              >
                <Text style={{ color: C.textPrimary }}>{c.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={{ flex: 1 }} />

      <View style={{ flexDirection: "row", gap: 10, marginBottom: insets.bottom + 12 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
          <Text style={{ color: C.primary, fontWeight: "700" }}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleSave} disabled={saving} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: saving ? 0.7 : 1 }}>
          {saving ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontWeight: "700" }}>Save</Text>}
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}
