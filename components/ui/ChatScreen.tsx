// components/ui/ChatScreen.tsx
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Modal,
  ScrollView,
} from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { C } from "@components/auth/AuthTokens";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  SendIcon as PaperAirplaneIcon,
  PhotoIcon,
  LocationIcon as MapPinIcon,
  LightingIcon as SparklesIcon,
  StarIcon,
  CheckIcon,
  CrossIcon as XMarkIcon,
} from "@lib/icons";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { widthPercentageToDP as wp } from "react-native-responsive-screen";
import { supabase } from "@lib/supabase";
import { useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { Buffer } from "buffer";
import * as ImageManipulator from "expo-image-manipulator";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";
import { useTranslation } from "@lib/i18n/useTranslation";
import { CategoryLoader } from "@components/ui/CategoryLoader";
import { LocationBubble } from "@components/ui/LocationBubble";

// ---------------------- Config ----------------------
const CHAT_BUCKET = "chat-images"; // <-- ganti sesuai nama bucket kamu
const SIGNED_URL_TTL_SEC = 60 * 60 * 24 * 7;


const NSFWDET_ENDPOINT = "https://nsfwdet.com/api/v1/detect-nsfw";
const NSFWDET_API_KEY = process.env.EXPO_PUBLIC_NSWFDET_KEY; // set di app config
const NSFW_THRESHOLD = 0.6; // atur sesuai kebutuhan (0.5 - 0.8 biasanya)

// ---------------------- Types ----------------------
// Bubble pesan sendiri berlatar gold, jadi biru terang (#4da6ff) nyaris tidak
// terbaca di atasnya. Pakai warna gelap dengan kontras cukup di atas gold.
const READ_TICK_COLOR = "#1C1C1C";
const UNREAD_TICK_COLOR = "#6B6B6B";
export type Role = "trainer" | "customer";

type ConvMeta = {
  unread_for_trainer: number;
  unread_for_customer: number;
  last_sender_id: string | null;
};

export type Message = {
  id: string;
  role: Role;
  text?: string;
  createdAt: string; // ISO
  imagePath?: string; // storage path (PRIVATE bucket)
  imageSignedUrl?: string; // derived signed url (local state only)
  imageFlagged?: boolean; // NSFW detected
  uploading?: boolean;
  location?: { latitude: number; longitude: number; label?: string };
  templateKey?: string;
};

// helper id pesan
const generateMessageId = () => Crypto.randomUUID();

// ---------------------- Helpers ----------------------
async function askCropChoice(): Promise<boolean> {
  return new Promise((resolve) => {
    showAppAlert({
      type: "info",
      title: "Crop image?",
      message: "Mau crop dulu atau langsung kirim?",
      actions: [
        { label: "Tanpa Crop", onPress: () => resolve(false), style: "default" },
        { label: "Crop", onPress: () => resolve(true) },
        { label: "Batal", onPress: () => resolve(false), style: "cancel" },
      ],
    });
  });
}
async function optimizeImage(uri: string) {
  // target max width 1280, compress 0.75 (silakan adjust)
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1280 } }],
    { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG }
  );
  return result.uri;
}

const uniqById = (arr: Message[]) => {
  const map = new Map<string, Message>();
  for (const m of arr) {
    map.set(String(m.id), { ...m, id: String(m.id) });
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
};

const isLocalAssetUri = (uri: string) =>
  typeof uri === "string" && (uri.startsWith("file:") || uri.startsWith("content:"));

async function normalizeToFileUri(uri: string) {
  if (uri.startsWith("content://")) {
    const ext = (uri.split(".").pop() || "jpg").toLowerCase();
    const destFile = new File(Paths.cache, `chat_upload_${Date.now()}_${generateMessageId()}.${ext}`);
    await new File(uri).copy(destFile);
    return destFile.uri;
  }
  return uri;
}


function base64ToArrayBuffer(b64: string) {
  const bytes = Buffer.from(b64, "base64");
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

async function getUploadBytesFromLocalUri(uri: string) {
  const fileUri = await normalizeToFileUri(uri);

  const file = new File(fileUri);
  if (!file.exists) throw new Error("Local image file not found.");

  const rawBytes = await file.bytes();
  if (!rawBytes || rawBytes.length < 8) {
    throw new Error("Failed to read local image (file empty).");
  }

  const bytes = Buffer.from(rawBytes);
  if (!bytes || bytes.length <= 0) {
    throw new Error("Local image is empty (0 bytes).");
  }

  return { bytes, fileUri };
}

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;


async function uploadViaRest(opts: { objectPath: string; fileUri: string; mime: string }) {
  const { objectPath, fileUri, mime } = opts;

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("No session token for upload.");

  const url = `${SUPABASE_URL}/storage/v1/object/${CHAT_BUCKET}/${objectPath}`;

  const bytes = await new File(fileUri).bytes();
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": mime,
      "x-upsert": "false",
    },
    body: bytes,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`REST upload failed: ${res.status} ${body}`);
  }
}


const guessImageMimeFromUri = (uri: string) => {
  const clean = uri.split("?")[0];
  const ext = (clean.split(".").pop() || "").toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "heic") return "image/heic";
  return "image/jpeg";
};

const filenameFromUri = (uri: string) => {
  const clean = uri.split("?")[0];
  const last = clean.split("/").pop() || `image_${Date.now()}.jpg`;
  return last.includes(".") ? last : `${last}.jpg`;
};

async function createSignedUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(CHAT_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SEC);
  if (error) throw error;
  return data.signedUrl;
}

async function uploadChatImageToBucket(opts: {
  trainerId: string;
  customerId: string;
  localUri: string;
}) {
  const { trainerId, customerId, localUri } = opts;

  const mime = "image/jpeg"; // karena kita optimize jadi jpeg (kalau tidak optimize, pakai guessImageMimeFromUri)
  const safeName = filenameFromUri(localUri).replace(/[^\w.\-]+/g, "_");
  const objectPath = `chat/${trainerId}/${customerId}/${generateMessageId()}_${safeName}`;

  const fileUri = await normalizeToFileUri(localUri);
  await uploadViaRest({ objectPath, fileUri, mime });

  return objectPath;
}




async function detectNsfwLocalImage(localUri: string) {
  // Fail-closed (lebih aman): kalau key kosong atau request gagal -> anggap NSFW
  if (!NSFWDET_API_KEY) {
    return { isNsfw: true, nsfw: 1, normal: 0, reason: "Missing NSFWDet API key" as const };
  }

  const name = filenameFromUri(localUri);
  const type = guessImageMimeFromUri(localUri);

  const form = new FormData();
  form.append("image", { uri: localUri, name, type } as any);

  try {
    const res = await fetch(NSFWDET_ENDPOINT, {
      method: "POST",
      headers: {
        "X-API-Key": NSFWDET_API_KEY,
        // jangan set Content-Type manual untuk multipart; biar fetch yang handle boundary
      },
      body: form,
    });

    if (!res.ok) {
      return { isNsfw: true, nsfw: 1, normal: 0, reason: "NSFWDet request failed" as const };
    }

    const data = await res.json();
    const nsfw = Number(data?.result?.nsfw ?? 0);
    const normal = Number(data?.result?.normal ?? 0);
    const isNsfw = nsfw >= NSFW_THRESHOLD;

    return { isNsfw, nsfw, normal, reason: "ok" as const };
  } catch {
    return { isNsfw: true, nsfw: 1, normal: 0, reason: "NSFWDet exception" as const };
  }
}

// ---------------------- UI Components ----------------------
function HighlightedText({ text, query, color }: { text: string; query?: string; color: string }) {
  if (!query || !query.trim()) return <Text style={{ color, fontSize: 14, lineHeight: 20 }}>{text}</Text>;
  const q = query.trim();
  const lower = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(lowerQ, i);
    if (idx === -1) {
      parts.push({ text: text.slice(i), match: false });
      break;
    }
    if (idx > i) parts.push({ text: text.slice(i, idx), match: false });
    parts.push({ text: text.slice(idx, idx + q.length), match: true });
    i = idx + q.length;
  }
  return (
    <Text style={{ fontSize: 14, lineHeight: 20 }}>
      {parts.map((p, idx) => (
        <Text
          key={idx}
          style={p.match ? { backgroundColor: "#E7CA66", color: "#1C1C1C", fontWeight: "700" } : { color }}
        >
          {p.text}
        </Text>
      ))}
    </Text>
  );
}

const MessageBubble: React.FC<{
  item: Message;
  meRole: Role;
  convMeta: ConvMeta | null;
  myUserId: string | null;
  trainerId: string | null;
  customerId: string | null;
  searchQuery?: string;
  onRefreshSignedUrl?: (path: string) => void;
  onImagePress?: (url: string) => void;
}> = ({
  item,
  meRole,
  convMeta,
  myUserId,
  trainerId,
  customerId,
  searchQuery,
  onRefreshSignedUrl,
  onImagePress,
}) => {
    const isMe = item.role === meRole;
    const { theme, colors } = useTheme();
    const { t: tr } = useTranslation();
    const bubbleColor = isMe ? "#C79B44" : colors.surface;
    const textColor = isMe ? "#000" : colors.text;

    const timeStr = new Date(item.createdAt).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    // status read untuk SEMUA pesan saya di chat ini
    let showStatus = false;
    let isRead = false;

    if (isMe && convMeta && myUserId && trainerId && customerId) {
      const iAmTrainer = myUserId === trainerId;
      const unreadForOther = iAmTrainer
        ? convMeta.unread_for_customer ?? 0
        : convMeta.unread_for_trainer ?? 0;
      showStatus = true;
      isRead = unreadForOther === 0;
    }

    return (
      <Animated.View
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(120)}
        style={{
          marginVertical: 4,
          alignSelf: isMe ? "flex-end" : "flex-start",
          maxWidth: "86%",
        }}
      >
        <View
          style={{
            backgroundColor: bubbleColor,
            padding: 12,
            borderRadius: 16,
            borderBottomRightRadius: isMe ? 4 : 16,
            borderBottomLeftRadius: !isMe ? 4 : 16,
            shadowColor: "#000",
            shadowOpacity: 0.18,
            shadowRadius: 6,
            elevation: 3,
            borderWidth: isMe ? 0 : 1,
            borderColor: colors.border,
          }}
        >
          {item.templateKey && (
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
              <SparklesIcon size={18} color={isMe ? "#000" : "#E7CA66"} />
              <Text style={{ color: textColor, marginLeft: 8, fontWeight: "700" }}>
                {item.templateKey}
              </Text>
            </View>
          )}

          {item.text ? (
            <HighlightedText text={item.text} query={searchQuery} color={textColor} />
          ) : null}

          {/* IMAGE / NSFW PLACEHOLDER */}
          {!item.imageFlagged && item.imageSignedUrl ? (
            <View style={{ marginTop: 8 }}>
              <TouchableOpacity activeOpacity={0.9} onPress={() => onImagePress?.(item.imageSignedUrl!)}>
                <Image
                  source={{ uri: item.imageSignedUrl }} // bisa local file:// atau signed url
                  style={{
                    width: wp(60),
                    height: wp(45),
                    borderRadius: 12,
                    backgroundColor: "#00000022",
                  }}
                  resizeMode="cover"
                  onError={() => {
                    if (item.imagePath) onRefreshSignedUrl?.(item.imagePath);
                  }}
                />
              </TouchableOpacity>

              {item.uploading && (
                <View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: 0,
                    bottom: 0,
                    borderRadius: 12,
                    backgroundColor: "rgba(0,0,0,0.35)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ActivityIndicator color="#E7CA66" />
                  <Text style={{ color: "#E7CA66", marginTop: 8, fontSize: 12, fontWeight: "700" }}>
                    Uploading...
                  </Text>
                </View>
              )}
            </View>
          ) : null}


          {item.location && (
            <LocationBubble
              location={item.location}
              isMe={isMe}
              textColor={textColor}
              surfaceColor={isMe ? "#00000010" : theme === "light" ? "#F3F4F6" : "#00000022"}
            />
          )}

          {/* meta: jam + status read */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: isMe ? "flex-end" : "flex-start",
              marginTop: 8,
            }}
          >
            {isMe && showStatus && (
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                {isRead && (
                  <Text
                    style={{
                      color: READ_TICK_COLOR,
                      fontSize: 11,
                      opacity: 0.9,
                      marginRight: 4,
                    }}
                  >
                    {tr("cChat", "read")}
                  </Text>
                )}
                <View style={{ position: "relative", width: 18, height: 14, marginRight: 6 }}>
                  <CheckIcon
                    size={14}
                    color={isRead ? READ_TICK_COLOR : UNREAD_TICK_COLOR}
                    style={{ position: "absolute", left: 0, top: 0 }}
                  />
                  <CheckIcon
                    size={14}
                    color={isRead ? READ_TICK_COLOR : UNREAD_TICK_COLOR}
                    style={{ position: "absolute", left: 4, top: 0 }}
                  />
                </View>
              </View>
            )}

            <Text style={{ color: textColor, fontSize: 11, opacity: 0.8 }}>{timeStr}</Text>
          </View>
        </View>
      </Animated.View>
    );
  };

const TemplatePicker: React.FC<{ onPick: (key: string) => void }> = ({ onPick }) => {
  const { colors } = useTheme();
  const templates = [
    { key: "Good Morning", text: "Good morning! Ready for today's session?" },
    { key: "Reminder", text: "Reminder: don't forget to hydrate before training." },
    { key: "Well Done", text: "Well done today — keep the momentum!" },
    { key: "Check-in", text: "Quick check-in: how is soreness today?" },
  ];

  return (
    <View style={{ paddingVertical: 8 }}>
      <FlatList
        horizontal
        data={templates}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        keyExtractor={(t) => t.key}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => onPick(item.text)}
            style={{
              backgroundColor: colors.surfaceMuted,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              marginRight: 8,
            }}
          >
            <Text style={{ color: "#E7CA66", fontSize: 13 }}>{item.key}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const ChatInput: React.FC<{
  onSend: (msg: Partial<Message>) => Promise<void> | void;
  role: Role;
  insetsBottom?: number;
  onTyping?: () => void;
}> = ({ onSend, onTyping, insetsBottom = 0 }) => {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendingKind, setSendingKind] = useState<"text" | "image" | "location" | null>(null);
  const { colors } = useTheme();
  const { t: tr } = useTranslation();

  const safeSend = async (payload: Partial<Message>, kind: "text" | "image" | "location") => {
    if (sending) return;
    setSendingKind(kind);
    setSending(true);
    try {
      await onSend(payload);
      if (kind === "text") setText("");
    } finally {
      setSending(false);
      setSendingKind(null);
    }
  };


  const pickImage = async () => {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) return showAppAlert({ type: "warning", title: "Permission required", message: "Please allow gallery access." });

    const crop = await askCropChoice();

    const res = await ImagePicker.launchImageLibraryAsync({
      quality: 1,
      allowsEditing: crop,
      // aspect: crop ? [4,3] : undefined, // opsional kalau mau fix ratio saat crop
      mediaTypes: ["images"],
    });

    if (!res.canceled && res.assets?.length) {
      await safeSend({ imagePath: res.assets[0].uri } as any, "image");
    }
  };


  const takePhoto = async () => {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) return showAppAlert({ type: "warning", title: "Permission required", message: "Please allow camera access." });

    const crop = await askCropChoice();

    const res = await ImagePicker.launchCameraAsync({
      quality: 1,
      allowsEditing: crop,
      mediaTypes: ["images"],
    });

    if (!res.canceled && res.assets?.length) {
      await safeSend({ imagePath: res.assets[0].uri } as any, "image");
    }
  };


  const shareLocation = async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    if (!p.granted) {
      showAppAlert({ type: "warning", title: "Permission required", message: "Please allow location access." });
      return;
    }
    const loc = await Location.getCurrentPositionAsync({});
    await safeSend({
      location: {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        label: "My location",
      },
    }, "location");
  };

  return (
    <View style={{ paddingVertical: 8, paddingBottom: 12 + insetsBottom }}>
      <TemplatePicker onPick={(t) => setText(t)} />

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 }}>
        <View style={{ flex: 1 }}>
          <TextInput
            value={text}
            onChangeText={(val) => {
              setText(val);
              onTyping?.();
            }}
            placeholder={tr("cChat", "typeMessage")}
            placeholderTextColor={colors.placeholder}
            style={{
              backgroundColor: colors.input,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: Platform.OS === "ios" ? 12 : 8,
              color: colors.text,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          />
        </View>

        <TouchableOpacity
          onPress={pickImage}
          disabled={sending}
          style={{ marginHorizontal: 6, opacity: sending ? 0.6 : 1 }}
        >
          {sending && sendingKind === "image" ? (
            <ActivityIndicator color="#E7CA66" />
          ) : (
            <PhotoIcon size={22} color="#E7CA66" />
          )}
        </TouchableOpacity>


        <TouchableOpacity onPress={takePhoto} disabled={sending} style={{ marginHorizontal: 4, opacity: sending ? 0.6 : 1 }}>
          <StarIcon size={20} color="#E7CA66" />
        </TouchableOpacity>

        <TouchableOpacity onPress={shareLocation} disabled={sending} style={{ marginHorizontal: 6, opacity: sending ? 0.6 : 1 }}>
          <MapPinIcon size={22} color="#E7CA66" />
        </TouchableOpacity>

        <TouchableOpacity
          disabled={sending}
          onPress={async () => {
            if (!text.trim() || sending) return;
            await safeSend({ text: text.trim() }, "text");

          }}
          style={{ marginLeft: 6, opacity: sending ? 0.6 : 1 }}
        >
          <View style={{ backgroundColor: "#E7CA66", padding: 10, borderRadius: 999 }}>
            {sending ? <ActivityIndicator color="#000" /> : <PaperAirplaneIcon size={18} color="#000" />}
          </View>
        </TouchableOpacity>

      </View>
      {sending && sendingKind === "image" && (
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, gap: 8 }}>
          <ActivityIndicator color="#E7CA66" />
          <Text style={{ color: "#E7CA66", fontSize: 12, fontWeight: "700" }}>
            Uploading image...
          </Text>
        </View>
      )}
    </View>
  );
};

// ---------------------- Main Chat Screen ----------------------
const ChatScreen: React.FC<{ meRole?: Role; otherName?: string; searchQuery?: string }> = ({
  meRole = "customer",
  otherName = "Coach",
  searchQuery,
}) => {
  const params = useLocalSearchParams<{
    conversationId?: string;
    customerId?: string;
    trainerId?: string;
    otherName?: string;
    meRole?: string;
  }>();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const effectiveRole: Role = (params.meRole as Role) || meRole || "customer";
  const displayOtherName = params.otherName || otherName;

  const [messages, setMessages] = useState<Message[]>([]);
  const [convMeta, setConvMeta] = useState<ConvMeta | null>(null);
  const flatRef = useRef<FlatList<Message>>(null);
  const [loading, setLoading] = useState(true);

  const [userId, setUserId] = useState<string | null>(null);
  const [trainerId, setTrainerId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(
    (params.conversationId as string) || null
  );
  const [viewerImage, setViewerImage] = useState<string | null>(null);

  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingTimeRef = useRef(0);

  const [signedByPath, setSignedByPath] = useState<Record<string, string>>({});

  const refreshSignedUrl = useCallback(async (path: string) => {
    try {
      const url = await createSignedUrl(path);
      setSignedByPath((prev) => ({ ...prev, [path]: url }));
    } catch {
      // silent
    }
  }, []);

  // Auto sign missing image paths (PRIVATE bucket)
  useEffect(() => {
    let cancelled = false;

    const paths = Array.from(
      new Set(messages.map((m) => m.imagePath).filter((p): p is string => !!p))
    );

    const missing = paths.filter((p) => !signedByPath[p]);
    if (!missing.length) return;

    (async () => {
      const entries: Record<string, string> = {};
      for (const p of missing) {
        try {
          const url = await createSignedUrl(p);
          entries[p] = url;
        } catch {
          // ignore
        }
      }
      if (!cancelled && Object.keys(entries).length) {
        setSignedByPath((prev) => ({ ...prev, ...entries }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [messages, signedByPath]);

  // ---------------------- Initial load ----------------------
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);

        const { data: auth } = await supabase.auth.getUser();
        const uid = auth.user?.id ?? null;
        if (!uid) {
          if (mounted) setMessages([]);
          return;
        }
        if (!mounted) return;

        setUserId(uid);

        let tId = trainerId;
        let cId = customerId;

        if (effectiveRole === "trainer") {
          tId = uid;
          cId = (params.customerId as string) || null;
        } else {
          cId = uid;
          tId = (params.trainerId as string) || null;
        }

        if (!tId || !cId) {
          if (mounted) setMessages([]);
          return;
        }

        if (!mounted) return;
        setTrainerId(tId);
        setCustomerId(cId);

        let convId = conversationId;

        const mapRowMessages = (arr: any[], tTrainer: string) => {
          const mapped: Message[] = (arr ?? []).map((j: any) => {
            const senderId = j.sender_id as string;
            const role: Role = senderId === tTrainer ? "trainer" : "customer";

            // NEW: private path + flagged
            const imagePath = j.image_path ?? undefined;
            const imageFlagged = Boolean(j.image_flagged ?? false);

            // legacy support (kalau dulu kamu simpan full url)
            const legacyUrl =
              typeof j.image_url === "string" && j.image_url.startsWith("http")
                ? j.image_url
                : undefined;

            return {
              id: String(j.id),
              role,
              text: j.text ?? undefined,
              imagePath,
              imageFlagged,
              imageSignedUrl: legacyUrl, // kalau private path, nanti diisi dari signedByPath
              location: j.location ?? undefined,
              templateKey: j.template_key ?? undefined,
              createdAt: j.created_at,
            };
          });

          return uniqById(mapped);
        };

        if (!convId) {
          const { data: conv, error: convErr } = await supabase
            .from("conversations")
            .select("id, messages, unread_for_trainer, unread_for_customer, last_sender_id")
            .eq("trainer_id", tId)
            .eq("customer_id", cId)
            .maybeSingle();

          if (!mounted) return;

          if (convErr) {
            setMessages([]);
            return;
          }

          if (conv) {
            convId = conv.id;
            setConversationId(convId);
            setConvMeta({
              unread_for_trainer: conv.unread_for_trainer ?? 0,
              unread_for_customer: conv.unread_for_customer ?? 0,
              last_sender_id: conv.last_sender_id ?? null,
            });

            const arr = (conv.messages as any[]) ?? [];
            setMessages(mapRowMessages(arr, tId));
          } else {
            setMessages([]);
          }
        } else {
          const { data: conv, error: convErr } = await supabase
            .from("conversations")
            .select(
              "id, messages, trainer_id, customer_id, unread_for_trainer, unread_for_customer, last_sender_id"
            )
            .eq("id", convId)
            .maybeSingle();

          if (!mounted) return;

          if (convErr) {
            setMessages([]);
            return;
          }

          if (conv) {
            setConvMeta({
              unread_for_trainer: conv.unread_for_trainer ?? 0,
              unread_for_customer: conv.unread_for_customer ?? 0,
              last_sender_id: conv.last_sender_id ?? null,
            });

            const t = conv.trainer_id ?? tId;
            const arr = (conv.messages as any[]) ?? [];
            setMessages(mapRowMessages(arr, t));
          } else {
            setMessages([]);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveRole, params.customerId, params.trainerId]);

  // ---------------------- Realtime UPDATE ----------------------
  useEffect(() => {
    if (!conversationId || !trainerId || !customerId) return;

    const channel = supabase
      .channel(`conv-${conversationId}-${Math.random()}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversations",
          filter: `id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as any;
          const arr = (row.messages as any[]) ?? [];
          const mapped: Message[] = arr.map((j: any) => {
            const senderId = j.sender_id as string;
            const role: Role = senderId === trainerId ? "trainer" : "customer";

            const imagePath = j.image_path ?? undefined;
            const imageFlagged = Boolean(j.image_flagged ?? false);
            const legacyUrl =
              typeof j.image_url === "string" && j.image_url.startsWith("http")
                ? j.image_url
                : undefined;

            return {
              id: String(j.id),
              role,
              text: j.text ?? undefined,
              imagePath,
              imageFlagged,
              imageSignedUrl: legacyUrl,
              location: j.location ?? undefined,
              templateKey: j.template_key ?? undefined,
              createdAt: j.created_at,
            };
          });

          setMessages(uniqById(mapped));
          setConvMeta({
            unread_for_trainer: row.unread_for_trainer ?? 0,
            unread_for_customer: row.unread_for_customer ?? 0,
            last_sender_id: row.last_sender_id ?? null,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, trainerId, customerId]);

  const markAsRead = useCallback(async () => {
    if (!conversationId || !userId || !trainerId || !customerId || !convMeta) return;

    const iAmTrainer = userId === trainerId;
    const myUnread = iAmTrainer ? convMeta.unread_for_trainer ?? 0 : convMeta.unread_for_customer ?? 0;
    if (myUnread === 0) return;

    try {
      if (iAmTrainer) {
        await supabase.from("conversations").update({ unread_for_trainer: 0 }).eq("id", conversationId);
        setConvMeta((prev) => (prev ? { ...prev, unread_for_trainer: 0 } : prev));
      } else {
        await supabase.from("conversations").update({ unread_for_customer: 0 }).eq("id", conversationId);
        setConvMeta((prev) => (prev ? { ...prev, unread_for_customer: 0 } : prev));
      }
    } catch {
      // ignore
    }
  }, [conversationId, userId, trainerId, customerId, convMeta]);

  useEffect(() => {
    if (!isFocused) return;
    if (!conversationId) return;
    if (!userId) return;
    if (!messages.length) return;
    markAsRead();
  }, [isFocused, conversationId, userId, messages.length, markAsRead]);

  // auto scroll
  useEffect(() => {
    if (messages.length > 0) flatRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  // ---------------------- Typing Indicator ----------------------
  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase.channel(`typing-${conversationId}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "typing" }, () => {
        setIsOtherTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        // Indikator typing otomatis hilang setelah 3 detik tidak ada respon ketikan lagi
        typingTimeoutRef.current = setTimeout(() => {
          setIsOtherTyping(false);
        }, 3000);
      })
      .subscribe();

    typingChannelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      typingChannelRef.current = null;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [conversationId]);

  const handleTyping = useCallback(() => {
    const now = Date.now();
    // Batasi pengiriman broadcast maksimal 1x setiap 2 detik agar irit koneksi database
    if (now - lastTypingTimeRef.current > 2000) {
      lastTypingTimeRef.current = now;
      if (typingChannelRef.current && userId) {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "typing",
          payload: { userId },
        });
      }
    }
  }, [userId]);

  // ---------------------- Send Message ----------------------
  const handleSend = useCallback(async (payload: Partial<Message>) => {
    if (!userId || !trainerId || !customerId) {
      showAppAlert({ type: "error", title: "Error", message: "User not ready for sending message." });
      return;
    }

    const nowIso = new Date().toISOString();
    const msgId = generateMessageId(); // ✅ satu id untuk placeholder + db
    const role: Role = userId === trainerId ? "trainer" : "customer";

    const maybeLocalUri =
      typeof payload.imagePath === "string" && isLocalAssetUri(payload.imagePath)
        ? payload.imagePath
        : undefined;

    // ✅ tampilkan dulu gambar lokal (cepet banget render)
    if (maybeLocalUri) {
      setMessages((prev) =>
        uniqById([
          ...prev,
          {
            id: msgId,
            role,
            createdAt: nowIso,
            imageSignedUrl: maybeLocalUri, // local preview
            uploading: true,
          },
        ])
      );
    }

    let finalImagePath: string | null = null;
    let imageFlagged = false;
    let signed: string | undefined;

    // ---- IMAGE FLOW ----
    if (maybeLocalUri) {
      try {
        // (opsional) optimize biar upload lebih cepat
        const optimizedUri = await optimizeImage(maybeLocalUri);

        const det = await detectNsfwLocalImage(optimizedUri);
        // if (det.isNsfw) {
        //   imageFlagged = true;
        //   finalImagePath = null;
        // } else {
        finalImagePath = await uploadChatImageToBucket({
          trainerId,
          customerId,
          localUri: optimizedUri,
        });

        signed = await createSignedUrl(finalImagePath);
        setSignedByPath((prev) => ({ ...prev, [finalImagePath!]: signed! }));
        // }
      } catch (e: any) {
        // kalau gagal, update placeholder jadi gagal + stop uploading
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, uploading: false } : m))
        );
        showAppAlert({ type: "error", title: "Error", message: e?.message ?? "Failed to upload image." });
        return;
      }
    }

    // ---- compose db json ----
    const lastMessage =
      payload.text?.trim()
        ? payload.text.trim()
        : imageFlagged
          ? "[NSFW IMAGE BLOCKED]"
          : finalImagePath
            ? "[image]"
            : payload.location
              ? "[location]"
              : "[attachment]";

    const newJson = {
      id: msgId, // ✅ pakai id yang sama
      sender_id: userId,
      text: payload.text?.trim() ? payload.text.trim() : null,
      image_path: finalImagePath,
      image_flagged: imageFlagged,
      image_url: null,
      location: payload.location ?? null,
      template_key: payload.templateKey ?? null,
      created_at: nowIso,
    };

    const senderIsTrainer = userId === trainerId;
    const senderIsCustomer = userId === customerId;

    let convId = conversationId;

    if (!convId) {
      const unread_for_trainer = senderIsTrainer ? 0 : 1;
      const unread_for_customer = senderIsCustomer ? 0 : 1;

      const { data: conv, error: convErr } = await supabase
        .from("conversations")
        .upsert(
          {
            trainer_id: trainerId,
            customer_id: customerId,
            messages: [newJson],
            last_message: lastMessage,
            last_message_at: nowIso,
            last_sender_id: userId,
            unread_for_trainer,
            unread_for_customer,
          },
          { onConflict: "trainer_id,customer_id" }
        )
        .select("id, messages, unread_for_trainer, unread_for_customer, last_sender_id")
        .single();

      if (convErr || !conv) {
        showAppAlert({ type: "error", title: "Error", message: "Failed to start conversation." });
        return;
      }

      convId = conv.id;
      setConversationId(convId);
      setConvMeta({
        unread_for_trainer: conv.unread_for_trainer ?? 0,
        unread_for_customer: conv.unread_for_customer ?? 0,
        last_sender_id: conv.last_sender_id ?? userId,
      });
    } else {
      const { data: conv, error: convErr } = await supabase
        .from("conversations")
        .select("messages, unread_for_trainer, unread_for_customer")
        .eq("id", convId)
        .maybeSingle();

      if (convErr) {
        console.log(convErr);
        showAppAlert({ type: "error", title: "Error", message: "Failed to send message." });
        return;
      }

      const messagesJson = ([...(conv?.messages as any[]) ?? [], newJson]) as any[];

      const prevUnreadTrainer = conv?.unread_for_trainer ?? 0;
      const prevUnreadCustomer = conv?.unread_for_customer ?? 0;

      let newUnreadTrainer = prevUnreadTrainer;
      let newUnreadCustomer = prevUnreadCustomer;

      if (senderIsTrainer) {
        newUnreadTrainer = 0;
        newUnreadCustomer = prevUnreadCustomer + 1;
      } else if (senderIsCustomer) {
        newUnreadCustomer = 0;
        newUnreadTrainer = prevUnreadTrainer + 1;
      }

      const { error: updErr } = await supabase
        .from("conversations")
        .update({
          messages: messagesJson,
          last_message: lastMessage,
          last_message_at: nowIso,
          last_sender_id: userId,
          unread_for_trainer: newUnreadTrainer,
          unread_for_customer: newUnreadCustomer,
        })
        .eq("id", convId);

      if (updErr) {
        console.log(updErr);
        showAppAlert({ type: "error", title: "Error", message: "Failed to send message." });
        return;
      }

      setConvMeta({
        unread_for_trainer: newUnreadTrainer,
        unread_for_customer: newUnreadCustomer,
        last_sender_id: userId,
      });
    }

    // Push notification ke lawan bicara. Edge Function push-chat-notification
    // sebelumnya tidak pernah dipanggil dari mana pun (rencana lamanya lewat DB
    // trigger yang belum dipasang), jadi chat sama sekali tidak berbunyi.
    // ponytail: dipanggil dari klien pengirim — fire-and-forget, kegagalan push
    // tidak boleh menggagalkan pengiriman pesan.
    if (convId) {
      void supabase.functions
        .invoke("push-chat-notification", {
          body: {
            conversation_id: convId,
            trainer_id: trainerId,
            customer_id: customerId,
            last_sender_id: userId,
            last_message: lastMessage,
            unread_for_trainer: senderIsTrainer ? 0 : 1,
            unread_for_customer: senderIsCustomer ? 0 : 1,
          },
        })
        .catch((e) => logErrorToServer({ error: e, tag: "ChatScreen:pushChatNotification" }));
    }

    // Buat signed url untuk sender biar langsung kebaca
    if (finalImagePath && !imageFlagged) {
      try {
        signed = await createSignedUrl(finalImagePath);
        setSignedByPath((prev) => ({ ...prev, [finalImagePath]: signed! }));
      } catch {
        // ignore
      }
    }

    const mapped: Message = {
      id: String(newJson.id),
      role,
      text: payload.text?.trim() ? payload.text.trim() : undefined,
      imagePath: finalImagePath ?? undefined,
      imageFlagged,
      imageSignedUrl: signed,
      location: payload.location ?? undefined,
      templateKey: payload.templateKey ?? undefined,
      createdAt: nowIso,
    };

    // Placeholder hanya dibuat untuk pesan bergambar. Pesan teks tidak punya
    // placeholder, jadi `map` di bawah tidak akan menemukan apa pun dan
    // pesannya hilang dari layar sampai ada echo realtime — dan pada percakapan
    // yang baru dibuat echo itu tidak pernah datang (channel baru subscribe
    // setelah baris conversations-nya dibuat). Karena itu: kalau placeholder
    // tidak ada, pesannya di-append.
    setMessages((prev) =>
      uniqById(
        !prev.some((m) => m.id === msgId)
          ? [...prev, mapped]
          : prev.map((m) =>
          m.id === msgId
            ? {
              ...m,
              text: payload.text?.trim() ? payload.text.trim() : undefined,
              imagePath: finalImagePath ?? undefined,
              imageFlagged,
              imageSignedUrl: imageFlagged ? undefined : signed ?? m.imageSignedUrl,
              uploading: false,
              createdAt: nowIso,
            }
            : m
        )
      )
    );
  },
    [userId, trainerId, customerId, conversationId]
  );

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <CategoryLoader size={150} label="" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <LinearGradient colors={[C.bg, C.bg]} style={{ flex: 1 }}>
          {/* Messages */}
          <FlatList
            ref={flatRef}
            style={{ flex: 1 }}
            data={messages.map((m) => {
              // inject signed url dari cache (PRIVATE bucket)
              if (m.imageFlagged) return m;
              if (m.imagePath && signedByPath[m.imagePath]) {
                return { ...m, imageSignedUrl: signedByPath[m.imagePath] };
              }
              return m;
            })}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 16 }}
            renderItem={({ item }) => (
              <MessageBubble
                item={item}
                meRole={effectiveRole}
                convMeta={convMeta}
                myUserId={userId}
                trainerId={trainerId}
                customerId={customerId}
                searchQuery={searchQuery}
                onRefreshSignedUrl={refreshSignedUrl}
                onImagePress={(url) => setViewerImage(url)}
              />
            )}
          />

          {isOtherTyping && (
            <Animated.View
              entering={FadeIn.duration(200)}
              exiting={FadeOut.duration(200)}
              style={{ paddingHorizontal: 16, paddingBottom: 8, alignSelf: "flex-start" }}
            >
              <View
                style={{
                  backgroundColor: "#1F1F1F",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 16,
                  borderBottomLeftRadius: 4,
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <ActivityIndicator size="small" color="#E7CA66" />
                <Text style={{ color: colors.subtext, fontSize: 11, marginLeft: 6, fontStyle: "italic" }}>
                  {displayOtherName} sedang mengetik...
                </Text>
              </View>
            </Animated.View>
          )}

          {/* Input area */}
          <ChatInput onSend={handleSend} role={effectiveRole} insetsBottom={insets.bottom} onTyping={handleTyping} />
        </LinearGradient>
      </SafeAreaView>

      {/* Image Viewer Modal */}
      <Modal visible={!!viewerImage} transparent animationType="fade" onRequestClose={() => setViewerImage(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.9)", justifyContent: "center", alignItems: "center" }}>
          <TouchableOpacity
            style={{ position: "absolute", top: insets.top + 20, right: 20, zIndex: 10, padding: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 999 }}
            onPress={() => setViewerImage(null)}
          >
            <XMarkIcon color="white" size={28} />
          </TouchableOpacity>
          {viewerImage && (
            <ScrollView
              maximumZoomScale={4}
              minimumZoomScale={1}
              contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center" }}
              style={{ width: "100%", height: "100%" }}
            >
              <Image source={{ uri: viewerImage }} style={{ width: wp(100), height: wp(150) }} resizeMode="contain" />
            </ScrollView>
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

export default ChatScreen;
