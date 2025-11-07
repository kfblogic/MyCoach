// trainer/verifyData/certificate.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Modal,
  Image,
  Alert,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeIn, FadeOut } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { ArrowLeftIcon } from "react-native-heroicons/solid";
import { supabase } from "@lib/supabase";

const { width } = Dimensions.get("window");
const isTablet = width >= 768;
const isLarge = width >= 1024;

/* =========================
   Types
========================= */
type SavedCert = {
  path: string;
  name: string;
  mime: string;
  size: number;
};

type DraftCert =
  | { kind: "local"; uri: string; name: string; mime: string; size?: number }
  | { kind: "url"; url: string; name: string; mime: string; size?: number };

/* =========================
   Small helpers
========================= */
async function getUserId() {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

function guessMime(name: string, fallback = "application/octet-stream") {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["jpg", "jpeg"].includes(ext)) return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "pdf") return "application/pdf";
  if (ext === "mp4") return "video/mp4";
  return fallback;
}

/* =========================
   DB helpers (trainer row)
========================= */
async function loadTrainerRow(uid: string) {
  const { data, error } = await supabase
    .from("trainer")
    .select("certificate, certificate_draft")
    .eq("id", uid)
    .maybeSingle();
  if (error) throw error;
  return {
    saved: (data?.certificate ?? []) as SavedCert[],
    draft: (data?.certificate_draft ?? []) as DraftCert[],
  };
}

async function saveDraft(uid: string, draft: DraftCert[]) {
  const { error } = await supabase
    .from("trainer")
    .upsert({ id: uid, certificate_draft: draft }, { onConflict: "id" });
  if (error) throw error;
}

async function clearDraft(uid: string) {
  const { error } = await supabase
    .from("trainer")
    .upsert({ id: uid, certificate_draft: [] }, { onConflict: "id" });
  if (error) throw error;
}

async function saveCertificates(uid: string, items: SavedCert[]) {
  const { error } = await supabase
    .from("trainer")
    .upsert({ id: uid, certificate: items }, { onConflict: "id" });
  if (error) throw error;
}

/* =========================
   Storage helpers
========================= */
async function uploadToCertificateBucket(
  uid: string,
  fileUri: string,
  filename: string,
  mime: string
): Promise<SavedCert> {
  // React Native fetch -> ArrayBuffer
  const resp = await fetch(fileUri);
  const buf = await resp.arrayBuffer();

  const safeName = filename.replace(/[^\w.\-]+/g, "_");
  const objectPath = `trainer/${uid}/${Date.now()}_${safeName}`;

  const { error } = await supabase
    .storage
    .from("certificate")
    .upload(objectPath, buf, {
      upsert: false,
      contentType: mime,
      cacheControl: "3600",
    });

  if (error) throw error;

  return {
    path: objectPath,
    name: filename,
    mime,
    size: (buf as any).byteLength ?? 0,
  };
}

async function getSignedUrl(path: string, expiresIn = 60 * 15): Promise<string> {
  const { data, error } = await supabase
    .storage
    .from("certificate")
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}

/* =========================
   Component
========================= */
export default function CertificationScreen() {
  const router = useRouter();

  const [uploading, setUploading] = useState(false);

  // persisted on DB (uploaded)
  const [saved, setSaved] = useState<SavedCert[]>([]);
  // per-account draft on DB (not uploaded yet)
  const [draft, setDraft] = useState<DraftCert[]>([]);

  const [url, setUrl] = useState("");

  // preview modal (image only)
  const [preview, setPreview] = useState<{
    visible: boolean;
    signedUrl?: string;
    mime?: string;
  }>({ visible: false });

  /* Initial load (saved + draft) */
  useEffect(() => {
    (async () => {
      const uid = await getUserId();
      if (!uid) return;
      const { saved: s, draft: d } = await loadTrainerRow(uid);
      setSaved(s);
      setDraft(d);
    })();
  }, []);

  /* Add documents -> DRAFT only (no upload yet) */
  const handleFileUpload = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        multiple: true,
        type: ["application/pdf", "image/*", "video/mp4"],
      });
      if (!pick.assets || pick.assets.length === 0) return;

      const uid = await getUserId();
      if (!uid) throw new Error("Tidak menemukan user.");

      const toAppend: DraftCert[] = pick.assets.map((a) => ({
        kind: "local",
        uri: a.uri!,
        name: a.name ?? a.uri.split("/").pop() ?? "file",
        mime: a.mimeType ?? guessMime(a.name ?? "file"),
        size: a.size,
      }));

      const next = [...draft, ...toAppend];
      setDraft(next);
      await saveDraft(uid, next);
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Tidak bisa menambahkan file.");
    }
  };

  /* Add URL -> DRAFT */
  const handleAddUrl = async () => {
    if (!url.trim()) return;
    try {
      const uid = await getUserId();
      if (!uid) throw new Error("Tidak menemukan user.");

      const nameGuess = url.split("?")[0].split("/").pop() || "url-file";
      const item: DraftCert = {
        kind: "url",
        url: url.trim(),
        name: nameGuess,
        mime: guessMime(nameGuess),
      };

      const next = [...draft, item];
      setDraft(next);
      await saveDraft(uid, next);
      setUrl("");
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Tidak bisa menambahkan URL.");
    }
  };

  /* Delete from SAVED (remove storage + db) */
  const deleteSaved = async (path: string) => {
    try {
      setUploading(true);
      const { error } = await supabase.storage.from("certificate").remove([path]);
      if (error) throw error;

      const next = saved.filter((s) => s.path !== path);
      setSaved(next);

      const uid = await getUserId();
      if (uid) await saveCertificates(uid, next);
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Hapus file gagal.");
    } finally {
      setUploading(false);
    }
  };

  /* Delete from DRAFT */
  const deleteDraft = async (idx: number) => {
    try {
      const next = draft.filter((_, i) => i !== idx);
      setDraft(next);

      const uid = await getUserId();
      if (uid) await saveDraft(uid, next);
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Hapus draft gagal.");
    }
  };

  /* Preview for image / pdf / mp4 */
  const openPreview = async (item: SavedCert | DraftCert) => {
    try {
      if ("path" in item) {
        // saved
        const signed = await getSignedUrl(item.path);
        if (item.mime.startsWith("image/")) {
          setPreview({ visible: true, signedUrl: signed, mime: item.mime });
        } else {
          await WebBrowser.openBrowserAsync(signed);
        }
      } else {
        // draft
        if (item.kind === "local") {
          if (item.mime.startsWith("image/")) {
            setPreview({ visible: true, signedUrl: item.uri, mime: item.mime });
          } else {
            await WebBrowser.openBrowserAsync(item.uri);
          }
        } else {
          await WebBrowser.openBrowserAsync(item.url);
        }
      }
    } catch (e: any) {
      Alert.alert("Preview gagal", e?.message ?? "Tidak bisa membuka file.");
    }
  };

  /* Confirm -> upload all drafts, merge to saved, clear draft */
  const handleConfirm = async () => {
    if (draft.length === 0) return;
    setUploading(true);
    try {
      const uid = await getUserId();
      if (!uid) throw new Error("Tidak menemukan user.");

      const newlySaved: SavedCert[] = [];
      for (const it of draft) {
        if (it.kind === "local") {
          const meta = await uploadToCertificateBucket(uid, it.uri, it.name, it.mime);
          newlySaved.push(meta);
        } else {
          // download via URL then upload
          const resp = await fetch(it.url);
          const buf = await resp.arrayBuffer();
          const safeName = it.name.replace(/[^\w.\-]+/g, "_");
          const objectPath = `trainer/${uid}/${Date.now()}_${safeName}`;
          const { error } = await supabase.storage
            .from("certificate")
            .upload(objectPath, buf, {
              upsert: false,
              contentType: it.mime,
              cacheControl: "3600",
            });
          if (error) throw error;

          newlySaved.push({
            path: objectPath,
            name: it.name,
            mime: it.mime,
            size: (buf as any).byteLength ?? 0,
          });
        }
      }

      const merged = [...saved, ...newlySaved];
      setSaved(merged);

      await saveCertificates(uid, merged);
      await clearDraft(uid);
      setDraft([]);

      Alert.alert("Sukses", "Certificate berhasil diupload.");
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Upload gagal.");
    } finally {
      setUploading(false);
    }
  };

  /* Back -> persist draft then go back */
  const handleBack = async () => {
    const uid = await getUserId();
    if (uid) await saveDraft(uid, draft);
    router.push("/trainer/profile/verifyData");
  };

  /* Cancel -> clear draft (only), keep saved */
  const handleCancel = async () => {
    const uid = await getUserId();
    if (uid) await clearDraft(uid);
    setDraft([]);
    Alert.alert("Bersih", "Draft dihapus.");
  };

  return (
    <LinearGradient
      colors={["#000000", "#141414", "#1A1A1A"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      {/* Header */}
      <View
        className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
        style={{ paddingHorizontal: wp(6), paddingTop: hp(5), zIndex: 10 }}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30"
          style={{ padding: wp(2.5) }}
          onPress={handleBack}
        >
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp(6),
          paddingTop: hp(14),
          paddingBottom: hp(8),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* TITLE */}
        <Animated.View entering={FadeInDown.delay(100).springify()} className="mb-8">
          <Text
            className="text-[#d6b25e] font-bold mb-2"
            style={{ fontSize: isLarge ? 36 : isTablet ? 28 : wp(6), textAlign: "center" }}
          >
            Upload Your Certification
          </Text>
          <Text
            className="text-gray-400 leading-6 text-center"
            style={{ fontSize: isTablet ? 15 : wp(3.5), marginHorizontal: wp(4) }}
          >
            Showcase your expertise by adding certificates or training documents securely.
          </Text>
        </Animated.View>

        {/* UPLOAD AREA (add to DRAFT) */}
        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          className="border-2 border-dashed border-[#a07c2d]/70 bg-[#131313] rounded-3xl mb-8"
          style={{ padding: isLarge ? 40 : isTablet ? 30 : wp(6), alignItems: "center" }}
        >
          <Ionicons
            name="cloud-upload-outline"
            size={isLarge ? 90 : isTablet ? 70 : wp(18)}
            color="#d6b25e"
          />
          <Text className="text-gray-200 font-medium mt-3 text-center" style={{ fontSize: isTablet ? 18 : wp(4.5) }}>
            Tap to browse files or paste URL below
          </Text>
          <Text className="text-gray-500 text-xs mt-1 text-center">
            JPG, PNG, PDF, or MP4 — max 50MB
          </Text>

          <TouchableOpacity
            onPress={handleFileUpload}
            disabled={uploading}
            className={`rounded-2xl py-3 px-8 mt-4 border border-[#d6b25e]/50 ${
              uploading ? "bg-[#d6b25e]/20" : "bg-[#d6b25e]/10"
            }`}
          >
            <Text className="text-[#d6b25e] text-center font-semibold text-base">
              {uploading ? "Uploading..." : "Select File"}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* URL to DRAFT */}
        <Animated.View entering={FadeInDown.delay(300).springify()} className="mb-8">
          <Text className="text-gray-400 text-sm mb-2">or upload from URL</Text>
          <View className="flex-row items-center bg-[#131313] border border-[#a07c2d]/50 rounded-2xl px-3 py-2">
            <TextInput
              placeholder="Paste file link here"
              placeholderTextColor="#666"
              className="flex-1 text-white"
              style={{ fontSize: isTablet ? 16 : wp(3.5) }}
              value={url}
              onChangeText={setUrl}
            />
            <TouchableOpacity
              onPress={handleAddUrl}
              disabled={uploading}
              className="px-4 py-2 rounded-xl bg-[#d6b25e]/20 border border-[#d6b25e]/40"
            >
              <Text className="text-[#d6b25e] font-medium text-sm">Upload</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* SAVED FILES */}
        <Animated.View entering={FadeInDown.delay(380).springify()} className="mb-6">
          <Text className="text-gray-400 text-sm mb-2">Saved</Text>
          {saved.length === 0 ? (
            <Text className="text-gray-500 text-xs">Belum ada file tersimpan.</Text>
          ) : (
            <ScrollView className="space-y-3 rounded-2xl" style={{ maxHeight: isTablet ? hp(22) : hp(20) }}>
              {saved.map((file) => (
                <Animated.View
                  key={file.path}
                  entering={FadeIn}
                  exiting={FadeOut}
                  className="flex-row justify-between items-center bg-[#1b1b1b] border border-[#a07c2d]/40 rounded-2xl px-4 py-3"
                >
                  <TouchableOpacity
                    onPress={() => openPreview(file)}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                  >
                    <Ionicons
                      name={
                        file.mime.startsWith("image/")
                          ? "image-outline"
                          : file.mime === "application/pdf"
                          ? "document-text-outline"
                          : "videocam-outline"
                      }
                      size={isTablet ? 28 : wp(5.5)}
                      color="#d6b25e"
                    />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                      <Text className="text-white font-medium text-sm" numberOfLines={1}>
                        {file.name}
                      </Text>
                      <Text className="text-gray-500 text-xs">{file.mime}</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={() => deleteSaved(file.path)}>
                    <Ionicons name="trash-outline" size={wp(5)} color="#d6b25e" />
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </ScrollView>
          )}
        </Animated.View>

        {/* DRAFT FILES */}
        <Animated.View entering={FadeInDown.delay(420).springify()} className="mb-10">
          <Text className="text-gray-400 text-sm mb-2">Draft (belum diupload)</Text>
          {draft.length === 0 ? (
            <Text className="text-gray-500 text-xs">Belum ada draft.</Text>
          ) : (
            <ScrollView className="space-y-3 rounded-2xl" style={{ maxHeight: isTablet ? hp(22) : hp(20) }}>
              {draft.map((file, i) => (
                <Animated.View
                  key={`${file.kind}-${i}-${"url" in file ? file.url : file.uri}`}
                  entering={FadeIn}
                  exiting={FadeOut}
                  className="flex-row justify-between items-center bg-[#1b1b1b] border border-[#a07c2d]/40 rounded-2xl px-4 py-3"
                >
                  <TouchableOpacity
                    onPress={() => openPreview(file)}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                  >
                    <Ionicons
                      name={
                        file.mime?.startsWith?.("image/")
                          ? "image-outline"
                          : file.mime === "application/pdf"
                          ? "document-text-outline"
                          : "videocam-outline"
                      }
                      size={isTablet ? 28 : wp(5.5)}
                      color="#d6b25e"
                    />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                      <Text className="text-white font-medium text-sm" numberOfLines={1}>
                        {file.name} <Text className="text-[#d6b25e]">• Draft</Text>
                      </Text>
                      <Text className="text-gray-500 text-xs">
                        {file.kind === "url" ? "URL" : "Local"} · {file.mime}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={() => deleteDraft(i)}>
                    <Ionicons name="trash-outline" size={wp(5)} color="#d6b25e" />
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </ScrollView>
          )}
        </Animated.View>

        {/* Actions */}
        <Animated.View entering={FadeInDown.delay(500).springify()} className="flex-row justify-between">
          <TouchableOpacity onPress={handleCancel} className="flex-1 border border-gray-700 rounded-2xl py-3 mr-3">
            <Text className="text-white text-center font-semibold" style={{ fontSize: wp(4) }}>
              Cancel
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleConfirm}
            disabled={uploading}
            className={`flex-1 rounded-2xl py-3 ${uploading ? "bg-[#d6b25e]/40" : "bg-[#d6b25e]"}`}
          >
            <Text className="text-black text-center font-semibold" style={{ fontSize: wp(4) }}>
              {uploading ? "Uploading..." : "Confirm"}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>

      {/* Image Preview Modal */}
      <Modal
        visible={preview.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setPreview({ visible: false })}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.8)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {preview.signedUrl ? (
            <Image source={{ uri: preview.signedUrl }} resizeMode="contain" style={{ width: "92%", height: "80%" }} />
          ) : null}
          <TouchableOpacity
            onPress={() => setPreview({ visible: false })}
            style={{
              marginTop: 16,
              paddingHorizontal: 16,
              paddingVertical: 10,
              backgroundColor: "#111",
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#444",
            }}
          >
            <Text style={{ color: "#fff" }}>Close</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </LinearGradient>
  );
}
