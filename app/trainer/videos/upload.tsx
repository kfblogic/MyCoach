// app/trainer/videos/upload.tsx
import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, ScrollView, Image, BackHandler, KeyboardAvoidingView, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import HeaderActions, { useHeaderContentTop } from "@ui/BackChatHeader";
import { C, F } from "@components/auth/AuthTokens";
import { VideoIcon as FilmIcon, UploadIcon as ArrowUpTrayIcon, ChevronDownIcon } from "@lib/icons";
import { showAppAlert } from "@components/ui/AppAlert";
import { logErrorToServer } from "@lib/errorLogger";
import { supabase } from "@lib/supabase";
import { useAuthUserId } from "@hooks/useAuthUserId";
import { useCategoriesRealtime } from "@hooks/useCategoriesRealtime";
import { getGroupStyle } from "@components/auth/categoryGroupStyle";
import { cw } from "@lib/responsive";
import { generateThumbnail, uploadTrainerVideo, MAX_VIDEO_MB, CANCELLED_MSG, type UploadHandle } from "@lib/trainer/videoActions";

const fmtDuration = (ms?: number | null) => {
  if (!ms) return "";
  const sec = Math.round(ms / 1000);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
};
const fmtSize = (b?: number | null) => (b ? `${(b / 1024 / 1024).toFixed(b > 10 * 1024 * 1024 ? 0 : 1)} MB` : "");

export default function UploadVideoScreen() {
  const headerTop = useHeaderContentTop();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { userId } = useAuthUserId();
  const { groups } = useCategoriesRealtime();
  const [ownCategoryIds, setOwnCategoryIds] = useState<string[]>([]);
  // Layanan milik trainer diurutkan paling atas dan jadi default (bukan kategori pertama sistem).
  const allCategories = groups
    .flatMap((g) => g.categories.map((c: any) => ({ ...c, groupName: g.name, own: ownCategoryIds.includes(c.id) })))
    .sort((a, b) => Number(b.own) - Number(a.own));
  const pickedByUser = useRef(false);

  const [step, setStep] = useState<1 | 2>(1);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{ mime: string | null; size: number | null; duration: number | null }>({ mime: null, size: null, duration: null });
  const [thumbUri, setThumbUri] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const uploadHandle = useRef<UploadHandle>({ current: null, cancelled: false }).current;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(allCategories[0]?.id ?? null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from("trainer_specializations")
      .select("category_id, status, is_active")
      .eq("trainer_id", userId)
      .then(({ data }) => {
        // is_active bisa belum ada di DB lama -> hanya buang yang eksplisit false.
        setOwnCategoryIds(
          (data ?? [])
            .filter((r: any) => (r.status === "approved" || r.status == null) && r.is_active !== false)
            .map((r: any) => String(r.category_id))
        );
      });
  }, [userId]);

  // Default: layanan trainer sendiri; kalau belum punya, kategori pertama. Jangan menimpa pilihan user.
  useEffect(() => {
    if (pickedByUser.current) return;
    const first = allCategories[0]?.id;
    if (first && categoryId !== first) setCategoryId(first);
  }, [allCategories.length, ownCategoryIds.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // blok tombol back Android selama upload berjalan
  useEffect(() => {
    if (!uploading) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [uploading]);

  const player = useVideoPlayer(videoUri ?? "", (p) => { p.loop = false; });

  const onAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    setPickError(null);
    if (asset.fileSize && asset.fileSize > MAX_VIDEO_MB * 1024 * 1024) {
      setPickError(`Video ${fmtSize(asset.fileSize)} melebihi batas ${MAX_VIDEO_MB} MB. Pilih video lebih pendek atau kompres dulu.`);
      return;
    }
    setVideoUri(asset.uri);
    setVideoMeta({ mime: asset.mimeType ?? null, size: asset.fileSize ?? null, duration: asset.duration ?? null });
    setThumbUri(await generateThumbnail(asset.uri));
  };

  const pickVideo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setPickError("Izinkan akses galeri di Pengaturan untuk memilih video."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      quality: 1,
      // iOS: ekspor 720p H.264 agar muat di batas ukuran server (Android mengirim file apa adanya).
      videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    await onAsset(result.assets[0]);
  };

  const recordVideo = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { setPickError("Izinkan akses kamera di Pengaturan untuk merekam video."); return; }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["videos"], videoMaxDuration: 600 });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    await onAsset(result.assets[0]);
  };

  const clearVideo = () => { setVideoUri(null); setThumbUri(null); setVideoMeta({ mime: null, size: null, duration: null }); };

  const cancelUpload = async () => {
    uploadHandle.cancelled = true;
    try { await uploadHandle.current?.cancelAsync(); } catch {}
  };

  const selectedCategory = allCategories.find((c) => c.id === categoryId);
  const categoryStyle = selectedCategory ? getGroupStyle(selectedCategory.groupName) : null;

  const handleUpload = async () => {
    if (!userId || !videoUri || uploading) return;
    // error inline (bukan showAppAlert): tidak menumpuk Modal di iOS
    if (!title.trim()) { setFormError("Judul wajib diisi."); return; }
    if (!categoryId) { setFormError("Pilih subject/kategori video."); return; }
    setFormError(null);
    setProgress(0);
    uploadHandle.cancelled = false;
    setUploading(true);
    try {
      await uploadTrainerVideo({
        trainerId: userId,
        videoUri,
        videoMime: videoMeta.mime,
        thumbnailUri: thumbUri,
        title: title.trim(),
        description: description.trim(),
        categoryId,
        onProgress: setProgress,
        handle: uploadHandle,
      });
      showAppAlert({ type: "success", title: "Video Terunggah", message: "Video kamu sudah tayang di profil coach.", actions: [{ label: "OK", onPress: () => router.back() }] });
    } catch (e: any) {
      if (e?.message === CANCELLED_MSG) { setFormError("Upload dibatalkan. Tidak ada video yang tersimpan."); }
      else {
        logErrorToServer({ error: e, tag: "UploadVideoScreen:handleUpload" });
        setFormError(e?.message ? `Gagal mengunggah: ${e.message}` : "Gagal mengunggah video. Periksa koneksi lalu coba lagi.");
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1, paddingHorizontal: 16 }}>
      <HeaderActions backTo="/trainer/videos" hideChat forceDark />
      <Text style={{ color: C.textPrimary, fontFamily: F.heading, fontSize: 22, textAlign: "center", marginTop: headerTop, marginBottom: 24 }}>
        UPLOAD VIDEO
      </Text>

      {step === 1 && (
        <View style={{ flex: 1 }}>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            {videoUri ? (
              <VideoView player={player} style={{ width: "100%", maxWidth: 560, aspectRatio: 16 / 9, borderRadius: 16 }} allowsFullscreen nativeControls />
            ) : (
              <>
                <View style={{ width: 96, height: 96, borderRadius: 20, backgroundColor: C.surface, alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                  <FilmIcon size={40} color={C.textMuted} />
                </View>
                <Text style={{ color: C.textMuted, marginBottom: 4, textAlign: "center" }}>Pilih atau rekam video untuk diunggah</Text>
                <Text style={{ color: C.textMuted, fontSize: 12, marginBottom: 16 }}>MP4/MOV, maks {MAX_VIDEO_MB} MB</Text>
              </>
            )}
            <TouchableOpacity
              onPress={pickVideo}
              style={{ flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: C.primary, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, marginTop: videoUri ? 16 : 0 }}
            >
              <ArrowUpTrayIcon size={16} color={C.primary} />
              <Text style={{ color: C.primary, fontWeight: "600" }}>{videoUri ? "Change Video" : "Select File"}</Text>
            </TouchableOpacity>
            {!videoUri && (
              <TouchableOpacity onPress={recordVideo} style={{ marginTop: 12 }}>
                <Text style={{ color: C.textSecondary, fontWeight: "600" }}>atau rekam video baru</Text>
              </TouchableOpacity>
            )}
            {videoUri && (
              <View style={{ marginTop: 10, alignItems: "center", gap: 6 }}>
                <Text style={{ color: C.textSecondary, fontSize: 12 }}>
                  {[fmtSize(videoMeta.size), fmtDuration(videoMeta.duration)].filter(Boolean).join(" · ")}
                </Text>
                <TouchableOpacity onPress={clearVideo}>
                  <Text style={{ color: C.error, fontWeight: "600" }}>Remove</Text>
                </TouchableOpacity>
              </View>
            )}
            {!!pickError && (
              <Text style={{ color: C.error, fontSize: 12, textAlign: "center", marginTop: 12, paddingHorizontal: 12 }}>{pickError}</Text>
            )}
          </View>

          <View style={{ flexDirection: "row", gap: 10, marginBottom: insets.bottom + 12 }}>
            <TouchableOpacity onPress={() => router.back()} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
              <Text style={{ color: C.primary, fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => videoUri && setStep(2)}
              disabled={!videoUri}
              style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: videoUri ? 1 : 0.5 }}
            >
              <Text style={{ color: C.bg, fontWeight: "700" }}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {step === 2 && (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 12, maxWidth: 560, width: "100%", alignSelf: "center" }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!!thumbUri && (
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 18 }}>
                <Image source={{ uri: thumbUri }} style={{ width: cw(28), aspectRatio: 16 / 9, borderRadius: 10, backgroundColor: C.surface }} />
                <Text style={{ color: C.textSecondary, fontSize: 12, flex: 1 }}>
                  {[fmtSize(videoMeta.size), fmtDuration(videoMeta.duration)].filter(Boolean).join(" · ") || "Video siap diunggah"}
                </Text>
              </View>
            )}

            <Text style={{ color: C.textSecondary, marginBottom: 6 }}>Subject / Kategori</Text>
            <TouchableOpacity
              onPress={() => !uploading && setCategoryOpen((v) => !v)}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 12, marginBottom: 6 }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {categoryStyle && <categoryStyle.Icon size={16} color={categoryStyle.fg} />}
                <Text style={{ color: C.textPrimary }}>{selectedCategory?.name ?? "Pilih kategori"}</Text>
              </View>
              <ChevronDownIcon size={16} color={C.textSecondary} />
            </TouchableOpacity>
            {categoryOpen && (
              <View style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, marginBottom: 10, maxHeight: 220 }}>
                <ScrollView nestedScrollEnabled>
                  {allCategories.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => { pickedByUser.current = true; setCategoryId(c.id); setCategoryOpen(false); }}
                      style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: C.border }}
                    >
                      <Text style={{ color: c.id === categoryId ? C.primary : C.textPrimary }}>{c.name}{c.own ? "  ·  layananmu" : ""}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <Text style={{ color: C.textSecondary, marginBottom: 6, marginTop: 10 }}>Judul</Text>
            <TextInput
              value={title}
              editable={!uploading}
              onChangeText={(t) => { setTitle(t.slice(0, 100)); setFormError(null); }}
              placeholder="Mis. 5 gerakan core untuk pemula"
              placeholderTextColor={C.placeholder}
              style={{ backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 12, color: C.textPrimary, marginBottom: 4 }}
            />
            <Text style={{ color: C.textMuted, fontSize: 11, textAlign: "right", marginBottom: 16 }}>{title.length} / 100</Text>

            <Text style={{ color: C.textSecondary, marginBottom: 6 }}>Cerita / Deskripsi</Text>
            <TextInput
              value={description}
              editable={!uploading}
              onChangeText={(t) => setDescription(t.slice(0, 2000))}
              multiline
              placeholder="Ceritakan isi video, manfaat, dan tips untuk penonton"
              placeholderTextColor={C.placeholder}
              style={{ backgroundColor: C.surfaceAlt, borderRadius: 12, padding: 12, minHeight: 110, textAlignVertical: "top", color: C.textPrimary, marginBottom: 4 }}
            />
            <Text style={{ color: C.textMuted, fontSize: 11, textAlign: "right", marginBottom: 8 }}>{description.length} / 2000</Text>

            {uploading && (
              <View style={{ marginTop: 6, marginBottom: 6 }}>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: C.border, overflow: "hidden" }}>
                  <View style={{ width: `${Math.round(progress * 100)}%`, height: 8, backgroundColor: C.primary }} />
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
                  <Text style={{ color: C.textSecondary, fontSize: 12 }}>Mengunggah… {Math.round(progress * 100)}%</Text>
                  <TouchableOpacity onPress={cancelUpload}><Text style={{ color: C.error, fontSize: 12, fontWeight: "600" }}>Batalkan</Text></TouchableOpacity>
                </View>
                <Text style={{ color: C.textMuted, fontSize: 11, marginTop: 4 }}>Jangan tutup aplikasi sampai selesai.</Text>
              </View>
            )}
            {!!formError && <Text style={{ color: C.error, fontSize: 12, marginTop: 6 }}>{formError}</Text>}
          </ScrollView>

          <View style={{ flexDirection: "row", gap: 10, marginBottom: insets.bottom + 12, marginTop: 8 }}>
            <TouchableOpacity disabled={uploading} onPress={() => setStep(1)} style={{ flex: 1, borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: uploading ? 0.4 : 1 }}>
              <Text style={{ color: C.primary, fontWeight: "700" }}>Previous</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleUpload} disabled={uploading} style={{ flex: 1, backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center", opacity: uploading ? 0.7 : 1 }}>
              {uploading ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontWeight: "700" }}>Upload</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </LinearGradient>
  );
}
