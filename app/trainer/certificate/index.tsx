import React, { useCallback, useEffect, useRef, useState } from "react";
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
  findNodeHandle,
  KeyboardAvoidingView,
  Platform,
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
import { getSignedUrl } from "@lib/getBucketUrl";
import { useTheme } from "@hooks/useTheme";

const { width } = Dimensions.get("window");
const isTablet = width >= 768;
const isLarge = width >= 1024;

/* =========================
   FINAL FORMAT DI DB
   certificates: [
     { title: string, url: string, type: "pdf" | "image" }
   ]
========================= */
export type CertItem = {
  title: string;
  url: string;            // storage path: trainer/<uid>/...
  type: "pdf" | "image";  // hanya 2 jenis sesuai requirement
};

/* Draft disimpan di kolom certificates_draft (jsonb juga) */
type DraftCert =
  | {
    kind: "local";
    uri: string;
    name: string;
    mime: string;
    title: string;
  }
  | {
    kind: "url";
    url: string;
    name: string;
    mime: string;
    title: string;
  };

/* =========================
   Helpers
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
  return fallback;
}

function mimeToType(mime: string): "pdf" | "image" {
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  // fallback: anggap image biar nggak kosong, tapi idealnya filter di depan
  return "image";
}

function fallbackTitle(name: string, provided?: string) {
  if (provided && provided.trim()) return provided.trim();
  const base = name.replace(/\.[^.]+$/, "");
  return base.replace(/[_\-]+/g, " ").trim() || "Certificate";
}

/* =========================
   DB helpers
========================= */
async function loadTrainerRow(uid: string) {
  const { data, error } = await supabase
    .from("trainer")
    .select("certificates, certificates_draft")
    .eq("id", uid)
    .maybeSingle();

  if (error) throw error;

  return {
    saved: (data?.certificates ?? []) as CertItem[],
    draft: (data?.certificates_draft ?? []) as DraftCert[],
  };
}

async function saveDraft(uid: string, draft: DraftCert[]) {
  const { error } = await supabase
    .from("trainer")
    .upsert(
      { id: uid, certificates_draft: draft },
      { onConflict: "id" }
    );
  if (error) throw error;
}

async function clearDraft(uid: string) {
  const { error } = await supabase
    .from("trainer")
    .upsert(
      { id: uid, certificates_draft: [] },
      { onConflict: "id" }
    );
  if (error) throw error;
}

async function saveCertificates(uid: string, items: CertItem[]) {
  const { error } = await supabase
    .from("trainer")
    .upsert(
      { id: uid, certificates: items },
      { onConflict: "id" }
    );
  if (error) throw error;
}

/* =========================
   Storage helpers
========================= */
const CERT_BUCKET = "certificate";

/**
 * Upload file lokal ke bucket dan kembalikan CertItem
 */
async function uploadLocalToBucket(
  uid: string,
  fileUri: string,
  filename: string,
  mime: string,
  title?: string
): Promise<CertItem> {
  const resp = await fetch(fileUri);
  const buf = await resp.arrayBuffer();

  const safeName = filename.replace(/[^\w.\-]+/g, "_");
  const objectPath = `trainer/${uid}/${Date.now()}_${safeName}`;

  const { error } = await supabase.storage
    .from(CERT_BUCKET)
    .upload(objectPath, buf, {
      upsert: false,
      contentType: mime
    });

  if (error) throw error;

  return {
    title: fallbackTitle(filename, title),
    url: objectPath,
    type: mimeToType(mime),
  };
}

/**
 * Upload dari URL (remote) ke bucket → jadi CertItem
 */
async function uploadRemoteUrlToBucket(
  uid: string,
  fileUrl: string,
  filename: string,
  mime: string,
  title?: string
): Promise<CertItem> {
  const resp = await fetch(fileUrl);
  if (!resp.ok) {
    throw new Error("Gagal mengunduh file dari URL.");
  }
  const buf = await resp.arrayBuffer();

  const safeName = filename.replace(/[^\w.\-]+/g, "_");
  const objectPath = `trainer/${uid}/${Date.now()}_${safeName}`;

  const { error } = await supabase.storage
    .from(CERT_BUCKET)
    .upload(objectPath, buf, {
      upsert: false,
      contentType: mime,
    });

  if (error) throw error;

  return {
    title: fallbackTitle(filename, title),
    url: objectPath,
    type: mimeToType(mime),
  };
}
/* =========================
   Component
========================= */
export default function CertificationScreen() {
  const { theme, colors } = useTheme();
  const isLight = theme === "light";
  const textClass = isLight ? "text-[#0a0a0a]" : "text-white";
  const bodyClass = isLight ? "text-gray-700" : "text-gray-200";
  const subtextClass = isLight ? "text-gray-600" : "text-gray-400";
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);

  const scrollToFocusedInput = useCallback((e: any) => {
    const target = e?.nativeEvent?.target;
    const node = target ? findNodeHandle(target) : null;
    if (!node) return;

    // offset = jarak ekstra di atas keyboard (sesuaikan)
    scrollRef.current
      ?.getScrollResponder?.()
      ?.scrollResponderScrollNativeHandleToKeyboard(node, 90, true);
  }, []);


  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState<CertItem[]>([]);
  const [draft, setDraft] = useState<DraftCert[]>([]);
  const [url, setUrl] = useState("");

  const [preview, setPreview] = useState<{
    visible: boolean;
    signedUrl?: string;
    mime?: string;
  }>({ visible: false });

  /* Initial load */
  useEffect(() => {
    (async () => {
      const uid = await getUserId();
      if (!uid) return;
      try {
        const { saved: s, draft: d } = await loadTrainerRow(uid);
        setSaved(s || []);
        setDraft(d || []);
      } catch (e: any) {
        console.warn("loadTrainerRow error:", e?.message || e);
      }
    })();
  }, []);

  /* Helper: update title draft */
  const updateDraftTitle = async (index: number, title: string) => {
    const next = draft.map((item, i) =>
      i === index ? { ...item, title } : item
    );
    setDraft(next);
    const uid = await getUserId();
    if (uid) await saveDraft(uid, next);
  };

  /* Add documents -> DRAFT */
  const handleFileUpload = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        multiple: true,
        type: ["application/pdf", "image/*"], // hanya pdf & image sesuai requirement
      });
      if (!pick.assets || pick.assets.length === 0) return;

      const uid = await getUserId();
      if (!uid) throw new Error("Tidak menemukan user.");

      const toAppend: DraftCert[] = pick.assets.map((a) => {
        const name = a.name ?? a.uri.split("/").pop() ?? "file";
        const mime = a.mimeType ?? guessMime(name);
        return {
          kind: "local",
          uri: a.uri!,
          name,
          mime,
          title: "",
        };
      });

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

      const cleanUrl = url.trim();
      const nameGuess =
        cleanUrl.split("?")[0].split("/").pop() || "url-file";
      const mime = guessMime(nameGuess, "application/pdf");

      const item: DraftCert = {
        kind: "url",
        url: cleanUrl,
        name: nameGuess,
        mime,
        title: "",
      };

      const next = [...draft, item];
      setDraft(next);
      await saveDraft(uid, next);
      setUrl("");
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Tidak bisa menambahkan URL.");
    }
  };


  /* Delete SAVED: hapus dari bucket + DB */
  const deleteSaved = async (item: CertItem) => {
    try {
      setUploading(true);

      // path = item.url (kita simpan path, bukan signed)
      const { error } = await supabase.storage
        .from(CERT_BUCKET)
        .remove([item.url]);
      if (error) throw error;

      const next = saved.filter((s) => !(s.url === item.url && s.title === item.title));
      setSaved(next);

      const uid = await getUserId();
      if (uid) await saveCertificates(uid, next);
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Hapus file gagal.");
    } finally {
      setUploading(false);
    }
  };

  /* Delete DRAFT */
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

  /* Preview */
  const openPreview = async (item: CertItem | DraftCert) => {
    try {
      // Saved (CertItem)
      if ("type" in item && "url" in item && !("kind" in item)) {
        const signed = await getSignedUrl(item.url, CERT_BUCKET);
        if (item.type === "image") {
          setPreview({ visible: true, signedUrl: signed, mime: "image/*" });
        } else {
          await WebBrowser.openBrowserAsync(signed);
        }
        return;
      }

      // Draft
      const d = item as DraftCert;
      if (d.kind === "local") {
        if (d.mime.startsWith("image/")) {
          setPreview({ visible: true, signedUrl: d.uri, mime: d.mime });
        } else {
          await WebBrowser.openBrowserAsync(d.uri);
        }
      } else {
        await WebBrowser.openBrowserAsync(d.url);
      }
    } catch (e: any) {
      Alert.alert("Preview gagal", e?.message ?? "Tidak bisa membuka file.");
    }
  };

  /* Confirm -> upload semua draft -> simpan ke certificates */
  const handleConfirm = async () => {
    if (draft.length === 0) {
      Alert.alert("Tidak ada perubahan", "Belum ada draft certificate.");
      return;
    }

    setUploading(true);
    try {
      const uid = await getUserId();
      if (!uid) throw new Error("Tidak menemukan user.");

      const newlySaved: CertItem[] = [];

      for (const it of draft) {
        if (it.kind === "local") {
          const meta = await uploadLocalToBucket(
            uid,
            it.uri,
            it.name,
            it.mime,
            it.title || undefined
          );
          newlySaved.push(meta);
        } else {
          const meta = await uploadRemoteUrlToBucket(
            uid,
            it.url,
            it.name,
            it.mime,
            it.title || undefined
          );
          newlySaved.push(meta);
        }
      }

      const merged = [...saved, ...newlySaved];
      setSaved(merged);

      await saveCertificates(uid, merged);
      await clearDraft(uid);
      setDraft([]);

      Alert.alert("Sukses", "Certificate berhasil disimpan.");
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Upload gagal.");
    } finally {
      setUploading(false);
    }
  };

  /* Back: simpan draft lalu balik */
  const handleBack = async () => {
    const uid = await getUserId();
    if (uid) await saveDraft(uid, draft);
    router.back();
  };

  /* Cancel draft saja */
  const handleCancel = async () => {
    const uid = await getUserId();
    if (uid) await clearDraft(uid);
    setDraft([]);
    Alert.alert("Bersih", "Draft dihapus (file tersimpan tidak dihapus).");
  };

  /* =========================
     RENDER
  ========================= */
  return (
    <LinearGradient
      colors={colors.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        // sesuaikan offset kalau kamu punya header absolute
      >
        {/* Header */}
        <View
          className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
          style={{ paddingHorizontal: wp(6), paddingTop: hp(5), zIndex: 10 }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            className="rounded-full border"
            style={{ padding: wp(2.5), backgroundColor: colors.iconSurface, borderColor: colors.border }}
            onPress={handleBack}
          >
            <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: wp(6),
            paddingTop: hp(14),
            paddingBottom: hp(8),
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* TITLE */}
          <Animated.View
            entering={FadeInDown.delay(100).springify()}
            className="mb-8"
          >
            <Text
              className="text-[#d6b25e] font-bold mb-2"
              style={{
                fontSize: isLarge ? 36 : isTablet ? 28 : wp(6),
                textAlign: "center",
              }}
            >
              Upload Your Certification
            </Text>
            <Text
              className={`${subtextClass} leading-6 text-center`}
              style={{
                fontSize: isTablet ? 15 : wp(3.5),
                marginHorizontal: wp(4),
              }}
            >
              Showcase your expertise by adding certificates or training
              documents securely.
            </Text>
          </Animated.View>

          {/* UPLOAD AREA */}
          <Animated.View
            entering={FadeInDown.delay(200).springify()}
            className="border-2 border-dashed rounded-3xl mb-8"
            style={{
              padding: isLarge ? 40 : isTablet ? 30 : wp(6),
              alignItems: "center",
              backgroundColor: colors.surface,
              borderColor: "#a07c2db3",
            }}
          >
            <Ionicons
              name="cloud-upload-outline"
              size={isLarge ? 90 : isTablet ? 70 : wp(18)}
              color="#d6b25e"
            />
            <Text
              className={`${bodyClass} font-medium mt-3 text-center`}
              style={{ fontSize: isTablet ? 18 : wp(4.5) }}
            >
              Tap to browse files or paste URL below
            </Text>
            <Text className={`${subtextClass} text-xs mt-1 text-center`}>
              JPG, PNG, PDF — max 50MB
            </Text>

            <TouchableOpacity
              onPress={handleFileUpload}
              disabled={uploading}
              className={`rounded-2xl py-3 px-8 mt-4 border border-[#d6b25e]/50 ${uploading ? "bg-[#d6b25e]/20" : "bg-[#d6b25e]/10"
                }`}
            >
              <Text className="text-[#d6b25e] text-center font-semibold text-base">
                {uploading ? "Uploading..." : "Select File"}
              </Text>
            </TouchableOpacity>
          </Animated.View>

          {/* URL INPUT */}
          <Animated.View
            entering={FadeInDown.delay(300).springify()}
            className="mb-8"
          >
            <Text className={`${subtextClass} text-sm mb-2`}>
              or upload from URL
            </Text>
            <View
              className="flex-row items-center border rounded-2xl px-3 py-2"
              style={{ backgroundColor: colors.input, borderColor: colors.border }}
            >
              <TextInput
                placeholder="Paste file link here"
                placeholderTextColor={colors.placeholder}
                className="flex-1"
                style={{ fontSize: isTablet ? 16 : wp(3.5), color: colors.text }}
                value={url}
                onChangeText={setUrl}
              />
              <TouchableOpacity
                onPress={handleAddUrl}
                disabled={uploading}
                className="px-4 py-2 rounded-xl bg-[#d6b25e]/20 border border-[#d6b25e]/40"
              >
                <Text className="text-[#d6b25e] font-medium text-sm">
                  Upload
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* SAVED CERTIFICATES */}
          <Animated.View
            entering={FadeInDown.delay(380).springify()}
            className="mb-6"
          >
            <Text className={`${subtextClass} text-sm mb-2`}>Saved</Text>
            {saved.length === 0 ? (
              <Text className={`${subtextClass} text-xs`}>
                Belum ada certificate tersimpan.
              </Text>
            ) : (
              <ScrollView
                className="space-y-3 rounded-2xl"
                style={{ maxHeight: isTablet ? hp(22) : hp(20) }}
              >
                {saved.map((item, idx) => (
                  <Animated.View
                    key={`${item.url}-${idx}`}
                    entering={FadeIn}
                    exiting={FadeOut}
                    className="flex-row justify-between items-center border rounded-2xl px-4 py-3"
                    style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                  >
                    <TouchableOpacity
                      onPress={() => openPreview(item)}
                      style={{
                        flex: 1,
                        flexDirection: "row",
                        alignItems: "center",
                      }}
                    >
                      <Ionicons
                        name={
                          item.type === "image"
                            ? "image-outline"
                            : "document-text-outline"
                        }
                        size={isTablet ? 28 : wp(5.5)}
                        color="#d6b25e"
                      />
                      <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text
                          className={`${textClass} font-medium text-sm`}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text className={`${subtextClass} text-xs`}>
                          {item.type.toUpperCase()}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={() => deleteSaved(item)}>
                      <Ionicons
                        name="trash-outline"
                        size={wp(5)}
                        color="#d6b25e"
                      />
                    </TouchableOpacity>
                  </Animated.View>
                ))}
              </ScrollView>
            )}
          </Animated.View>

          {/* DRAFT CERTIFICATES */}
          <Animated.View
            entering={FadeInDown.delay(420).springify()}
            className="mb-10"
          >
            <Text className={`${subtextClass} text-sm mb-2`}>
              Draft (belum disimpan)
            </Text>
            {draft.length === 0 ? (
              <Text className={`${subtextClass} text-xs`}>
                Belum ada draft.
              </Text>
            ) : (
              <View className="space-y-3">
                {draft.map((file, i) => (
                  <Animated.View
                    key={`${file.kind}-${i}-${"url" in file ? file.url : file.uri
                      }`}
                    entering={FadeIn}
                    exiting={FadeOut}
                    className="border rounded-2xl px-4 py-3 mb-2"
                    style={{ backgroundColor: colors.surface, borderColor: colors.border }}
                  >
                    <View className="flex-row items-center">
                      <TouchableOpacity
                        onPress={() => openPreview(file)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          flex: 1,
                        }}
                      >
                        <Ionicons
                          name={
                            file.mime?.startsWith("image/")
                              ? "image-outline"
                              : file.mime === "application/pdf"
                                ? "document-text-outline"
                                : "document-outline"
                          }
                          size={isTablet ? 28 : wp(5.5)}
                          color="#d6b25e"
                        />
                        <View style={{ marginLeft: 12, flex: 1 }}>
                          <Text
                            className={`${textClass} font-medium text-sm`}
                            numberOfLines={1}
                          >
                            {file.name}{" "}
                            <Text className="text-[#d6b25e]">• Draft</Text>
                          </Text>
                          <Text className={`${subtextClass} text-xs`}>
                            {file.kind === "url" ? "URL" : "Local"} ·{" "}
                            {file.mime}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity onPress={() => deleteDraft(i)}>
                        <Ionicons
                          name="trash-outline"
                          size={wp(5)}
                          color="#d6b25e"
                        />
                      </TouchableOpacity>
                    </View>

                    {/* Input title untuk final "title" di JSON */}
                    <Text className={`${subtextClass} text-xs mb-1`}>
                      Certificate title
                    </Text>
                    <TextInput
                      value={file.title}
                      onChangeText={(t) => updateDraftTitle(i, t)}
                      onFocus={scrollToFocusedInput}
                      placeholder="e.g. NASM CPT, CSCS, Yoga Alliance RYT-200"
                      placeholderTextColor={colors.placeholder}
                      className="rounded-xl px-3 py-2 text-xs"
                      style={{ backgroundColor: colors.input, color: colors.text }}
                    />

                  </Animated.View>
                ))}
              </View>
            )}
          </Animated.View>

          {/* Actions */}
          <Animated.View
            entering={FadeInDown.delay(500).springify()}
            className="flex-row justify-between"
          >
            <TouchableOpacity
              onPress={handleCancel}
              className="flex-1 border rounded-2xl py-3 mr-3"
              style={{ borderColor: colors.border, backgroundColor: colors.surface }}
            >
              <Text
                className={`${textClass} text-center font-semibold`}
                style={{ fontSize: wp(4) }}
              >
                Cancel Draft
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleConfirm}
              disabled={uploading}
              className={`flex-1 rounded-2xl py-3 ${uploading ? "bg-[#d6b25e]/40" : "bg-[#d6b25e]"
                }`}
            >
              <Text
                className="text-black text-center font-semibold"
                style={{ fontSize: wp(4) }}
              >
                {uploading ? "Saving..." : "Confirm"}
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
              <Image
                source={{ uri: preview.signedUrl }}
                resizeMode="contain"
                style={{ width: "92%", height: "80%" }}
              />
            ) : null}
            <TouchableOpacity
              onPress={() => setPreview({ visible: false })}
              style={{
                marginTop: 16,
                paddingHorizontal: 16,
                paddingVertical: 10,
                backgroundColor: colors.surface,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ color: colors.text }}>Close</Text>
            </TouchableOpacity>
          </View>
        </Modal>

        {uploading && (
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: "rgba(0,0,0,0.35)",
            }}
          >
            <ActivityIndicator size="large" color="#d6b25e" />
          </View>
        )}
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
